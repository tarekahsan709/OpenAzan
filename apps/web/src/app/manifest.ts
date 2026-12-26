import type { MetadataRoute } from 'next';

/** Lets people keep the website on their home screen like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'OpenAzan',
    short_name: 'OpenAzan',
    start_url: '/home',
    display: 'standalone',
    background_color: '#f5f8fd',
    theme_color: '#2340a8',
    icons: [
      { src: '/icon.svg', type: 'image/svg+xml', sizes: 'any' },
      { src: '/icon-512.png', type: 'image/png', sizes: '512x512' },
      { src: '/icon-512.png', type: 'image/png', sizes: '512x512', purpose: 'maskable' },
    ],
  };
}
