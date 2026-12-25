import { createTransport } from 'nodemailer';
import type { AlertMailer, Listener, MissedAzan } from '@openazan/core';
import { missedAzanEmail, type Email } from './missed-azan-email.ts';

export interface SmtpSettings {
  /** Such as `smtps://user:password@smtp.example.com`. */
  readonly url: string;
  readonly from: string;
  readonly appUrl: string;
}

/** The part of nodemailer we use. */
export interface AlertTransport {
  sendMail(message: Email & { from: string; to: string }): Promise<unknown>;
}

/** Sends alerts through any SMTP server, so no email provider is built in. */
export class SmtpAlertMailer implements AlertMailer {
  readonly #settings: SmtpSettings;
  readonly #transport: AlertTransport;

  constructor(settings: SmtpSettings, transport?: AlertTransport) {
    this.#settings = settings;
    this.#transport = transport ?? createTransport(settings.url);
  }

  async sendMissedAzan(listener: Listener, missed: MissedAzan): Promise<void> {
    const { from, appUrl } = this.#settings;
    await this.#transport.sendMail({
      from,
      to: listener.email,
      ...missedAzanEmail(listener, missed, appUrl),
    });
  }
}
