/** Opens the share sheet, or copies the link. Resolves true when the link was copied. */
export async function shareLink(url: string, title: string): Promise<boolean> {
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, url });
      return false;
    } catch (err) {
      if ((err as Error).name === 'AbortError') return false; // the person closed the share sheet
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return true;
  } catch {
    return false;
  }
}
