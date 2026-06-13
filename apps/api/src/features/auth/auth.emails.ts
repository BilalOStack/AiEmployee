import { emailLayout, sendEmail } from '../../services/email.service.js';

export function buildWelcomeEmail(name: string, verifyLink: string): { subject: string; html: string } {
  return {
    subject: 'Welcome to WorkSphere AI — verify your email',
    html: emailLayout(
      `Welcome, ${name}!`,
      `<p>Your WorkSphere AI account has been created. Please verify your email address to get started.</p>`,
      verifyLink,
      'Verify email address',
    ),
  };
}

export function buildVerificationEmail(name: string, link: string): { subject: string; html: string } {
  return {
    subject: 'Verify your WorkSphere AI email address',
    html: emailLayout(
      'Verify your email',
      `<p>Hi ${name},</p><p>Click the button below to verify your email address. This link expires in 1 hour.</p>`,
      link,
      'Verify email address',
    ),
  };
}

export function buildPasswordResetEmail(name: string, link: string): { subject: string; html: string } {
  return {
    subject: 'Reset your WorkSphere AI password',
    html: emailLayout(
      'Reset your password',
      `<p>Hi ${name},</p><p>We received a request to reset your password. Click the button below — the link expires in 1 hour. If you didn't request this, you can safely ignore this email.</p>`,
      link,
      'Reset password',
    ),
  };
}

export async function sendWelcomeEmail(email: string, name: string, verifyLink: string): Promise<void> {
  const { subject, html } = buildWelcomeEmail(name, verifyLink);
  await sendEmail({ to: email, subject, html });
}

export async function sendPasswordResetEmail(email: string, name: string, link: string): Promise<void> {
  const { subject, html } = buildPasswordResetEmail(name, link);
  await sendEmail({ to: email, subject, html });
}

export async function sendVerificationEmail(email: string, name: string, link: string): Promise<void> {
  const { subject, html } = buildVerificationEmail(name, link);
  await sendEmail({ to: email, subject, html });
}
