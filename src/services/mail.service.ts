// src/services/mail.service.ts
import nodemailer from 'nodemailer';
import { env } from '@/config/env';

export class MailService {
  private transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE, // false for 587
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
    },
  });

  async sendEmail(opts: {
    to: string;
    subject: string;
    template: 'verify-email';
    variables: {
      firstName: string;
      verifyUrl: string;
    };
  }) {
    const html = this.renderTemplate(opts.variables);

    await this.transporter.sendMail({
      from: `"${env.SMTP_FROM_NAME}" <${env.SMTP_FROM_EMAIL}>`,
      to: opts.to,
      subject: opts.subject,
      html,
    });
  }

  private renderTemplate(vars: {
    firstName: string;
    verifyUrl: string;
  }) {
    return `
      <div style="font-family: sans-serif">
        <h2>Hello ${vars.firstName} 👋</h2>
        <p>Please verify your email by clicking the link below:</p>
        <p>
          <a href="${vars.verifyUrl}" target="_blank">
            Verify Email
          </a>
        </p>
        <p>This link expires in 24 hours.</p>
      </div>
    `;
  }
}
