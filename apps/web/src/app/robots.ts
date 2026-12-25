import type { MetadataRoute } from 'next';
import { config } from '@/server/website.ts';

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
