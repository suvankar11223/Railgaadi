import { expect, it } from 'vitest';
import index from '@/public/train-index.json';
import { TrainSearch } from '@/lib/train-search';

const trains = new TrainSearch(index);
const numbers = (q: string) => trains.search(q).map((t) => t.n);

it('finds a train by number, part of a number, or several words in any order', () => {
  expect(numbers('12951')[0]).toBe('12951');
  expect(numbers('1295')).toContain('12951');
  expect(numbers('mumbai rajdhani')).toContain('12951');
  expect(numbers('rajdhani mumbai')).toContain('12951');
});

it('searches station names and codes', () => {
  expect(trains.search('ndls bct').every((t) => [t.fc, t.tc].sort().join() === 'BCT,NDLS')).toBe(true);
});

it('needs every word to match', () => {
  expect(numbers('rajdhani zzzz')).toEqual([]);
});

it('shows well-known trains for an empty search', () => {
  expect(numbers('  ')).toContain('12951');
});
