import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { assertStrongProductionSecret } from '../config/env.js';
import { AuthUserClaims, EXTERNAL_CLIENT_ROLE } from '../types/auth.js';

const JWT_SECRET_PLACEHOLDER = 'super_secret_jwt_key_change_in_production_32chars_min';
assertStrongProductionSecret('JWT_SECRET', process.env.JWT_SECRET, [JWT_SECRET_PLACEHOLDER]);

export const JWT_SECRET = process.env.JWT_SECRET || JWT_SECRET_PLACEHOLDER;

function decodeBearerClaims(req: Request, res: Response): AuthUserClaims | null {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'Unauthorized: Missing or malformed Authorization header. Expected Bearer token.',
    });
    return null;
  }

  const token = authHeader.substring(7).trim();

  try {
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] }) as AuthUserClaims;

    if (!decoded || !decoded.userId || !decoded.tenantId) {
      res.status(401).json({
        error: 'Unauthorized: Invalid token payload. Missing tenantId or userId.',
      });
      return null;
    }

    const role = decoded.role || 'developer';
    const isExternalClient =
      role === EXTERNAL_CLIENT_ROLE || decoded.scope === 'EXTERNAL_CLIENT_PORTAL';

    return {
      userId: decoded.userId,
      tenantId: decoded.tenantId,
      email: decoded.email,
      role,
      isTenantAdmin: isExternalClient ? false : Boolean(decoded.isTenantAdmin),
      profileId: decoded.profileId || null,
      roleId: decoded.roleId || null,
      accountId: decoded.accountId || null,
      contactId: decoded.contactId || null,
      scope: isExternalClient ? 'EXTERNAL_CLIENT_PORTAL' : 'INTERNAL',
    };
  } catch (err: any) {
    if (err.name === 'TokenExpiredError') {
      res.status(401).json({
        error: 'Unauthorized: Authentication token has expired. Please re-authenticate.',
      });
      return null;
    }

    res.status(401).json({
      error: 'Unauthorized: Invalid or tampered authentication token.',
    });
    return null;
  }
}

/**
 * Middleware: Extract and verify internal multi-tenant JWT token.
 * Strictly denies EXTERNAL_CLIENT portal tokens from accessing internal CRM, PPM, or Settings routes.
 */
export function authenticateTenant(req: Request, res: Response, next: NextFunction): void {
  const claims = decodeBearerClaims(req, res);
  if (!claims) return;

  if (claims.role === EXTERNAL_CLIENT_ROLE || claims.scope === 'EXTERNAL_CLIENT_PORTAL') {
    res.status(403).json({
      error: 'Forbidden: External client portal tokens cannot access internal workspace routes.',
    });
    return;
  }

  req.user = claims;
  req.tenantContext = claims;
  req.tenantId = claims.tenantId;

  next();
}

/**
 * Middleware: Extract and verify Portal JWT (EXTERNAL_CLIENT) or internal tenant JWT
 * for scoped Client Portal routes.
 */
export function authenticatePortalSession(req: Request, res: Response, next: NextFunction): void {
  const claims = decodeBearerClaims(req, res);
  if (!claims) return;

  if (claims.role === EXTERNAL_CLIENT_ROLE || claims.scope === 'EXTERNAL_CLIENT_PORTAL') {
    if (!claims.accountId || !claims.contactId) {
      res.status(403).json({
        error: 'Forbidden: External client portal token is missing required accountId or contactId scope.',
      });
      return;
    }
  }

  req.user = claims;
  req.tenantContext = claims;
  req.tenantId = claims.tenantId;

  next();
}

/**
 * Middleware: Guard administrative endpoints to require isTenantAdmin: true
 */
export function requireTenantAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Unauthorized: Authentication required.' });
    return;
  }

  if (!req.user.isTenantAdmin) {
    res.status(403).json({
      error: 'Forbidden: Tenant Administrator privileges required to access this resource.',
    });
    return;
  }

  next();
}

/**
 * Middleware: Guard endpoints by allowed user roles
 */
export function requireRoles(roles: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized: Authentication required.' });
      return;
    }

    if (req.user.isTenantAdmin || roles.includes(req.user.role)) {
      next();
      return;
    }

    res.status(403).json({
      error: `Forbidden: Requires one of the following roles: ${roles.join(', ')}`,
    });
  };
}
