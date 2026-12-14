import crypto from 'node:crypto';
import { Router, Request, Response } from 'express';
import jwt, { SignOptions } from 'jsonwebtoken';
import { z } from 'zod';
import { prisma } from '../config/db.js';
import { parseEnv } from '../config/env.js';
import { getRedisClient } from '../config/redis.js';
import { authenticatePortalSession, JWT_SECRET } from '../middleware/auth.js';
import { AuthUserClaims, EXTERNAL_CLIENT_ROLE } from '../types/auth.js';
import { BoundedTtlMap } from '../infra/boundedTtlMap.js';
import { withTenantTx } from '../utils/tenantTx.js';
import { withPopiaRlsTx } from '../utils/popiaTenantRls.js';
import { insertChainedPopiaAuditLog } from '../services/auditIntegrityService.js';

export const portalAuthRouter = Router();

const CHALLENGE_TTL_SECONDS = 15 * 60; // 15 minutes
const MAX_OTP_ATTEMPTS = 5;
const PORTAL_JWT_EXPIRES_IN = process.env.PORTAL_JWT_EXPIRES_IN || '24h';

interface PortalAuthChallenge {
  contactId: string;
  accountId: string;
  tenantId: string;
  email: string;
  otpHash: string;
  tokenHash: string;
  expiresAtMs: number;
  attempts: number;
}

// Bounded in-memory fallback store ONLY used when Redis daemon is offline
const localChallengeByEmail = new BoundedTtlMap<string, PortalAuthChallenge>({
  maxSize: 2000,
  defaultTtlMs: CHALLENGE_TTL_SECONDS * 1000,
});
const localChallengeByTokenHash = new BoundedTtlMap<string, string>({
  maxSize: 2000,
  defaultTtlMs: CHALLENGE_TTL_SECONDS * 1000,
});
let portalRedisCircuitOpenUntil = 0;

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function timingSafeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function withShortTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('PORTAL_REDIS_TIMEOUT')), ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      }
    );
  });
}

function getActiveRedis() {
  if (Date.now() < portalRedisCircuitOpenUntil) return null;
  try {
    return getRedisClient();
  } catch {
    return null;
  }
}

async function saveChallenge(emailKey: string, challenge: PortalAuthChallenge): Promise<void> {
  const redis = getActiveRedis();
  if (redis) {
    try {
      const serialized = JSON.stringify(challenge);
      await withShortTimeout(
        Promise.all([
          redis.set(`portal:auth:email:${emailKey}`, serialized, 'EX', CHALLENGE_TTL_SECONDS),
          redis.set(`portal:auth:token:${challenge.tokenHash}`, emailKey, 'EX', CHALLENGE_TTL_SECONDS),
        ]),
        350
      );
      return;
    } catch {
      portalRedisCircuitOpenUntil = Date.now() + 30_000;
    }
  }

  localChallengeByEmail.set(emailKey, challenge);
  localChallengeByTokenHash.set(challenge.tokenHash, emailKey);
}

async function loadChallengeByEmail(emailKey: string): Promise<PortalAuthChallenge | null> {
  const redis = getActiveRedis();
  if (redis) {
    try {
      const raw = await withShortTimeout(redis.get(`portal:auth:email:${emailKey}`), 350);
      if (raw) {
        return JSON.parse(raw) as PortalAuthChallenge;
      }
    } catch {
      portalRedisCircuitOpenUntil = Date.now() + 30_000;
    }
  }

  const local = localChallengeByEmail.get(emailKey) ?? null;
  if (local && local.expiresAtMs <= Date.now()) {
    localChallengeByEmail.delete(emailKey);
    localChallengeByTokenHash.delete(local.tokenHash);
    return null;
  }
  return local;
}

async function resolveEmailKeyByTokenHash(tokenHash: string): Promise<string | null> {
  const redis = getActiveRedis();
  if (redis) {
    try {
      const key = await withShortTimeout(redis.get(`portal:auth:token:${tokenHash}`), 350);
      if (key) return key;
    } catch {
      portalRedisCircuitOpenUntil = Date.now() + 30_000;
    }
  }
  return localChallengeByTokenHash.get(tokenHash) ?? null;
}

async function deleteChallenge(emailKey: string, tokenHash: string): Promise<void> {
  localChallengeByEmail.delete(emailKey);
  localChallengeByTokenHash.delete(tokenHash);

  const redis = getActiveRedis();
  if (!redis) return;
  try {
    await withShortTimeout(
      redis.del(`portal:auth:email:${emailKey}`, `portal:auth:token:${tokenHash}`),
      350
    );
  } catch {
    portalRedisCircuitOpenUntil = Date.now() + 30_000;
  }
}

