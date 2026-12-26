import type { MetadataRoute } from 'next';
import { config } from '@/server/website.ts';

// The address is only known where the app runs, not where it was built.
export const dynamic = 'force-dynamic';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/admin', '/api', '/auth', '/oauth'],
    },
    sitemap: `${config.appUrl}/sitemap.xml`,
  };
}
