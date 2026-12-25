import { describe, expect, it } from 'vitest';
import { LONDON } from '@openazan/core/testing';
import { HORIZON, traceSun } from '../src/listener/sky/sky-path.ts';

describe('traceSun', () => {
  const { points, at } = traceSun(LONDON, new Date('2026-12-25T18:00:00Z'));

  it('spans the local day, from midnight to midnight', () => {
    expect(points[0]).toMatchObject({ x: 0 });
    expect(points.at(-1)).toMatchObject({ x: 100 });
    expect(at(new Date('2026-12-25T06:00:00Z')).x).toBe(25);
  });

  it('puts noon above the horizon, sunset on it and night below it', () => {
    expect(at(new Date('2026-12-25T12:00:00Z')).y).toBeLessThan(10);
    expect(Math.abs(at(new Date('2026-12-25T15:56:00Z')).y - HORIZON)).toBeLessThan(5);
    expect(at(new Date('2026-12-25T23:00:00Z')).y).toBeGreaterThan(90);
  });

  it('stays inside the picture, even where the sun never rises', () => {
    const tromso = {
      ...LONDON,
      latitude: 69.65,
      longitude: 18.96,
      timeZone: 'Europe/Oslo',
    };
    const heights = traceSun(tromso, new Date('2026-12-25T12:00:00Z')).points.map(
      ({ y }) => y,
    );

    expect(Math.min(...heights)).toBeGreaterThan(HORIZON);
    expect(Math.max(...heights)).toBeLessThan(100);
  });

  it.each([
    ['spring forward', '2026-03-29T12:00:00Z', '2026-03-29T00:00:00Z'],
    ['fall back', '2026-10-25T12:00:00Z', '2026-10-24T23:00:00Z'],
  ])('starts at the right midnight when the clocks %s', (_, noon, midnight) => {
    const path = traceSun(LONDON, new Date(noon));

    expect(Math.abs(path.at(new Date(midnight)).x)).toBeLessThan(0.1);
  });
});
