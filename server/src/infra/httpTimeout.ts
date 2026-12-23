/**
 * Default timeout for outbound third-party HTTP requests (ms).
 * Keeps worker threads and API handlers bounded during upstream outages.
 */
export const DEFAULT_EXTERNAL_HTTP_TIMEOUT_MS = 8_000;

/**
 * Attach an AbortSignal timeout to a RequestInit object, composing cleanly
 * with any caller-supplied AbortSignal when supported by the Node.js runtime.
 */
export function withFetchTimeout(
  init: RequestInit = {},
  timeoutMs: number = DEFAULT_EXTERNAL_HTTP_TIMEOUT_MS
): RequestInit {
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  let signal: AbortSignal = timeoutSignal;

  if (init.signal) {
    if (typeof AbortSignal.any === 'function') {
      signal = AbortSignal.any([init.signal, timeoutSignal]);
    } else {
      signal = init.signal;
    }
  }

  return {
    ...init,
    signal,
  };
}
