import { describe, expect, it } from 'vitest';
import { nextSetupStep } from '../../src/index.ts';
import { linkFor, LISTENER, MORNING } from '../support/fixtures.ts';

describe('nextSetupStep', () => {
  const speaker = {
    id: 's',
    listenerId: LISTENER.id,
    deviceId: 'kitchen',
    firstSeenAt: MORNING,
  } as never;

  it('leads from the city to a named speaker', () => {
    const { city: _, ...newcomer } = LISTENER;
    const link = linkFor(LISTENER.id);

    expect(nextSetupStep(newcomer, undefined, [])).toBe('city');
    expect(nextSetupStep(LISTENER, undefined, [])).toBe('link');
    expect(nextSetupStep(LISTENER, link, [])).toBe('routine');
    expect(nextSetupStep(LISTENER, link, [speaker])).toBe('name');
    expect(
      nextSetupStep(LISTENER, link, [
        { ...(speaker as object), name: 'Kitchen' } as never,
      ]),
    ).toBeUndefined();
  });
});
