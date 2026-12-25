import { expect, it } from 'vitest';
import { securityHeaders } from '../src/server/security-headers.ts';

it('lets pages talk to our own site and storage, and nobody else', () => {
  const headers = securityHeaders('https://account.r2.cloudflarestorage.com/path');
  const policy = headers.find(({ key }) => key === 'Content-Security-Policy')?.value;

  expect(policy).toContain(
    "connect-src 'self' https://account.r2.cloudflarestorage.com;",
  );
  expect(policy).toContain("frame-ancestors 'none'");
  expect(policy).not.toContain('*');
  expect(policy).not.toContain('unsafe-eval');
});
