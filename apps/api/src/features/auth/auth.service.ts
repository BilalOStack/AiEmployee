import { FieldValue } from 'firebase-admin/firestore';
import type { AuthSession, AuthTokens, UserDoc } from '@worksphere/shared';
import { COLLECTIONS, ROLES } from '@worksphere/shared';
import { firebaseAuth, firestore } from '../../config/firebase.js';
import { ConflictError, ForbiddenError, UnauthorizedError } from '../../lib/errors.js';
import { recordAudit } from '../../services/audit.service.js';
import { sendPasswordResetEmail, sendVerificationEmail, sendWelcomeEmail } from './auth.emails.js';
import { issueTokens, persistRefreshToken, revoke, rotate } from './token.service.js';
import { userRepository } from './user.repository.js';
import type { RegisterExchangeInput, SessionExchangeInput } from '@worksphere/shared';

export async function register(input: RegisterExchangeInput, ip?: string): Promise<AuthSession> {
  const { idToken, displayName } = input;

  const decoded = await firebaseAuth.verifyIdToken(idToken, true);
  const firebaseUser = await firebaseAuth.getUser(decoded.uid);

  const existing = await userRepository.findById(decoded.uid);
  if (existing) throw new ConflictError('An account with this email already exists.');

  const now = new Date().toISOString();
  const userDoc: Omit<UserDoc, 'id'> = {
    email: firebaseUser.email ?? '',
    displayName,
    photoURL: firebaseUser.photoURL ?? null,
    role: ROLES.EMPLOYEE,
    employeeId: null,
    emailVerified: firebaseUser.emailVerified,
    isActive: true,
    lastLoginAt: now,
    createdAt: now,
    updatedAt: now,
  };

  await firestore
    .collection(COLLECTIONS.USERS)
    .doc(decoded.uid)
    .set({ ...userDoc, displayNameLower: displayName.toLowerCase(), createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });

  // Update Firebase displayName
  await firebaseAuth.updateUser(decoded.uid, { displayName }).catch(() => null);

  // Send verification email (best-effort)
  try {
    const verifyLink = await firebaseAuth.generateEmailVerificationLink(firebaseUser.email ?? '');
    await sendWelcomeEmail(firebaseUser.email ?? '', displayName, verifyLink);
  } catch {
    // non-fatal
  }

  const { tokens, jti } = issueTokens({
    sub: decoded.uid,
    email: firebaseUser.email ?? '',
    role: ROLES.EMPLOYEE,
    employeeId: null,
  });
  await persistRefreshToken(jti, decoded.uid);

  await recordAudit({
    action: 'auth.register',
    actorId: decoded.uid,
    actorName: displayName,
    actorRole: ROLES.EMPLOYEE,
    description: `New user registered: ${firebaseUser.email}`,
    metadata: { email: firebaseUser.email, ip },
  });

  const user = await userRepository.findByIdOrThrow(decoded.uid);
  return { user, tokens };
}

export async function login(input: SessionExchangeInput, ip?: string): Promise<AuthSession> {
  const decoded = await firebaseAuth.verifyIdToken(input.idToken, true).catch(() => {
    throw new UnauthorizedError('Invalid Firebase token');
  });

  const user = await userRepository.findById(decoded.uid);
  if (!user) {
    await recordAudit({
      action: 'auth.login_failed',
      severity: 'warning',
      actorId: decoded.uid,
      actorName: decoded.email ?? 'unknown',
      actorRole: 'system',
      description: `Login attempt for unprovisioned account: ${decoded.email}`,
      metadata: { ip },
    });
    throw new UnauthorizedError('Account not provisioned. Contact your HR administrator.');
  }

  if (!user.isActive) throw new ForbiddenError('Your account has been deactivated. Contact HR.');

  // Sync emailVerified
  const emailVerified = decoded.email_verified ?? false;
  if (emailVerified !== user.emailVerified) {
    await userRepository.update(user.id, { emailVerified });
  }

  await userRepository.update(user.id, { lastLoginAt: new Date().toISOString() });

  const { tokens, jti } = issueTokens({
    sub: user.id,
    email: user.email,
    role: user.role,
    employeeId: user.employeeId,
  });
  await persistRefreshToken(jti, user.id);

  await recordAudit({
    action: 'auth.login',
    actorId: user.id,
    actorName: user.displayName,
    actorRole: user.role,
    description: `User logged in: ${user.email}`,
    metadata: { ip },
  });

  return { user: { ...user, emailVerified }, tokens };
}

export async function refresh(refreshToken: string): Promise<AuthTokens> {
  const result = await rotate(refreshToken);
  await recordAudit({
    action: 'auth.token_refreshed',
    actorId: result.userId,
    actorName: result.email,
    actorRole: result.role,
    description: 'Access token refreshed',
  });
  return { accessToken: result.accessToken, refreshToken: result.refreshToken, expiresIn: result.expiresIn };
}

export async function logout(userId: string, refreshToken: string): Promise<void> {
  try {
    const jwt = await import('jsonwebtoken');
    const payload = jwt.default.decode(refreshToken) as { jti?: string } | null;
    if (payload?.jti) await revoke(payload.jti);
  } catch {
    // best-effort
  }
  const user = await userRepository.findById(userId);
  await recordAudit({
    action: 'auth.logout',
    actorId: userId,
    actorName: user?.displayName ?? userId,
    actorRole: user?.role ?? ROLES.EMPLOYEE,
    description: 'User logged out',
  });
}

export async function forgotPassword(email: string): Promise<void> {
  try {
    const firebaseUser = await firebaseAuth.getUserByEmail(email);
    const link = await firebaseAuth.generatePasswordResetLink(email);
    await sendPasswordResetEmail(email, firebaseUser.displayName ?? email.split('@')[0] ?? 'User', link);
  } catch {
    // never reveal whether the email exists
  }
}

export async function resendVerification(userId: string): Promise<void> {
  const user = await userRepository.findByIdOrThrow(userId);
  const link = await firebaseAuth.generateEmailVerificationLink(user.email);
  await sendVerificationEmail(user.email, user.displayName, link);
}

export async function me(userId: string): Promise<UserDoc> {
  const [user, firebaseUser] = await Promise.all([
    userRepository.findByIdOrThrow(userId),
    firebaseAuth.getUser(userId).catch(() => null),
  ]);

  if (firebaseUser && firebaseUser.emailVerified !== user.emailVerified) {
    await userRepository.update(userId, { emailVerified: firebaseUser.emailVerified });
    return { ...user, emailVerified: firebaseUser.emailVerified };
  }

  return user;
}