export function extractClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded.length > 0) {
    return forwarded[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

/**
 * Issue a strictly scoped EXTERNAL_CLIENT Portal JWT bound to a Contact, Account, and Tenant.
 */
export function signExternalClientToken(params: {
  contactId: string;
  accountId: string;
  tenantId: string;
  email: string;
}): string {
  const claims: AuthUserClaims = {
    userId: params.contactId,
    contactId: params.contactId,
    accountId: params.accountId,
    tenantId: params.tenantId,
    email: params.email,
    role: EXTERNAL_CLIENT_ROLE,
    isTenantAdmin: false,
    profileId: null,
    roleId: null,
    scope: 'EXTERNAL_CLIENT_PORTAL',
  };

  const options: SignOptions = {
    algorithm: 'HS256',
    expiresIn: PORTAL_JWT_EXPIRES_IN as unknown as number | undefined,
  };

  return jwt.sign(claims, JWT_SECRET, options);
}

const requestLinkSchema = z.object({
  email: z.string().email('A valid stakeholder email address is required.'),
  tenantId: z.string().min(1).optional(),
});

const verifySchema = z
  .object({
    email: z.string().email().optional(),
    otp: z
      .string()
      .trim()
      .regex(/^\d{6}$/, 'OTP must be a 6-digit numeric code.')
      .optional(),
    token: z.string().trim().min(16).optional(),
  })
  .refine((data) => Boolean(data.token) || Boolean(data.email && data.otp), {
    message: 'Provide either a magic-link token or both email and 6-digit OTP.',
  });

/**
 * POST /api/v1/portal/auth/request-link
 * Request a passwordless Magic Link + 6-digit OTP bound to an external Contact record (R0 seat cost).
 */
portalAuthRouter.post('/request-link', async (req: Request, res: Response) => {
  try {
    const parsed = requestLinkSchema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({
        error: 'Validation error',
        details: parsed.error.flatten(),
      });
      return;
    }

    const normalizedEmail = parsed.data.email.trim().toLowerCase();
    const { tenantId } = parsed.data;

    const contact = await prisma.contact.findFirst({
      where: {
        email: { equals: normalizedEmail, mode: 'insensitive' },
        ...(tenantId ? { tenantId } : {}),
      },
      include: {
        account: { select: { id: true, accountName: true, accountNumber: true } },
        tenant: { select: { id: true, name: true, domain: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });

    if (!contact) {
      // Avoid leaking contact existence in production
      res.status(200).json({
        ok: true,
        message:
          'If an active client stakeholder record matches that email, a magic sign-in link and 6-digit OTP have been dispatched.',
        expiresInSeconds: CHALLENGE_TTL_SECONDS,
      });
      return;
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    const magicToken = crypto.randomBytes(32).toString('hex');
    const otpHash = sha256Hex(otp);
    const tokenHash = sha256Hex(magicToken);
    const emailKey = `${contact.tenantId}:${normalizedEmail}`;

    const challenge: PortalAuthChallenge = {
      contactId: contact.id,
      accountId: contact.accountId,
      tenantId: contact.tenantId,
      email: contact.email,
      otpHash,
      tokenHash,
      expiresAtMs: Date.now() + CHALLENGE_TTL_SECONDS * 1000,
      attempts: 0,
    };

    await saveChallenge(emailKey, challenge);

    const cfg = parseEnv(process.env);
    const appBase = cfg.PUBLIC_APP_URL.replace(/\/+$/, '');
    const magicLink = `${appBase}/portal/verify?token=${magicToken}&email=${encodeURIComponent(
      contact.email
    )}`;

    // Record POPIA audit trail for external portal authentication initiation
    try {
      await withPopiaRlsTx(contact.tenantId, async (popiaTx) => {
        await insertChainedPopiaAuditLog(popiaTx, {
          tenantId: contact.tenantId,
          actorUserId: contact.id,
          actorAgent: 'human',
          action: 'PORTAL_AUTH_REQUEST',
          entityType: 'Contact',
          entityId: contact.id,
          fieldsAccessed: {
            email: contact.email,
            accountId: contact.accountId,
            method: 'MAGIC_LINK_AND_OTP',
          },
          ipAddress: extractClientIp(req),
        });
      });
    } catch {
      // Non-fatal in minimal test setups
    }

    const isProd = process.env.NODE_ENV === 'production';

    res.status(200).json({
      ok: true,
      message:
        'A passwordless magic link and 6-digit verification OTP have been issued for your stakeholder account.',
      expiresInSeconds: CHALLENGE_TTL_SECONDS,
      tenantName: contact.tenant.name,
      accountName: contact.account.accountName,
      ...(!isProd
        ? {
            devPreview: {
              otp,
              magicToken,
              magicLink,
            },
          }
        : {}),
    });
  } catch (err: any) {
    console.error('[Portal Auth Request-Link Error]:', err);
    res.status(500).json({
      error: err.message || 'Failed to initiate Client Portal magic-link authentication.',
    });
  }
});

/**
 * POST /api/v1/portal/auth/verify
 * Verify a magic-link token or 6-digit OTP and issue a scoped EXTERNAL_CLIENT JWT.
 */
portalAuthRouter.post('/verify', async (req: Request, res: Response) => {
  try {
    const parsed = verifySchema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({
        error: 'Validation error',
        details: parsed.error.flatten(),
      });
      return;
    }

    const { email, otp, token } = parsed.data;
    let emailKey: string | null = null;
    let challenge: PortalAuthChallenge | null = null;

    if (token) {
      const tokenHash = sha256Hex(token);
      emailKey = await resolveEmailKeyByTokenHash(tokenHash);
      if (emailKey) {
        challenge = await loadChallengeByEmail(emailKey);
      }
      if (!challenge || !emailKey || !timingSafeHexEqual(challenge.tokenHash, tokenHash)) {
        res.status(401).json({
          error: 'Invalid or expired magic sign-in link. Please request a new link.',
        });
        return;
      }
    } else if (email && otp) {
      const normalizedEmail = email.trim().toLowerCase();
      // Look up matching contact to determine tenantId key
      const contactLookup = await prisma.contact.findFirst({
        where: { email: { equals: normalizedEmail, mode: 'insensitive' } },
        select: { tenantId: true },
        orderBy: { updatedAt: 'desc' },
      });

      if (contactLookup) {
        emailKey = `${contactLookup.tenantId}:${normalizedEmail}`;
        challenge = await loadChallengeByEmail(emailKey);
      }

      if (!challenge || !emailKey) {
        res.status(401).json({
          error: 'Invalid or expired verification code. Please request a new OTP.',
        });
        return;
      }

      if (challenge.attempts >= MAX_OTP_ATTEMPTS) {
        await deleteChallenge(emailKey, challenge.tokenHash);
        res.status(429).json({
          error: 'Too many failed verification attempts. Please request a new magic link or OTP.',
        });
        return;
      }

      const providedOtpHash = sha256Hex(otp);
      if (!timingSafeHexEqual(challenge.otpHash, providedOtpHash)) {
        challenge.attempts += 1;
        await saveChallenge(emailKey, challenge);
        res.status(401).json({
          error: 'Incorrect 6-digit verification code.',
          attemptsRemaining: Math.max(0, MAX_OTP_ATTEMPTS - challenge.attempts),
        });
        return;
      }
    }

    if (!challenge || !emailKey || challenge.expiresAtMs <= Date.now()) {
      if (challenge && emailKey) {
        await deleteChallenge(emailKey, challenge.tokenHash);
      }
      res.status(401).json({
        error: 'Verification link or OTP has expired. Please request a new one.',
      });
      return;
    }

    // Single-use invalidation
    await deleteChallenge(emailKey, challenge.tokenHash);

    // Load fresh Contact, Account, and Tenant details inside tenant transaction
    const portalContext = await withTenantTx(challenge.tenantId, async (tx) => {
      const contact = await tx.contact.findFirst({
        where: {
          id: challenge!.contactId,
          tenantId: challenge!.tenantId,
          accountId: challenge!.accountId,
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          jobTitle: true,
          accountId: true,
          tenantId: true,
          account: {
            select: {
              id: true,
              accountName: true,
              accountNumber: true,
              vatRegistrationNumber: true,
              cipcRegistrationNumber: true,
            },
          },
          tenant: {
            select: {
              id: true,
              name: true,
              domain: true,
              systemConfig: {
                select: {
                  companyDetails: true,
                },
              },
            },
          },
        },
      });
      return contact;
    });

    if (!portalContext) {
      res.status(403).json({
        error: 'Stakeholder contact is no longer active in this tenant.',
      });
      return;
    }

    const portalJwt = signExternalClientToken({
      contactId: portalContext.id,
      accountId: portalContext.accountId,
      tenantId: portalContext.tenantId,
      email: portalContext.email,
    });

    try {
      await withPopiaRlsTx(portalContext.tenantId, async (popiaTx) => {
        await insertChainedPopiaAuditLog(popiaTx, {
          tenantId: portalContext.tenantId,
          actorUserId: portalContext.id,
          actorAgent: 'human',
          action: 'PORTAL_AUTH_VERIFIED',
          entityType: 'Contact',
          entityId: portalContext.id,
          fieldsAccessed: {
            email: portalContext.email,
            accountId: portalContext.accountId,
            role: EXTERNAL_CLIENT_ROLE,
          },
          ipAddress: extractClientIp(req),
        });
      });
    } catch {
      // Non-fatal in minimal test setups
    }

    const companyDetails = (portalContext.tenant.systemConfig?.companyDetails as Record<string, any>) || {};

    res.status(200).json({
      token: portalJwt,
      expiresIn: PORTAL_JWT_EXPIRES_IN,
      role: EXTERNAL_CLIENT_ROLE,
      contact: {
        id: portalContext.id,
        firstName: portalContext.firstName,
        lastName: portalContext.lastName,
        fullName: `${portalContext.firstName} ${portalContext.lastName}`.trim(),
        email: portalContext.email,
        jobTitle: portalContext.jobTitle,
        accountId: portalContext.accountId,
        tenantId: portalContext.tenantId,
      },
      account: portalContext.account,
      tenant: {
        id: portalContext.tenant.id,
        name: companyDetails.name || portalContext.tenant.name,
        domain: companyDetails.domain || portalContext.tenant.domain,
        logoUrl: companyDetails.logoUrl || companyDetails.logo || null,
        vatNumber: companyDetails.vatNumber || companyDetails.vatRegistrationNumber || null,
        cipcNumber: companyDetails.cipcNumber || companyDetails.cipcRegistrationNumber || null,
      },
    });
  } catch (err: any) {
    console.error('[Portal Auth Verify Error]:', err);
    res.status(500).json({
      error: err.message || 'Failed to verify Client Portal credentials.',
    });
  }
});

/**
 * GET /api/v1/portal/auth/session
 * Returns active portal session metadata, tenant branding, and accessible projects.
 */
portalAuthRouter.get('/session', authenticatePortalSession, async (req: Request, res: Response) => {
  try {
    const user = req.user!;
    const isExternalClient = user.role === EXTERNAL_CLIENT_ROLE;

    const sessionData = await withTenantTx(user.tenantId, async (tx) => {
      const tenant = await tx.tenant.findUnique({
        where: { id: user.tenantId },
        select: {
          id: true,
          name: true,
          domain: true,
          systemConfig: { select: { companyDetails: true } },
        },
      });

      const contact =
        isExternalClient && user.contactId
          ? await tx.contact.findFirst({
              where: { id: user.contactId, tenantId: user.tenantId },
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                jobTitle: true,
                accountId: true,
                account: {
                  select: {
                    id: true,
                    accountName: true,
                    accountNumber: true,
                    vatRegistrationNumber: true,
                  },
                },
              },
            })
          : null;

      const projects = await tx.project.findMany({
        where: {
          tenantId: user.tenantId,
          ...(isExternalClient && user.accountId ? { accountId: user.accountId } : {}),
        },
        select: {
          id: true,
          title: true,
          code: true,
          description: true,
          accountId: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: { updatedAt: 'desc' },
      });

      return { tenant, contact, projects };
    });

    const companyDetails =
      (sessionData.tenant?.systemConfig?.companyDetails as Record<string, any>) || {};

    res.json({
      role: user.role,
      isExternalClient,
      contact: sessionData.contact
        ? {
            id: sessionData.contact.id,
            firstName: sessionData.contact.firstName,
            lastName: sessionData.contact.lastName,
            fullName: `${sessionData.contact.firstName} ${sessionData.contact.lastName}`.trim(),
            email: sessionData.contact.email,
            jobTitle: sessionData.contact.jobTitle,
            accountId: sessionData.contact.accountId,
            tenantId: user.tenantId,
          }
        : {
            id: user.userId,
            firstName: user.email.split('@')[0],
            lastName: '',
            fullName: user.email,
            email: user.email,
            jobTitle: 'Internal Preview',
            accountId: user.accountId || null,
            tenantId: user.tenantId,
          },
      account: sessionData.contact?.account || null,
      tenant: {
        id: sessionData.tenant?.id || user.tenantId,
        name: companyDetails.name || sessionData.tenant?.name || 'Shogun Projects',
        domain: companyDetails.domain || sessionData.tenant?.domain || null,
        logoUrl: companyDetails.logoUrl || companyDetails.logo || null,
        vatNumber: companyDetails.vatNumber || companyDetails.vatRegistrationNumber || null,
        cipcNumber: companyDetails.cipcNumber || companyDetails.cipcRegistrationNumber || null,
        address: companyDetails.address || null,
      },
      projects: sessionData.projects,
    });
  } catch (err: any) {
    console.error('[Portal Session Error]:', err);
    res.status(500).json({
      error: err.message || 'Failed to load Client Portal session.',
    });
  }
});

export default portalAuthRouter;
