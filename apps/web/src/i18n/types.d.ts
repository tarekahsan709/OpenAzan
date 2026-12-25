import type { Locale } from '@openazan/core';
import type messages from './messages/en.json';

declare module 'next-intl' {
  /** Lets TypeScript check every message key and language. */
  interface AppConfig {
    Locale: Locale;
    Messages: typeof messages;
  }
}
