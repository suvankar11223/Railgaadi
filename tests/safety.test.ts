import { expect, it } from 'vitest';
import { cleanPhone, smsLink, sosMessage } from '@/lib/emergency';
import { predictDelay } from '@/lib/prediction';
import { toJourney } from '@/lib/railradar';
import { liveTrain } from './fixtures';

const journey = toJourney(liveTrain());

it('SOS text has the train, last station and location', () => {
  const text = sosMessage(journey, { lat: 23.5, lng: 75.25 });
  expect(text).toContain('12951');
  expect(text).toContain('Surat');
  expect(text).toContain('23.50000,75.25000');
});

it('SOS text leaves out the station when there is no live data', () => {
  expect(sosMessage({ ...journey, isFallback: true })).not.toContain('Last station');
});

it('phone numbers are checked before they go into a link', () => {
  expect(cleanPhone('+91 98765-43210')).toBe('+919876543210');
  expect(cleanPhone('98765?body=x')).toBeNull();
  expect(smsLink('+91987', 'a & b')).toBe('sms:+91987?body=a%20%26%20b');
});

it('delay estimate uses Indian time and needs live data', () => {
  const at = (iso: string) => predictDelay(journey, null, new Date(iso))!;
  expect(at('2026-06-01T03:00:00Z').factors).toContain('Peak hours: +2 min'); // 08:30 in India
  expect(at('2026-06-01T08:00:00Z').factors).not.toContain('Peak hours: +2 min'); // 13:30 in India
  expect(predictDelay({ ...journey, isFallback: true }, null)).toBeNull();
});
