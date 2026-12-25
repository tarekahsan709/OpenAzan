import { describe, expect, it, vi } from 'vitest';
import type { Speaker } from '@openazan/core';
import { DUE, LISTENER, LONDON } from '@openazan/core/testing';
import { SmtpAlertMailer, type AlertTransport } from '../../src/email/index.ts';

const speaker = (name?: string) =>
  ({ id: 's', listenerId: LISTENER.id, deviceId: 'd', ...(name && { name }) }) as Speaker;

const mailerWith = (sendMail: AlertTransport['sendMail']) =>
  new SmtpAlertMailer(
    {
      url: 'smtp://x',
      from: 'OpenAzan <azan@example.com>',
      appUrl: 'https://azan.example',
    },
    { sendMail },
  );

async function send(locale: 'en' | 'ar', speakers: Speaker[]) {
  const sendMail = vi.fn<AlertTransport['sendMail']>(() => Promise.resolve());
  const mailer = mailerWith(sendMail);
  await mailer.sendMissedAzan(
    { ...LISTENER, locale },
    { prayer: 'dhuhr', dueAt: DUE, city: LONDON, speakers },
  );
  return sendMail.mock.calls[0]![0];
}

describe('the missed-azan email', () => {
  it('names the prayer, the local time and the speakers, and one thing to do', async () => {
    const email = await send('en', [speaker('Kitchen'), speaker()]);

    expect(email).toMatchObject({
      from: 'OpenAzan <azan@example.com>',
      to: LISTENER.email,
      subject: 'Your Dhuhr azan didn’t play',
    });
    expect(email.text).toMatch(/12:02.PM in London didn’t play on: Kitchen and New Echo/);
    expect(email.text).toContain('Play a test: https://azan.example/en/home');
  });

  it('is written right to left in Arabic', async () => {
    const email = await send('ar', [speaker('المطبخ')]);

    expect(email.subject).toBe('لم يُرفع أذان الظهر');
    expect(email.html).toContain('dir="rtl"');
  });

  it("can't be broken by a speaker's name", async () => {
    const email = await send('en', [speaker('<script>alert(1)</script>')]);

    expect(email.html).not.toContain('<script>');
  });
});

describe('the disconnected email', () => {
  it('says that the azan has stopped, and leads back to setup', async () => {
    const sendMail = vi.fn<AlertTransport['sendMail']>(() => Promise.resolve());

    await mailerWith(sendMail).sendAlexaDisconnected(LISTENER);

    const email = sendMail.mock.calls[0]![0];
    expect(email.subject).toBe('The azan has stopped: Alexa is disconnected');
    expect(email.text).toContain('Connect Alexa: https://azan.example/en/setup');
  });
});

describe('a mail server that refuses', () => {
  it("is reported without the recipient's address", async () => {
    const refusal = Object.assign(new Error(`550 no such user ${LISTENER.email}`), {
      code: 'EENVELOPE',
      responseCode: 550,
    });
    const mailer = mailerWith(() => Promise.reject(refusal));

    await expect(mailer.sendAlexaDisconnected(LISTENER)).rejects.toThrow(
      /^The mail server refused an email: EENVELOPE 550$/,
    );
  });
});
