import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { withPayload } from '@payloadcms/next/withPayload';
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
import { securityHeaders } from './src/server/security-headers.ts';

// The whole repository shares one .env file. Hosting services set the variables themselves.
const sharedSettings = fileURLToPath(new URL('../../.env', import.meta.url));
if (existsSync(sharedSettings)) process.loadEnvFile(sharedSettings);

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const nextConfig: NextConfig = {
  poweredByHeader: false,
  agentRules: false,
  experimental: { agentUpgrade: false },
  // The workspace's own packages are TypeScript, so Next.js compiles them with the app.
  transpilePackages: [
    '@openazan/adapters',
    '@openazan/composition',
    '@openazan/config',
    '@openazan/core',
    '@openazan/times',
  ],
  headers: () => Promise.resolve([{ source: '/:path*', headers: securityHeaders() }]),
};

export default withPayload(withNextIntl(nextConfig), { devBundleServerPackages: false });
