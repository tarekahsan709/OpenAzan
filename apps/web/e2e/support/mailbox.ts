import { expect, type APIRequestContext } from '@playwright/test';

interface ReceivedEmail {
  readonly to: string;
  readonly subject: string;
  readonly text: string;
  readonly html: string;
}

/** Waits for an email from the app and returns the newest that matches. */
export async function waitForEmail(
  request: APIRequestContext,
  to: string,
  subject: RegExp,
): Promise<ReceivedEmail> {
  let found: ReceivedEmail | undefined;
  await expect
    .poll(
      async () => {
        const response = await request.get('http://localhost:1080/emails.json');
        const emails = (await response.json()) as ReceivedEmail[];
        found = emails.find(
          (email) => email.to.includes(to) && subject.test(email.subject),
        );
        return found?.subject;
      },
      { timeout: 90_000 },
    )
    .toBeDefined();
  return found!;
}

export function linkIn({ html }: ReceivedEmail): string {
  return /href="([^"]+)"/.exec(html)![1]!;
}
