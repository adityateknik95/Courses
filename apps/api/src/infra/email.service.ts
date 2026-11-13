import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EmailJob } from './queues';

/** Sends through Resend. Without RESEND_API_KEY it just logs, which is handy locally. */
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly apiKey?: string;
  private readonly from: string;

  constructor(config: ConfigService) {
    this.apiKey = config.get('RESEND_API_KEY') || undefined;
    this.from = config.get('EMAIL_FROM', 'no-reply@example.com');
  }

  async send(mail: EmailJob) {
    if (!this.apiKey) {
      this.logger.log(`[dev email] to=${mail.to} subject="${mail.subject}"`);
      return;
    }
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({ from: this.from, to: mail.to, subject: mail.subject, html: mail.html }),
    });
    if (!res.ok) throw new Error(`Email send failed: ${res.status} ${await res.text()}`);
  }
}
