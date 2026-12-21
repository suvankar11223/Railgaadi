let coords: Promise<Record<string, [number, number]>> | null = null;

/** Station position by code, or null when it is not in the list. */
export async function getStationCoordsClient(code: string): Promise<{ lat: number; lng: number } | null> {
  coords ??= fetch('/stations-coords.json')
    .then((res) => {
      if (!res.ok) throw new Error(`Station list failed to load (${res.status})`);
      return res.json();
    })
    .catch((err) => {
      coords = null; // allow a retry
      throw err;
    });
  const pair = (await coords)?.[code.toUpperCase()];
  return pair ? { lat: pair[0], lng: pair[1] } : null;
}
