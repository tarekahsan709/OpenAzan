import { describe, expect, it } from 'vitest';
import { nextStep, playToStart, startDelays } from '../../src/domain/play.ts';
import { aPlay, DUE, secondsAfter } from '../support/fixtures.ts';

const at = (seconds: number) => secondsAfter(DUE, seconds);
const KITCHEN = 'kitchen';

describe('nextStep', () => {
  it('trips the sensor exactly at the prayer time', () => {
    expect(nextStep(aPlay(), at(-40))).toEqual({ kind: 'trip-sensor', at: DUE });
  });

  it('clears the sensor half a minute after tripping it', () => {
    const play = aPlay({ trippedAt: [at(0)] });

    expect(nextStep(play, at(1))).toEqual({ kind: 'clear-sensor', at: at(30) });
  });

  it('keeps trying to clear the sensor, but not forever', () => {
    const play = aPlay({ trippedAt: [at(0)] });

    expect(nextStep(play, at(20 * 60))).toMatchObject({ kind: 'clear-sensor' });
    expect(nextStep(play, at(60 * 60))).toMatchObject({ kind: 'close' });
  });

  it('tries once more after a minute if no speaker opened the skill', () => {
    const play = aPlay({ trippedAt: [at(0)], clearedAt: [at(30)] });

    expect(nextStep(play, at(30))).toEqual({ kind: 'trip-sensor', at: at(60) });
  });

  it('never tries a third time', () => {
    const play = aPlay({ trippedAt: [at(0), at(60)], clearedAt: [at(30), at(90)] });

    expect(nextStep(play, at(90))).toMatchObject({ kind: 'close', outcome: 'missed' });
  });

  it('does not retry once any speaker has opened the skill', () => {
    const play = aPlay({
      trippedAt: [at(0)],
      clearedAt: [at(30)],
      openedAt: { [KITCHEN]: at(2) },
    });

    expect(nextStep(play, at(30))).toMatchObject({ kind: 'close', at: at(180) });
  });

  it('counts as played only if a speaker really started', () => {
    const opened = {
      trippedAt: [at(0)],
      clearedAt: [at(30)],
      openedAt: { [KITCHEN]: at(2) },
    };
    const started = { ...opened, startedAt: { [KITCHEN]: at(3) } };

    expect(nextStep(aPlay(opened), at(180))).toMatchObject({ outcome: 'missed' });
    expect(nextStep(aPlay(started), at(180))).toMatchObject({ outcome: 'played' });
  });

  it('gives up instead of playing late', () => {
    expect(nextStep(aPlay(), at(179))).toMatchObject({ kind: 'trip-sensor' });
    expect(nextStep(aPlay(), at(180))).toMatchObject({
      kind: 'close',
      outcome: 'missed',
    });
  });

  it('has nothing left to do for a closed play', () => {
    expect(nextStep(aPlay({ outcome: 'played' }), at(200))).toBeUndefined();
  });
});

describe('playToStart', () => {
  const tripped = aPlay({ trippedAt: [at(0)] });

  it('finds the play whose sensor has just tripped', () => {
    expect(playToStart([aPlay({}, 'fajr'), tripped], KITCHEN, at(2))).toBe(tripped);
  });

  it('finds nothing before the sensor trips or after the time to give up', () => {
    expect(playToStart([aPlay()], KITCHEN, at(2))).toBeUndefined();
    expect(playToStart([tripped], KITCHEN, at(180))).toBeUndefined();
  });

  it('does not repeat an azan on a speaker that has started it', () => {
    const play = { ...tripped, startedAt: { [KITCHEN]: at(3) } };

    expect(playToStart([play], KITCHEN, at(100))).toBeUndefined();
    expect(playToStart([play], 'bedroom', at(100))).toBe(play);
  });
});

describe('startDelays', () => {
  it('measures each speaker from the prayer time', () => {
    const play = aPlay({ startedAt: { [KITCHEN]: at(3), bedroom: at(5) } });

    expect(startDelays(play)).toEqual({ [KITCHEN]: 3000, bedroom: 5000 });
  });
});
