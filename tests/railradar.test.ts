import { describe, expect, it } from 'vitest';
import { addMinutes, freshnessOf, toJourney } from '@/lib/railradar';
import { liveTrain } from './fixtures';

describe('toJourney', () => {
  it('adds the current delay to the next arrival, past midnight', () => {
    expect(toJourney(liveTrain()).ETA).toBe('Ratlam at 00:15');
  });

  it('reports progress from the last stop reached', () => {
    const j = toJourney(liveTrain());
    expect(j).toMatchObject({ status: 'delayed', distanceCoveredKm: 263, remainingDistanceKm: 1121, completionPercentage: 19 });
    expect(j.previousStation?.code).toBe('ST');
  });

  it('only claims GPS when the source says the position is real', () => {
    expect(toJourney(liveTrain()).positionSource).toBe('station');
    expect(toJourney(liveTrain({ currentLocation: { lat: 22, lng: 74, isActualPosition: true } })).positionSource).toBe('gps');
  });

  it('shows a finished journey as complete with no next arrival', () => {
    expect(toJourney(liveTrain({ status: 'completed' }))).toMatchObject({ completionPercentage: 100, remainingDistanceKm: 0, ETA: 'Not available' });
  });

  it('does not assume an unrecognised status means running', () => {
    expect(toJourney(liveTrain({ status: 'something-new' })).status).toBe('unknown');
  });
});

it('addMinutes wraps both ways and leaves unknown times alone', () => {
  expect(addMinutes('23:50', 25)).toBe('00:15');
  expect(addMinutes('00:05', -10)).toBe('23:55');
  expect(addMinutes('--:--', 5)).toBe('--:--');
});

it('freshness follows the age of the source data', () => {
  const now = Date.now();
  const ago = (min: number) => freshnessOf(new Date(now - min * 60_000).toISOString(), now);
  expect([ago(1), ago(5), ago(20), ago(60)]).toEqual(['live', 'recent', 'estimated', 'stale']);
  expect(freshnessOf(undefined)).toBe('estimated');
});
