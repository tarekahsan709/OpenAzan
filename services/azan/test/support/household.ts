import { systemClock as clock } from '../../src/adapters/system-clock.ts';
import { OpenSkill } from '../../src/application/open-skill.ts';
import { PlanAzans } from '../../src/application/plan-azans.ts';
import {
  HomeUnlinkedError,
  type MotionSensor,
  type SensorState,
} from '../../src/application/ports.ts';
import { RecordStart } from '../../src/application/record-start.ts';
import { RunDueAzans } from '../../src/application/run-due-azans.ts';
import { UnlinkHome } from '../../src/application/unlink-home.ts';
import type { Home, HomeId } from '../../src/domain/home.ts';
import {
  HOME,
  LONDON,
  secondsAfter,
  silentLogger as logger,
  TIMING,
} from './fixtures.ts';
import {
  InMemoryHomeRepository,
  InMemoryPlayRepository,
} from './in-memory-repositories.ts';

const ROUTINE_DELAY_SECONDS = 2;
const BUFFERING_SECONDS = 1;

/**
 * The whole service, with Alexa and a house full of speakers acted out in memory.
 * Time comes from Vitest's fake timers.
 */
export function createHousehold({ homes = [HOME], speakers = ['kitchen'] } = {}) {
  const homeRepository = new InMemoryHomeRepository(...homes);
  const plays = new InMemoryPlayRepository();
  const alexa = new PretendAlexa();
  const place = LONDON;
  const timing = TIMING;

  const identifier = { identify: (token: string) => Promise.resolve(token as HomeId) };
  const recordings = {
    urlFor: (name: string) => Promise.resolve(`https://audio.example/${name}.mp3`),
  };
  const openSkill = new OpenSkill({
    clock,
    identifier,
    plays,
    recordings,
    place,
    timing,
  });
  const recordStart = new RecordStart({ clock, plays, logger });
  const unlinkHome = new UnlinkHome({ homes: homeRepository, plays, logger });

  /** What the saved routine does on one speaker: open the skill, then play what it says. */
  async function runRoutine(homeId: HomeId, speaker: string) {
    await clock.sleepUntil(secondsAfter(clock.now(), ROUTINE_DELAY_SECONDS));
    const result = await openSkill.run(homeId, speaker);
    if (result.kind !== 'play') return;
    alexa.heard.push({ speaker, prayer: result.play.prayer, url: result.url });
    await clock.sleepUntil(secondsAfter(clock.now(), BUFFERING_SECONDS));
    await recordStart.run(result.play.id, speaker);
  }

  alexa.onMotion = ({ id }) => {
    for (const speaker of speakers) {
      if (!alexa.unplugged.has(speaker)) void runRoutine(id, speaker);
    }
  };

  return {
    alexa,
    homes: homeRepository,
    plays,
    openSkill,
    planAzans: new PlanAzans({
      clock,
      homes: homeRepository,
      plays,
      logger,
      place,
      timing,
    }),
    runDueAzans: new RunDueAzans({
      clock,
      homes: homeRepository,
      plays,
      sensor: alexa,
      unlinkHome,
      logger,
    }),
  };
}

/** Starts the routine only when the sensor goes from still to moving, as Alexa does. */
class PretendAlexa implements MotionSensor {
  readonly events: { homeId: HomeId; state: SensorState; at: Date }[] = [];
  readonly heard: { speaker: string; prayer: string; url: string }[] = [];
  readonly unplugged = new Set<string>();
  readonly unlinked = new Set<HomeId>();
  /** Reports that will be lost on the way, each once. */
  readonly losses: SensorState[] = [];
  onMotion: (home: Home) => void = () => undefined;
  readonly #moving = new Set<HomeId>();

  report(home: Home, state: SensorState, at: Date): Promise<void> {
    if (this.unlinked.has(home.id)) return Promise.reject(new HomeUnlinkedError());
    const loss = this.losses.indexOf(state);
    if (loss >= 0) {
      this.losses.splice(loss, 1);
      return Promise.reject(new Error('Alexa is unavailable'));
    }

    this.events.push({ homeId: home.id, state, at });
    const wasMoving = this.#moving.has(home.id);
    if (state === 'motion') this.#moving.add(home.id);
    else this.#moving.delete(home.id);
    if (state === 'motion' && !wasMoving) this.onMotion(home);
    return Promise.resolve();
  }
}
