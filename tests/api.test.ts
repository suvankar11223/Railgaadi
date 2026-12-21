import { expect, it, vi } from 'vitest';
import { GET as search } from '@/app/api/search/route';
import { GET as train } from '@/app/api/train/[id]/route';
import { GET as weather } from '@/app/api/weather/route';
import { isRateLimited } from '@/lib/api';
import { corsHeaders } from '@/lib/cors';

it('rejects bad input before calling any outside service', async () => {
  const fetchSpy = vi.fn();
  vi.stubGlobal('fetch', fetchSpy);
  for (const id of ['abc', '123', '1234567', '../12951']) {
    const res = await train(new Request('http://test/api/train/x'), { params: Promise.resolve({ id }) });
    expect(res.status).toBe(400);
  }
  expect((await weather(new Request('http://test/api/weather?lat=51.5&lng=0.1'))).status).toBe(400);
  expect(search(new Request(`http://test/api/search?query=${'a'.repeat(100)}`)).status).toBe(400);
  expect(fetchSpy).not.toHaveBeenCalled();
});

it('limits repeated requests per visitor', () => {
  const from = (ip: string) => new Request('http://test', { headers: { 'x-forwarded-for': ip } });
  for (let i = 0; i < 3; i++) expect(isRateLimited(from('1.1.1.1'), 3)).toBe(false);
  expect(isRateLimited(from('1.1.1.1'), 3)).toBe(true);
  expect(isRateLimited(from('2.2.2.2'), 3)).toBe(false);
});

it('allows only listed websites', () => {
  vi.stubEnv('ALLOWED_ORIGINS', 'https://good.example');
  expect(corsHeaders('https://good.example')['Access-Control-Allow-Origin']).toBe('https://good.example');
  expect(corsHeaders('https://bad.example')['Access-Control-Allow-Origin']).toBeUndefined();
});
