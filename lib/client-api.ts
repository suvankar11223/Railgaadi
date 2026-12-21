import type { ApiResponse } from '@/types/api';

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

/** GET one of the app's own API routes. Throws ApiError for an error response and TypeError when offline. */
export async function apiGet<T>(url: string, timeoutMs = 12_000): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  const json = (await res.json().catch(() => null)) as ApiResponse<T> | null;
  if (!res.ok || !json?.success || json.data === undefined) throw new ApiError(json?.error ?? `Request failed (${res.status})`, res.status);
  return json.data;
}
