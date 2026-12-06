/**
 * Executes fetch() with a strict AbortController timeout to prevent hanging sockets
 * from exhausting serverless function execution limits.
 */
export async function fetchWithTimeout(
  url: string,
  init: RequestInit & { next?: { revalidate?: number | false; tags?: string[] } } = {},
  timeoutMs: number = 5000
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeoutId);
  }
}
