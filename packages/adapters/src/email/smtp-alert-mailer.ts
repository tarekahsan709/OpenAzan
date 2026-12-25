import { createTransport } from 'nodemailer';
import { z } from 'zod';
import type { AlertMailer, Listener, MissedAzan } from '@openazan/core';
import type { Email } from './layout.ts';
import { alexaDisconnectedEmail, missedAzanEmail } from './listener-emails.ts';

/** A mail server that hangs must not hold up anyone's azan. */
const TIMEOUTS = {
  connectionTimeout: 10_000,
  greetingTimeout: 10_000,
  socketTimeout: 20_000,
};

const smtpError = z.object({ code: z.string(), responseCode: z.number() }).partial();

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
    this.#transport = transport ?? createTransport({ url: settings.url, ...TIMEOUTS });
  }

  sendMissedAzan(listener: Listener, missed: MissedAzan): Promise<void> {
    return this.#send(listener, missedAzanEmail(listener, missed, this.#settings.appUrl));
  }

  sendAlexaDisconnected(listener: Listener): Promise<void> {
    return this.#send(listener, alexaDisconnectedEmail(listener, this.#settings.appUrl));
  }

  async #send({ email: to }: Listener, email: Email): Promise<void> {
    try {
      await this.#transport.sendMail({ from: this.#settings.from, to, ...email });
    } catch (error) {
      throw withoutRecipient(error);
    }
  }
}

/** Mail servers quote the recipient when they refuse, so keep only the codes. */
function withoutRecipient(error: unknown): Error {
  const { code = 'unknown', responseCode = '' } = smtpError.safeParse(error).data ?? {};
  return new Error(`The mail server refused an email: ${code} ${responseCode}`.trim());
}
