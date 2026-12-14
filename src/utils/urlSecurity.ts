/**
 * Centralized Frontend URL & Export Security Guards
 * Prevents javascript:/data: XSS URI injection, untrusted checkout open redirects,
 * and spreadsheet formula/DDE injection on CSV exports.
 */

const ALLOWED_PEACH_REDIRECT_HOST_SUFFIXES = [
  '.peachpayments.com',
  '.oppwa.com',
  'localhost',
  '127.0.0.1',
];

/**
 * Validate an external user/webhook-supplied URL against strict http:/https: protocol allowlist.
 * Returns null if invalid or unsafe (e.g. `javascript:`, `data:`, `vbscript:`).
 */
export function toSafeExternalUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed, window.location.origin);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Verify that a payment checkout redirect URL uses HTTPS (or localhost in dev)
 * and targets an allowlisted Peach Payments gateway host.
 */
export function isAllowedCheckoutRedirectUrl(rawUrl: string | null | undefined): boolean {
  const safe = toSafeExternalUrl(rawUrl);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.toLowerCase();
    const isLocal = host === 'localhost' || host === '127.0.0.1';
    if (!isLocal && parsed.protocol !== 'https:') {
      return false;
    }
    return ALLOWED_PEACH_REDIRECT_HOST_SUFFIXES.some(
      (suffix) => host === suffix || host.endsWith(suffix)
    );
  } catch {
    return false;
  }
}

/**
 * Neutralize CSV / Excel formula injection (DDE / `=`, `+`, `-`, `@`, `\t`, `\r`) and quote safely.
 */
export function escapeCsvCell(rawValue: unknown): string {
  let str = rawValue === null || rawValue === undefined ? '' : String(rawValue);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}
