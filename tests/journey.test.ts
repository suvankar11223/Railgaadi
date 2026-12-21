import { beforeEach, describe, expect, it, vi } from 'vitest';
import { liveTrain } from './fixtures';

const reply = (body: unknown, status = 200, remaining = 400) =>
  new Response(JSON.stringify(body), { status, headers: { 'x-ratelimit-remaining-month': String(remaining) } });

async function setup(fetchMock: (...args: unknown[]) => Promise<Response>, key = 'test') {
  vi.resetModules();
  vi.stubEnv('RAILRADAR_API_KEY', key);
  const spy = vi.fn(fetchMock);
  vi.stubGlobal('fetch', spy);
  return { spy, ...(await import('@/lib/journey')) };
}

beforeEach(() => {
  vi.useRealTimers();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('getJourney', () => {
  it('returns live data and shares it between simultaneous and later visitors', async () => {
    const { getJourney, spy } = await setup(async () => reply({ success: true, data: liveTrain() }));
    const results = await Promise.all([getJourney('12951'), getJourney('12951'), getJourney('12951')]);
    await getJourney('12951');
    expect(results[0].journey?.isFallback).toBe(false);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('goes back to live data a minute after an outage', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    let down = true;
    const { getJourney } = await setup(async () => {
      if (down) throw new TypeError('network');
      return reply({ success: true, data: liveTrain() });
    });
    expect((await getJourney('12951')).journey).toMatchObject({ isFallback: true, status: 'unknown', fallbackReason: 'unavailable' });
    down = false;
    vi.setSystemTime(Date.now() + 61_000);
    expect((await getJourney('12951')).journey?.isFallback).toBe(false);
  });

  it('stops calling the API for every train once the quota is used up', async () => {
    const { getJourney, spy } = await setup(async () => reply({ error: { code: 'TOO_MANY_REQUESTS' } }, 429, 0));
    expect((await getJourney('12951')).journey?.fallbackReason).toBe('quota');
    expect((await getJourney('12301')).journey?.fallbackReason).toBe('quota');
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('pauses for only a minute when it hits the per-minute limit', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    let busy = true;
    const { getJourney } = await setup(async () => (busy ? reply({}, 429, 300) : reply({ success: true, data: liveTrain() })));
    expect((await getJourney('12951')).journey?.fallbackReason).toBe('quota');
    busy = false;
    vi.setSystemTime(Date.now() + 61_000);
    expect((await getJourney('12951')).journey?.isFallback).toBe(false);
  });

  it('asks for halts only and keeps results longer when requests run low', async () => {
    const { getJourney, liveSeconds, spy } = await setup(async () => reply({ success: true, data: liveTrain() }));
    const { journey } = await getJourney('12951');
    expect(String(spy.mock.calls[0][0])).toContain('haltsOnly=true');
    expect(liveSeconds(journey!, 400)).toBe(300);
    expect(liveSeconds(journey!, 50)).toBe(900);
    expect(liveSeconds({ ...journey!, status: 'completed' }, 400)).toBe(1800);
  });

  it('updates the age of a shared result while it waits', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { getJourney } = await setup(async () => reply({ success: true, data: liveTrain() }));
    expect((await getJourney('12951')).journey?.dataFreshness).toBe('live');
    vi.setSystemTime(Date.now() + 4 * 60_000);
    expect(await getJourney('12951')).toMatchObject({ cached: true, journey: { dataFreshness: 'recent' } });
  });

  it('refuses new lookups for one visitor without affecting the next', async () => {
    const { getJourney, spy } = await setup(async () => reply({ success: true, data: liveTrain() }));
    expect((await getJourney('12951', () => false)).journey?.isFallback).toBe(true);
    expect(spy).not.toHaveBeenCalled();
    expect((await getJourney('12951', () => true)).journey?.isFallback).toBe(false);
  });

  it('never calls the API without a key', async () => {
    const { getJourney, spy } = await setup(async () => reply({}), '');
    expect((await getJourney('12951')).journey?.isFallback).toBe(true);
    expect(spy).not.toHaveBeenCalled();
  });

  it('separates an unknown train from one that could not be checked', async () => {
    const missing = await setup(async () => reply({}, 404));
    expect((await missing.getJourney('99999')).journey).toBeNull();
    const down = await setup(async () => reply({}, 500));
    await expect(down.getJourney('99999')).rejects.toBeInstanceOf(down.LiveUnavailableError);
  });
});
