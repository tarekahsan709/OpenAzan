import { describe, expect, it } from 'vitest';
import type { PastAzan, Speaker } from '@openazan/core';
import { aPlay, DUE, LONDON, secondsAfter } from '@openazan/core/testing';
import { toWeek } from '../src/listener/home/week.ts';

const DAY = 24 * 60 * 60;
const speaker = {} as Speaker;

function azan(daysAgo: number, ...states: ('played' | 'missed')[]): PastAzan {
  return {
    play: aPlay({
      dueAt: secondsAfter(DUE, -daysAgo * DAY),
      outcome: states.includes('played') ? 'played' : 'missed',
    }),
    speakers: states.map((state) => ({ speaker, state })),
  };
}

describe('toWeek', () => {
  it('sorts the last seven days, and says how each azan went', () => {
    const history = [
      azan(0, 'played'),
      azan(1, 'played', 'missed'),
      azan(2, 'missed'),
      azan(8, 'played'),
    ];

    const week = toWeek(history, LONDON, secondsAfter(DUE, 3600));

    expect(week).toHaveLength(7);
    expect(week.map(({ states }) => states.dhuhr)).toEqual([
      'nothing',
      'nothing',
      'nothing',
      'nothing',
      'missed',
      'partly',
      'played',
    ]);
    expect(week[6]!.states.fajr).toBe('nothing');
  });

  it("goes by the listener's own midnight", () => {
    const inSydney = { ...LONDON, timeZone: 'Australia/Sydney' };
    const lateIsha = { ...azan(0, 'played') };

    // 13:30 in London is already the next day in Sydney.
    const week = toWeek([lateIsha], inSydney, new Date('2026-12-25T13:30:00Z'));

    expect(week.map(({ states }) => states.dhuhr).slice(-2)).toEqual([
      'played',
      'nothing',
    ]);
  });

  it('has seven different days when the clocks change', () => {
    // Shortly after midnight, the day after London's clocks went forward.
    const week = toWeek([], LONDON, new Date('2026-03-29T23:30:00Z'));

    expect(week.map(({ date }) => date)).toEqual([
      '2026-03-24',
      '2026-03-25',
      '2026-03-26',
      '2026-03-27',
      '2026-03-28',
      '2026-03-29',
      '2026-03-30',
    ]);
  });
});
