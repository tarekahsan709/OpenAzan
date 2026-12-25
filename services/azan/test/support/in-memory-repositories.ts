import type { HomeRepository, PlayRepository } from '../../src/application/ports.ts';
import type { Home, HomeId } from '../../src/domain/home.ts';
import type { Outcome, Play, PlayId } from '../../src/domain/play.ts';

/**
 * Behaves like the DynamoDB version. `play-repository.test.ts` holds both to one contract.
 * Each method reads and writes without awaiting in between, so it can't be interrupted.
 */
export class InMemoryPlayRepository implements PlayRepository {
  readonly #plays = new Map<string, Play>();

  plan(play: Play) {
    const stored = this.#get(play.id);
    const isUntouched = !stored?.outcome && !stored?.trippedAt.length;
    if (isUntouched) this.#plays.set(keyOf(play.id), play);
    return Promise.resolve();
  }

  find(id: PlayId) {
    return Promise.resolve(this.#get(id));
  }

  findOpenDueBefore(instant: Date) {
    const open = this.all().filter((play) => !play.outcome && play.dueAt < instant);
    return Promise.resolve(open.map((play) => play.id));
  }

  listFrom(homeId: HomeId, isoDate: string) {
    const plays = this.all().filter(
      ({ id }) => id.homeId === homeId && id.slot >= isoDate,
    );
    return Promise.resolve(plays.sort((a, b) => a.id.slot.localeCompare(b.id.slot)));
  }

  claimTrip({ id, trippedAt }: Play, at: Date) {
    const stored = this.#get(id);
    const isFirst =
      stored && !stored.outcome && stored.trippedAt.length === trippedAt.length;
    if (!isFirst) return Promise.resolve(false);
    return this.#change(id, { trippedAt: [...stored.trippedAt, at] }).then(() => true);
  }

  markCleared({ id, clearedAt }: Play, at: Date) {
    const stored = this.#get(id);
    if (stored?.clearedAt.length !== clearedAt.length) return Promise.resolve();
    return this.#change(id, { clearedAt: [...stored.clearedAt, at] });
  }

  markOpened(id: PlayId, deviceId: string, at: Date) {
    return this.#change(id, { openedAt: { [deviceId]: at, ...this.#get(id)?.openedAt } });
  }

  markStarted(id: PlayId, deviceId: string, at: Date) {
    return this.#change(id, {
      startedAt: { [deviceId]: at, ...this.#get(id)?.startedAt },
    });
  }

  close(id: PlayId, outcome: Outcome) {
    return this.#change(id, { outcome });
  }

  removeAll(homeId: HomeId) {
    for (const { id } of this.all()) {
      if (id.homeId === homeId) this.#plays.delete(keyOf(id));
    }
    return Promise.resolve();
  }

  all(): Play[] {
    return [...this.#plays.values()];
  }

  #get(id: PlayId): Play | undefined {
    return this.#plays.get(keyOf(id));
  }

  #change(id: PlayId, change: Partial<Play>): Promise<void> {
    const stored = this.#get(id);
    if (stored) this.#plays.set(keyOf(id), { ...stored, ...change });
    return Promise.resolve();
  }
}

export class InMemoryHomeRepository implements HomeRepository {
  readonly #homes = new Map<HomeId, Home>();

  constructor(...homes: Home[]) {
    for (const home of homes) this.#homes.set(home.id, home);
  }

  save(home: Home) {
    this.#homes.set(home.id, home);
    return Promise.resolve();
  }

  find(id: HomeId) {
    return Promise.resolve(this.#homes.get(id));
  }

  list() {
    return Promise.resolve([...this.#homes.values()]);
  }

  remove(id: HomeId) {
    this.#homes.delete(id);
    return Promise.resolve();
  }
}

function keyOf({ homeId, slot }: PlayId): string {
  return `${homeId}/${slot}`;
}
