import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env.js';
import { logger } from '../lib/logger.js';

let transporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  if (transporter) return transporter;
  if (!env.SMTP_HOST) {
    logger.warn('SMTP not configured — emails will be logged instead of sent');
    return null;
  }
  transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
  });
  return transporter;
}

interface SendEmailOptions {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
}

export async function sendEmail(options: SendEmailOptions): Promise<void> {
  const tx = getTransporter();
  if (!tx) {
    logger.info('Email (dry-run)', { to: options.to, subject: options.subject });
    return;
  }
  try {
    await tx.sendMail({ from: env.EMAIL_FROM, ...options });
    logger.info('Email sent', { to: options.to, subject: options.subject });
  } catch (err) {
    // Email failures must not break business flows; we log and continue.
    logger.error('Email send failed', {
      to: options.to,
      subject: options.subject,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

/** Branded transactional email shell shared by all templates. */
export function emailLayout(title: string, bodyHtml: string, ctaUrl?: string, ctaLabel?: string) {
  const button = ctaUrl
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px auto 0"><tr><td style="border-radius:8px;background:#4f46e5"><a href="${ctaUrl}" style="display:inline-block;padding:12px 28px;font-family:Segoe UI,Arial,sans-serif;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none">${ctaLabel ?? 'Open WorkSphere'}</a></td></tr></table>`
    : '';
  return `<!doctype html><html><body style="margin:0;padding:0;background:#f4f5fb">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:40px 16px">
    <tr><td align="center">
      <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(15,23,42,.08)">
        <tr><td style="background:linear-gradient(135deg,#4f46e5,#7c3aed);padding:28px 40px">
          <span style="font-family:Segoe UI,Arial,sans-serif;font-size:20px;font-weight:700;color:#ffffff">WorkSphere&nbsp;AI</span>
        </td></tr>
        <tr><td style="padding:36px 40px">
          <h1 style="margin:0 0 16px;font-family:Segoe UI,Arial,sans-serif;font-size:20px;color:#0f172a">${title}</h1>
          <div style="font-family:Segoe UI,Arial,sans-serif;font-size:15px;line-height:1.6;color:#334155">${bodyHtml}</div>
          ${button}
        </td></tr>
        <tr><td style="padding:20px 40px;background:#f8fafc;border-top:1px solid #e2e8f0">
          <p style="margin:0;font-family:Segoe UI,Arial,sans-serif;font-size:12px;color:#94a3b8">You received this email because you have a WorkSphere AI account.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}
