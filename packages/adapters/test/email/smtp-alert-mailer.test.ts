import { describe, expect, it, vi } from 'vitest';
import type { Speaker } from '@openazan/core';
import { aPlay, LISTENER, LONDON } from '@openazan/core/testing';
import { SmtpAlertMailer, type AlertTransport } from '../../src/email/index.ts';

const speaker = (name?: string) =>
  ({ id: 's', listenerId: LISTENER.id, deviceId: 'd', ...(name && { name }) }) as Speaker;

async function send(locale: 'en' | 'ar', speakers: Speaker[]) {
  const sendMail = vi.fn<AlertTransport['sendMail']>(() => Promise.resolve());
  const mailer = new SmtpAlertMailer(
    {
      url: 'smtp://x',
      from: 'OpenAzan <azan@example.com>',
      appUrl: 'https://azan.example',
    },
    { sendMail },
  );
  await mailer.sendMissedAzan(
    { ...LISTENER, locale },
    { play: aPlay(), city: LONDON, speakers },
  );
  return sendMail.mock.calls[0]![0];
}

describe('the missed-azan email', () => {
  it('names the prayer, the local time and the speakers, and one thing to do', async () => {
    const email = await send('en', [speaker('Kitchen'), speaker()]);

    expect(email).toMatchObject({
      from: 'OpenAzan <azan@example.com>',
      to: LISTENER.email,
      subject: "Your Dhuhr azan didn't play",
    });
    expect(email.text).toMatch(
      /12:02.PM in London didn't play on: Kitchen and Your speaker/,
    );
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
