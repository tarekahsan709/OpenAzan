/**
 * What browsers may do on our pages. The admin panel and Next.js both write inline scripts, so
 * those have to be allowed, but nothing may load from, or send to, a site we don't use.
 */
export function securityHeaders(storageEndpoint = process.env.STORAGE_ENDPOINT ?? '') {
  const isDevelopment = process.env.NODE_ENV === 'development';
  // Admins send recordings straight to storage, and play them from there.
  const storage = storageEndpoint && new URL(storageEndpoint).origin;
  const policy = {
    'default-src': "'self'",
    'script-src': `'self' 'unsafe-inline'${isDevelopment ? " 'unsafe-eval'" : ''}`,
    'style-src': "'self' 'unsafe-inline'",
    'img-src': "'self' data: blob:",
    'media-src': `'self' blob: ${storage}`,
    'connect-src': `'self' ${storage}`,
    'object-src': "'none'",
    'base-uri': "'self'",
    'frame-ancestors': "'none'",
  };

  return [
    {
      key: 'Content-Security-Policy',
      value: Object.entries(policy)
        .map(([directive, sources]) => `${directive} ${sources}`.trim())
        .join('; '),
    },
    { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  ];
}
