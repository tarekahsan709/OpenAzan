import type { Logger } from '@openazan/core';

/** Writes one JSON object per line, which CloudWatch can filter by field. */
export const consoleLogger: Logger = {
  info: (message, fields) => {
    console.log(JSON.stringify({ level: 'info', message, ...fields }));
  },
  error: (message, error, fields) => {
    const cause =
      error instanceof Error ? `${error.name}: ${error.message}` : 'Unknown error';
    console.error(JSON.stringify({ level: 'error', message, cause, ...fields }));
  },
};
