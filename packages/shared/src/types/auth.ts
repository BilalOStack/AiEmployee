import type { Role } from '../constants/roles.js';
import type { BaseDocument, ISODateString } from './common.js';

/** Firestore `users` document — auth/identity layer, mirrors Firebase Auth. */
export interface UserDoc extends BaseDocument {
  email: string;
  displayName: string;
  photoURL: string | null;
  role: Role;
  /** Linked employees/{id} document; null until HR completes onboarding. */
  employeeId: string | null;
  emailVerified: boolean;
  isActive: boolean;
  lastLoginAt: ISODateString | null;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  /** Access-token lifetime in seconds. */
  expiresIn: number;
}

export interface AuthSession {
  user: UserDoc;
  tokens: AuthTokens;
}

/** Payload encoded inside our API access token (JWT). */
export interface AccessTokenPayload {
  sub: string; // user id (Firebase uid)
  email: string;
  role: Role;
  employeeId: string | null;
  type: 'access';
}

export interface RefreshTokenPayload {
  sub: string;
  /** Rotation id — invalidated server-side on each refresh. */
  jti: string;
  type: 'refresh';
}
