import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { describe, expect, it } from 'vitest';
import {
  ConfigError,
  readServiceConfig,
  readWebsiteConfig,
  SERVICE_VARIABLE_NAMES,
} from '../src/index.ts';

const EXAMPLE = parseEnv(
  readFileSync(new URL('../../../.env.example', import.meta.url), 'utf8'),
);

const OWN_SECRETS = {
  APP_SECRET: 'q'.repeat(32),
  ACCOUNT_LINKING_SECRET: 'w'.repeat(32),
};

describe('the settings', () => {
  it('work for development exactly as the example file gives them', () => {
    const config = readWebsiteConfig(EXAMPLE);

    expect(config).toMatchObject({
      appUrl: 'http://localhost:3000',
      pretendServicesUrl: 'http://localhost:4000',
      alexa: { regions: ['EU'] },
    });
    expect(config).not.toHaveProperty('routineLink');
  });

  it('give the azan service only what it needs', () => {
    const forService = Object.fromEntries(
      SERVICE_VARIABLE_NAMES.map((name) => [name, EXAMPLE[name]]),
    );

    expect(readServiceConfig(forService).databaseUrl).toBe(EXAMPLE.DATABASE_URL);
    expect(SERVICE_VARIABLE_NAMES).not.toContain('LOGIN_CLIENT_SECRET');
  });

  it('list every mistake at once, by name', () => {
    const broken = {
      ...EXAMPLE,
      APP_SECRET: 'short',
      ALEXA_REGIONS: 'EU,Mars',
      SMTP_URL: '',
    };

    const read = () => readWebsiteConfig(broken);

    expect(read).toThrow(ConfigError);
    expect(read).toThrow(/APP_SECRET/);
    expect(read).toThrow(/ALEXA_REGIONS/);
    expect(read).toThrow(/SMTP_URL/);
  });

  it('never repeat a secret in an error message', () => {
    expect(() => readWebsiteConfig({ ...EXAMPLE, APP_SECRET: 'short-secret' })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining('short-secret') }),
    );
  });

  it('never allow a pretend Amazon, or plain HTTP, on a public address', () => {
    const live = { ...EXAMPLE, ...OWN_SECRETS, APP_URL: 'https://azan.example' };

    expect(() => readWebsiteConfig(live)).toThrow('PRETEND_SERVICES_URL');
    expect(readWebsiteConfig({ ...live, PRETEND_SERVICES_URL: '' }).appUrl).toBe(
      'https://azan.example',
    );
    expect(() =>
      readWebsiteConfig({
        ...live,
        APP_URL: 'http://azan.example',
        PRETEND_SERVICES_URL: '',
      }),
    ).toThrow('https://');
  });

  it.each(['APP_SECRET', 'ACCOUNT_LINKING_SECRET'] as const)(
    'never allow the example %s on a public address',
    (name) => {
      const live = {
        ...EXAMPLE,
        ...OWN_SECRETS,
        [name]: EXAMPLE[name],
        APP_URL: 'https://azan.example',
        PRETEND_SERVICES_URL: '',
      };

      expect(() => readWebsiteConfig(live)).toThrow(name);
    },
  );
});
