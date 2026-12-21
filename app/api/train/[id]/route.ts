import { fail, isRateLimited, ok } from '@/lib/api';
import { getJourney, isTrainNumber, LiveUnavailableError } from '@/lib/journey';

/** New live lookups per visitor every 10 minutes. Shared results do not count. */
const NEW_LOOKUPS = 10;

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isTrainNumber(id)) return fail(request, 400, 'Train numbers have 4 or 5 digits');
  if (isRateLimited(request)) return fail(request, 429, 'Too many requests. Try again in a minute.');

  try {
    const { journey, cached } = await getJourney(id, () => !isRateLimited(request, NEW_LOOKUPS, 10 * 60_000, 'live'));
    return journey ? ok(request, journey, cached) : fail(request, 404, 'Train not found');
  } catch (err) {
    if (err instanceof LiveUnavailableError) return fail(request, 503, 'Live data is unavailable, and this train is not in the offline list');
    console.error('[api/train]', err);
    return fail(request, 500, 'Could not load this train');
  }
}
