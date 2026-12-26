import type { AlexaLink } from './alexa-link.ts';
import type { Listener } from './listener.ts';
import type { Speaker } from './speaker.ts';

export const SETUP_STEPS = ['city', 'link', 'routine', 'name'] as const;
export type SetupStep = (typeof SETUP_STEPS)[number];

/** The first thing a listener still has to do, or `undefined` once setup is finished. */
export function nextSetupStep(
  listener: Listener,
  link: AlexaLink | undefined,
  speakers: readonly Speaker[],
): SetupStep | undefined {
  if (!listener.city) return 'city';
  if (!link) return 'link';
  if (speakers.length === 0) return 'routine';
  if (speakers.every(({ name }) => !name)) return 'name';
  return undefined;
}
