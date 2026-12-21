import { fail, ok } from '@/lib/api';
import { toSearchResult } from '@/lib/train-search';
import { trains } from '@/lib/trains-db';

export function GET(request: Request) {
  const query = new URL(request.url).searchParams.get('query') ?? '';
  if (query.length > 80) return fail(request, 400, 'Search text is too long');
  return ok(request, trains.search(query).map(toSearchResult));
}
