import { attachDatabasePool } from '@vercel/functions';
import { composeWebsite, type Website } from '@openazan/composition';
import { readWebsiteConfig } from '@openazan/config';

export const config = readWebsiteConfig(process.env);

// Development reloads modules often, and each copy would open database connections of its own.
const kept = globalThis as { openAzanWebsite?: Website };

/** Every use case, connected to the real world. The one instance for this process. */
export const website = (kept.openAzanWebsite ??= composeWebsite(config));

// Vercel puts servers to sleep between requests, which would break idle connections. This
// closes them first. It does nothing anywhere else.
attachDatabasePool(website.databasePool);
