import { z } from 'zod';
import { ALL_ROLES } from '../constants/roles.js';

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Z]/, 'Password must contain an uppercase letter')
  .regex(/[a-z]/, 'Password must contain a lowercase letter')
  .regex(/[0-9]/, 'Password must contain a number');

export const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    displayName: z.string().min(2, 'Name must be at least 2 characters').max(100),
    email: z.string().email('Enter a valid email address'),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });
export type RegisterInput = z.infer<typeof registerSchema>;

export const forgotPasswordSchema = z.object({
  email: z.string().email('Enter a valid email address'),
});
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

/**
 * Token-exchange flow: the client authenticates against Firebase Auth with
 * the SDK (loginSchema/registerSchema validate the form), then exchanges the
 * Firebase ID token for the API's own JWT pair via these endpoints.
 */
export const sessionExchangeSchema = z.object({
  idToken: z.string().min(10, 'Firebase ID token is required'),
});
export type SessionExchangeInput = z.infer<typeof sessionExchangeSchema>;

export const registerExchangeSchema = z.object({
  idToken: z.string().min(10, 'Firebase ID token is required'),
  displayName: z.string().min(2).max(100),
});
export type RegisterExchangeInput = z.infer<typeof registerExchangeSchema>;

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1),
});
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;

export const changeRoleSchema = z.object({
  role: z.enum(ALL_ROLES as [string, ...string[]]),
});
export type ChangeRoleInput = z.infer<typeof changeRoleSchema>;
