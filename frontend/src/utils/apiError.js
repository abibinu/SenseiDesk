/**
 * Extracts a human-readable error message from an Axios error,
 * including responses requested with `responseType: 'blob'`.
 */
export async function extractApiError(err, fallback = 'Request failed.') {
  const data = err?.response?.data;

  if (data instanceof Blob) {
    try {
      const text = await data.text();
      if (text) {
        const parsed = JSON.parse(text);
        if (parsed?.detail || parsed?.title) {
          return parsed.detail || parsed.title;
        }
      }
    } catch {
      // Ignore non-JSON blob payloads and use fallback.
    }
    return fallback;
  }

  return data?.detail || data?.title || fallback;
}
