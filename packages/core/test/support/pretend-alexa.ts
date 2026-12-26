import {
  AlexaUnlinkedError,
  type AlexaLink,
  type ListenerId,
  type MotionSensor,
  type SensorState,
  type SkillSwitch,
} from '../../src/index.ts';

/** Starts the routine only when the sensor goes from still to moving, as Alexa does. */
export class PretendAlexa implements MotionSensor, SkillSwitch {
  readonly events: { listenerId: ListenerId; state: SensorState; at: Date }[] = [];
  readonly heard: { speaker: string; prayer: string; url: string }[] = [];
  readonly unplugged = new Set<string>();
  /** Who has the skill turned off. */
  readonly unlinked = new Set<ListenerId>();
  /** Reports that will be lost on the way, each once. */
  readonly losses: SensorState[] = [];
  onMotion: (listenerId: ListenerId) => void = () => undefined;
  readonly #moving = new Set<ListenerId>();

  turnOff({ listenerId }: AlexaLink): Promise<void> {
    this.unlinked.add(listenerId);
    return Promise.resolve();
  }

  report({ listenerId }: AlexaLink, state: SensorState, at: Date): Promise<void> {
    if (this.unlinked.has(listenerId)) return Promise.reject(new AlexaUnlinkedError());
    const loss = this.losses.indexOf(state);
    if (loss >= 0) {
      this.losses.splice(loss, 1);
      return Promise.reject(new Error('Alexa is unavailable'));
    }

    this.events.push({ listenerId, state, at });
    const wasMoving = this.#moving.has(listenerId);
    if (state === 'motion') this.#moving.add(listenerId);
    else this.#moving.delete(listenerId);
    if (state === 'motion' && !wasMoving) this.onMotion(listenerId);
    return Promise.resolve();
  }
}
