import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { describe, expect, it } from 'vitest';
import { ConfigError, readServiceConfig, readWebsiteConfig } from '../src/index.ts';

const EXAMPLE = parseEnv(
  readFileSync(new URL('../../../.env.example', import.meta.url), 'utf8'),
);

const OWN_SECRETS = {
  APP_SECRET: 'q'.repeat(32),
  ACCOUNT_LINKING_SECRET: 'w'.repeat(32),
};
const PUBLIC = {
  APP_URL: 'https://azan.example',
  AZAN_SERVICE_URL: 'https://alexa.azan.example',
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

  it('give each part only the secrets it needs', () => {
    expect(readServiceConfig(EXAMPLE)).not.toHaveProperty('accountLinkingSecret');
    expect(readWebsiteConfig(EXAMPLE)).not.toHaveProperty('gatewaySecret');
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
    const live = { ...EXAMPLE, ...OWN_SECRETS, ...PUBLIC };

    expect(() => readWebsiteConfig(live)).toThrow('PRETEND_SERVICES_URL');
    const real = { ...live, PRETEND_SERVICES_URL: '' };
    expect(readWebsiteConfig(real).appUrl).toBe('https://azan.example');
    for (const name of ['APP_URL', 'AZAN_SERVICE_URL']) {
      const plain = { ...real, [name]: 'http://azan.example' };
      expect(() => readWebsiteConfig(plain)).toThrow(`${name} must start with https://`);
    }
  });

  it.each([
    ['APP_SECRET', readWebsiteConfig],
    ['ACCOUNT_LINKING_SECRET', readWebsiteConfig],
    ['ALEXA_GATEWAY_SECRET', readServiceConfig],
  ] as const)('never allow the example %s on a public address', (name, read) => {
    const live = { ...EXAMPLE, ...OWN_SECRETS, ...PUBLIC, PRETEND_SERVICES_URL: '' };

    expect(() => read({ ...live, [name]: EXAMPLE[name] })).toThrow(name);
  });
});
