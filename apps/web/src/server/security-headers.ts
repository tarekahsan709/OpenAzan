/**
 * What browsers may do on our pages. The admin panel and Next.js both write inline scripts, so
 * those have to be allowed, but nothing may load from, or send to, any other site.
 */
const CONTENT_POLICY = {
  'default-src': "'self'",
  'script-src': "'self' 'unsafe-inline'",
  'style-src': "'self' 'unsafe-inline'",
  'img-src': "'self' data: blob:",
  'media-src': "'self' blob:",
  'object-src': "'none'",
  'base-uri': "'self'",
  'frame-ancestors': "'none'",
};

export function securityHeaders() {
  const isDevelopment = process.env.NODE_ENV === 'development';
  const policy = Object.entries(CONTENT_POLICY)
    .map(([directive, sources]) => `${directive} ${sources}`)
    .join('; ');
  return [
    {
      key: 'Content-Security-Policy',
      // While developing, React puts its error messages together with `eval`.
      value: isDevelopment
        ? policy.replace("script-src 'self'", "script-src 'self' 'unsafe-eval'")
        : policy,
    },
    { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  ];
}
