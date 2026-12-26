import { describe, expect, it, vi } from 'vitest';
import {
  DUE,
  InMemoryAlexaLinkRepository,
  InMemoryDatabase,
  linkFor,
  LISTENER,
} from '@openazan/core/testing';
import { AlexaAccess, AlexaSkillSwitch, AMAZON } from '../../src/amazon/index.ts';
import { fakeFetch, sentTo } from '../support/fake-fetch.ts';

const LINK = linkFor(LISTENER.id);
const RENEWED = { accessToken: 'renewed', refreshToken: 'r', expiresAt: DUE };

function createSwitch(fetch: ReturnType<typeof fakeFetch>) {
  const access = new AlexaAccess({
    amazon: { refresh: vi.fn(() => Promise.resolve(RENEWED)) },
    links: new InMemoryAlexaLinkRepository(new InMemoryDatabase()),
    clock: { now: () => DUE },
  });
  return new AlexaSkillSwitch({
    skillId: 'amzn1.ask.skill.1',
    endpoints: AMAZON,
    access,
    fetch,
  });
}

describe('AlexaSkillSwitch', () => {
  it("turns the skill off in the listener's own region", async () => {
    const fetch = fakeFetch({ status: 204 });

    await createSwitch(fetch).turnOff({ ...LINK, region: 'NA' });

    expect(sentTo(fetch)).toMatchObject({
      url: 'https://api.amazonalexa.com/v1/users/~current/skills/amzn1.ask.skill.1/enablement',
      headers: { authorization: `Bearer ${LINK.credentials.accessToken}` },
    });
    expect(fetch.mock.calls[0]?.[1]).toMatchObject({ method: 'DELETE' });
  });

  it('renews a permission that has run out first', async () => {
    const fetch = fakeFetch({ status: 204 });

    const credentials = { ...LINK.credentials, expiresAt: DUE };
    await createSwitch(fetch).turnOff({ ...LINK, credentials });

    expect(sentTo(fetch).headers).toMatchObject({ authorization: 'Bearer renewed' });
  });

  it('is content if the skill was off already, and reports anything else', async () => {
    await createSwitch(fakeFetch({ status: 404 })).turnOff(LINK);

    const refused = createSwitch(fakeFetch({ status: 500 })).turnOff(LINK);
    await expect(refused).rejects.toThrow('500');
  });
});
