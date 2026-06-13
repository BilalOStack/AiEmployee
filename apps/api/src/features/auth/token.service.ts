import jwt from 'jsonwebtoken';
import { nanoid } from 'nanoid';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import type { AccessTokenPayload, RefreshTokenPayload } from '@worksphere/shared';
import { env } from '../../config/env.js';
import { firestore } from '../../config/firebase.js';
import { UnauthorizedError } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';
import type { AuthTokens } from '@worksphere/shared';
import { recordAudit } from '../../services/audit.service.js';
import type { Role } from '@worksphere/shared';

const TOKENS_COLLECTION = 'refreshTokens';

interface RefreshTokenDoc {
  userId: string;
  revoked: boolean;
  expiresAt: string;
  replacedBy: string | null;
  createdAt: FirebaseFirestore.FieldValue | string;
}

export function issueTokens(payload: Omit<AccessTokenPayload, 'type'>): {
  tokens: AuthTokens;
  jti: string;
} {
  const accessToken = jwt.sign(
    { ...payload, type: 'access' } satisfies AccessTokenPayload,
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.JWT_ACCESS_TTL_SECONDS },
  );

  const jti = nanoid(32);
  const refreshPayload: RefreshTokenPayload = { sub: payload.sub, jti, type: 'refresh' };
  const refreshToken = jwt.sign(refreshPayload, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_TTL_SECONDS,
  });

  return {
    tokens: { accessToken, refreshToken, expiresIn: env.JWT_ACCESS_TTL_SECONDS },
    jti,
  };
}

export async function persistRefreshToken(jti: string, userId: string): Promise<void> {
  const expiresAt = new Date(Date.now() + env.JWT_REFRESH_TTL_SECONDS * 1000).toISOString();
  const doc: RefreshTokenDoc = {
    userId,
    revoked: false,
    expiresAt,
    replacedBy: null,
    createdAt: FieldValue.serverTimestamp(),
  };
  await firestore.collection(TOKENS_COLLECTION).doc(jti).set(doc);
}

export async function rotate(refreshToken: string): Promise<AuthTokens & { userId: string; role: Role; employeeId: string | null; email: string }> {
  let payload: RefreshTokenPayload;
  try {
    payload = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as RefreshTokenPayload;
  } catch {
    throw new UnauthorizedError('Invalid refresh token');
  }

  if (payload.type !== 'refresh') throw new UnauthorizedError('Invalid token type');

  const ref = firestore.collection(TOKENS_COLLECTION).doc(payload.jti);
  const snap = await ref.get();

  if (!snap.exists) throw new UnauthorizedError('Refresh token not found');

  const doc = snap.data() as RefreshTokenDoc;
  const expiresAt = typeof doc.expiresAt === 'string' ? doc.expiresAt : (doc.expiresAt as unknown as Timestamp).toDate().toISOString();

  if (new Date(expiresAt) < new Date()) throw new UnauthorizedError('Refresh token expired');

  if (doc.revoked) {
    // Token reuse detected — revoke entire family
    await revokeAllForUser(doc.userId);
    await recordAudit({
      action: 'auth.token_refreshed',
      severity: 'critical',
      actorId: doc.userId,
      actorName: 'System',
      actorRole: 'system',
      description: 'Refresh token reuse detected — all sessions revoked',
      metadata: { reuseDetected: true, jti: payload.jti },
    });
    logger.warn('Refresh token reuse detected', { userId: doc.userId });
    throw new UnauthorizedError('Session invalidated due to suspicious activity. Please log in again.');
  }

  // Look up the user to re-embed current role (it may have changed)
  const userSnap = await firestore.collection('users').doc(doc.userId).get();
  if (!userSnap.exists) throw new UnauthorizedError('User not found');
  const user = userSnap.data() as { role: Role; email: string; employeeId: string | null };

  const { tokens, jti: newJti } = issueTokens({
    sub: doc.userId,
    email: user.email,
    role: user.role,
    employeeId: user.employeeId,
  });

  // Mark old revoked, point to new
  await ref.update({ revoked: true, replacedBy: newJti });
  await persistRefreshToken(newJti, doc.userId);

  return { ...tokens, userId: doc.userId, role: user.role, employeeId: user.employeeId, email: user.email };
}

export async function revoke(jti: string): Promise<void> {
  await firestore.collection(TOKENS_COLLECTION).doc(jti).update({ revoked: true });
}

export async function revokeAllForUser(userId: string): Promise<void> {
  const snap = await firestore
    .collection(TOKENS_COLLECTION)
    .where('userId', '==', userId)
    .where('revoked', '==', false)
    .get();

  const batch = firestore.batch();
  snap.docs.forEach((d) => batch.update(d.ref, { revoked: true }));
  await batch.commit();
}
