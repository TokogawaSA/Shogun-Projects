import cors, { type CorsOptionsDelegate, type CorsRequest } from 'cors';

const DEFAULT_DEV_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:5173',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:5173',
];

function normalizeOrigin(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    return new URL(trimmed).origin;
  } catch {
    return trimmed.replace(/\/+$/, '');
  }
}

function getHeaderValue(header: string | string[] | undefined): string {
  if (!header) return '';
  const raw = Array.isArray(header) ? header[0] : header;
  return (raw || '').split(',')[0].trim().toLowerCase();
}

/**
 * Collect allowed cross-origin entries from APP_URL, PUBLIC_APP_URL, CORS_ORIGIN, and CLIENT_ORIGIN.
 */
export function getAllowedOrigins(rawEnv: NodeJS.ProcessEnv = process.env): Set<string> {
  const candidates = [
    ...(rawEnv.APP_URL ? rawEnv.APP_URL.split(',') : []),
    ...(rawEnv.PUBLIC_APP_URL ? rawEnv.PUBLIC_APP_URL.split(',') : []),
    ...(rawEnv.CORS_ORIGIN ? rawEnv.CORS_ORIGIN.split(',') : []),
    ...(rawEnv.CLIENT_ORIGIN ? rawEnv.CLIENT_ORIGIN.split(',') : []),
  ];

  const isProd = rawEnv.NODE_ENV === 'production';
  const normalized = candidates.map(normalizeOrigin).filter(Boolean);

  return new Set(isProd ? normalized : [...normalized, ...DEFAULT_DEV_ORIGINS]);
}

/**
 * Determine whether an incoming request Origin header matches the server's own Host
 * (supporting reverse proxy headers `x-forwarded-host` and `x-forwarded-proto`).
 * SECURITY: Ensure ingress/reverse proxy (HOSTAFRICA HCode / Nginx) strictly overwrites
 * `X-Forwarded-Host` and `X-Forwarded-Proto` rather than forwarding untrusted client headers.
 */
export function isSameOriginRequest(origin: string, req: CorsRequest): boolean {
  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(origin);
  } catch {
    return false;
  }

  const requestHost =
    getHeaderValue(req.headers['x-forwarded-host']) || getHeaderValue(req.headers.host);
  if (!requestHost) {
    return false;
  }

  if (parsedOrigin.host.toLowerCase() !== requestHost) {
    return false;
  }

  const forwardedProto = getHeaderValue(req.headers['x-forwarded-proto']);
  if (forwardedProto && parsedOrigin.protocol !== `${forwardedProto}:`) {
    return false;
  }

  return true;
}

/**
 * Shared CORS options delegate for Express and Socket.io.
 * Allows same-origin requests seamlessly alongside configured custom domains (`APP_URL`).
 */
export function createCorsOptionsDelegate(
  rawEnv: NodeJS.ProcessEnv = process.env
): CorsOptionsDelegate<CorsRequest> {
  const allowedOrigins = getAllowedOrigins(rawEnv);
  const isProd = rawEnv.NODE_ENV === 'production';

  return (req, callback) => {
    const originHeader = req.headers.origin;
    const origin = typeof originHeader === 'string' ? originHeader : undefined;

    if (
      !origin ||
      isSameOriginRequest(origin, req) ||
      allowedOrigins.has(normalizeOrigin(origin)) ||
      (!isProd &&
        (origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')))
    ) {
      callback(null, {
        origin: true,
        credentials: true,
        maxAge: 86400,
      });
      return;
    }

    callback(new Error('Not allowed by CORS'));
  };
}

/**
 * Express CORS middleware configured for unified single-service HCode hosting.
 */
export function createCorsMiddleware(rawEnv: NodeJS.ProcessEnv = process.env) {
  return cors(createCorsOptionsDelegate(rawEnv));
}

export default createCorsMiddleware;
