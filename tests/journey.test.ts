import { beforeEach, describe, expect, it, vi } from 'vitest';
import { liveTrain } from './fixtures';

const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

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
    const { getJourney, spy } = await setup(async () => reply({ error: { code: 'TOO_MANY_REQUESTS' } }, 429));
    expect((await getJourney('12951')).journey?.fallbackReason).toBe('quota');
    expect((await getJourney('12301')).journey?.fallbackReason).toBe('quota');
    expect(spy).toHaveBeenCalledTimes(1);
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
