import { describe, expect, it } from 'vitest';
import { addMinutes, freshnessOf, toJourney } from '@/lib/railradar';
import { liveTrain } from './fixtures';

describe('toJourney', () => {
  it('shows scheduled stops only, never stations the train passes', () => {
    const j = toJourney(liveTrain());
    expect(j.stations.map((s) => s.code)).toEqual(['MMCT', 'BVI', 'ST', 'RTM', 'NDLS']);
    expect(j.nextStation?.code).toBe('ST');
  });

  it("uses RailRadar's expected arrival for the next stop", () => {
    expect(toJourney(liveTrain()).ETA).toBe('Surat at 20:00');
  });

  it('adds the delay itself when there is no expected arrival, past midnight', () => {
    const train = liveTrain({ delayMinutes: 40 });
    train.route = [train.route[0], { ...train.route[5], actualArrival: undefined, delayArrival: undefined }, train.route[6]];
    train.route[1].scheduledArrival = '2026-12-21T23:50:00+05:30';
    expect(toJourney(train).ETA).toBe('Ratlam Jn at 00:30');
  });

  it('does not turn a missing delay into "on time"', () => {
    const train = liveTrain();
    delete train.route[1].delayArrival;
    expect(toJourney(train).stations[1].delayMinutes).toBeNull();
  });

  it('reports the latest position, speed and distance', () => {
    expect(toJourney(liveTrain())).toMatchObject({
      status: 'delayed', lastSeenAt: 'Maroli', speedKmh: 104, distanceCoveredKm: 242, totalDistanceKm: 1387, completionPercentage: 17.4, positionSource: 'interpolated',
    });
  });

  it('places the train between stops, not at the last one', () => {
    const { lat } = toJourney(liveTrain()).currentLocation;
    expect(lat).toBeGreaterThan(20.4);
    expect(lat).toBeLessThan(21.4);
  });

  it('ends cleanly', () => {
    expect(toJourney(liveTrain({ status: 'completed' }))).toMatchObject({ completionPercentage: 100, remainingDistanceKm: 0, speedKmh: null, ETA: 'Not available' });
  });

  it('starts at zero before departure', () => {
    expect(toJourney(liveTrain({ status: 'not-started', currentLocation: undefined }))).toMatchObject({ status: 'not_started', distanceCoveredKm: 0, speedKmh: null });
  });

  it('flags cancellations and diversions', () => {
    expect(toJourney(liveTrain()).hasExceptions).toBe(false);
    expect(toJourney(liveTrain({ exceptions: [{ type: 'diversion' }] })).hasExceptions).toBe(true);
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
