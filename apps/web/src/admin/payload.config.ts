import { nodemailerAdapter } from '@payloadcms/email-nodemailer';
import { postgresAdapter } from '@payloadcms/db-postgres';
import { buildConfig } from 'payload';
import { payloadTotp } from 'payload-totp';
import sharp from 'sharp';
import { deriveKey } from '@openazan/adapters/system';
import { config } from '@/server/website.ts';
import { Admins } from './collections/admins.ts';
import { Recordings } from './collections/recordings.ts';
import { Azan } from './globals/azan.ts';
import { Timing } from './globals/timing.ts';
import { inviteFirstOwner } from './invitations/invite-first-owner.ts';

const folder = import.meta.dirname;
const { appUrl, appSecret, databaseUrl, email } = config;
const [, senderName = 'OpenAzan', senderAddress = email.from] =
  /^(.*?)\s*<(.+)>$/.exec(email.from) ?? [];

/** The admin panel, at /admin. It keeps its own tables and publishes to the azan service. */
export default buildConfig({
  serverURL: appUrl,
  csrf: [appUrl],
  secret: deriveKey(appSecret, 'admin-sessions').toString('hex'),
  collections: [Recordings, Admins],
  globals: [Azan, Timing],
  graphQL: { disable: true },
  telemetry: false,
  sharp,
  admin: {
    user: 'admins',
    // The other choice, Gravatar, tells an outside service whenever an admin signs in.
    avatar: 'default',
    meta: { titleSuffix: ' – OpenAzan', icons: [{ url: '/icon.svg' }] },
    importMap: {
      baseDir: `${folder}/../..`,
      importMapFile: `${folder}/../app/(admin)/admin/importMap.js`,
    },
    components: {
      graphics: {
        Icon: '@/admin/branding/brand.tsx#BrandIcon',
        Logo: '@/admin/branding/brand.tsx#BrandLogo',
      },
      beforeDashboard: ['@/admin/dashboard/service-health.tsx#ServiceHealth'],
      afterNavLinks: ['@/admin/listeners/nav-link.tsx#ListenersNavLink'],
      views: {
        listeners: {
          path: '/listeners',
          Component: '@/admin/listeners/listeners-view.tsx#ListenersView',
        },
      },
    },
  },
  typescript: { outputFile: `${folder}/payload-types.ts` },
  db: postgresAdapter({
    pool: { connectionString: databaseUrl, max: 5, idleTimeoutMillis: 5000 },
    schemaName: 'admin',
    migrationDir: `${folder}/migrations`,
    // The same migrations run in development and in production.
    push: false,
  }),
  email: nodemailerAdapter({
    defaultFromName: senderName,
    defaultFromAddress: senderAddress,
    transportOptions: { url: email.smtpUrl },
    skipVerify: true,
  }),
  onInit: inviteFirstOwner,
  plugins: [
    // This one has to come last, because it wraps the access rules of everything before it.
    payloadTotp({ collection: 'admins', forceSetup: true, totp: { issuer: 'OpenAzan' } }),
  ],
});
