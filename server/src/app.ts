import express, { Request, Response, NextFunction } from 'express';
import compression from 'compression';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import './config/env.js';
import { createCorsMiddleware } from './config/cors.js';
import { withTenantTx } from './utils/tenantTx.js';
import { logError } from './infra/logger.js';
import { authenticateTenant, authenticatePortalSession } from './middleware/auth.js';
import { idempotencyMiddleware } from './middleware/idempotencyMiddleware.js';
import { updateTask, addTimeLog } from './controllers/projectController.js';

// Route Modules
import { healthRouter } from './routes/healthRoutes.js';
import { authRouter } from './routes/authRoutes.js';
import { crmRouter } from './routes/crmRoutes.js';
import { projectRouter } from './routes/projectRoutes.js';
import { catalogRouter } from './routes/catalogRoutes.js';
import { ppmRouter } from './routes/ppmRoutes.js';
import { cronRouter } from './routes/cronRoutes.js';
import { settingsRouter } from './routes/settingsRoutes.js';
import { triggerInboundAutomationWebhook } from './controllers/settingsController.js';
import { mcpRouter } from './routes/mcpRoutes.js';
import { projectManagementRouter } from './routes/projectManagementRoutes.js';
import { hierarchyRouter } from './routes/hierarchyRoutes.js';
import { formRouter } from './routes/formRoutes.js';
import { socialRouter } from './routes/socialRoutes.js';
import { bookingRouter, publicBookingRouter } from './routes/bookingRoutes.js';
import { popiaRouter } from './routes/popiaRoutes.js';
import { peachWebhookRouter, portalPaymentRouter } from './routes/paymentRoutes.js';
import { portalAuthRouter } from './routes/portalAuthRoutes.js';
import { portalRouter } from './routes/portalRoutes.js';
import { whatsappWebhookRouter, whatsappRouter } from './routes/whatsappWebhookRoutes.js';
import { accountingRouter } from './routes/accountingRoutes.js';
import { calendarRouter } from './routes/calendarRoutes.js';
import { ecommerceWebhookRouter } from './routes/ecommerceWebhookRoutes.js';
import { emailExchangeRouter } from './routes/emailExchangeRoutes.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const DEFAULT_CLIENT_DIST_PATH = path.resolve(__dirname, '../../dist');
const NO_CACHE_HEADER = 'no-cache, no-store, must-revalidate';
const NO_CACHE_FILES = new Set(['sw.js', 'manifest.webmanifest', 'index.html']);

export interface CreateAppOptions {
  clientDistPath?: string;
  env?: NodeJS.ProcessEnv;
}

export function createApp(options: CreateAppOptions = {}): express.Express {
  const runtimeEnv = options.env || process.env;
  const targetApp = express();

  // Behind HCode / Nginx reverse proxy: ensure req.ip and req.protocol resolve accurately
  targetApp.set('trust proxy', 1);

  // HTTP compression mounted at the top of the middleware stack (skipping SSE/WebSocket upgrades)
  targetApp.use(
    compression({
      filter: (req, res) => {
        if (req.headers['x-no-compression']) {
          return false;
        }
        if (req.headers.upgrade || req.path.startsWith('/socket.io')) {
          return false;
        }
        const accept = String(req.headers.accept || '');
        const contentType = String(res.getHeader('Content-Type') || '');
        if (accept.includes('text/event-stream') || contentType.includes('text/event-stream')) {
          return false;
        }
        return compression.filter(req, res);
      },
    })
  );

  // Security headers with SPA-compatible CSP directives
  targetApp.use(
    helmet({
      crossOriginEmbedderPolicy: false,
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          scriptSrcAttr: ["'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
          connectSrc: ["'self'", 'ws:', 'wss:', 'https:'],
          frameSrc: ["'self'", 'https:'],
          objectSrc: ["'none'"],
        },
      },
    })
  );

  // Unified same-origin + configured custom domain (APP_URL) CORS policy
  targetApp.use(createCorsMiddleware(runtimeEnv));

  // Scope raw-byte capture strictly to /api/v1/webhooks so standard API JSON requests never double-allocate buffers
  const webhookJsonParser = express.json({
    limit: '1mb',
    verify: (req: any, _res, buf) => {
      req.rawBodyBuffer = buf;
      req.rawBody = buf.toString('utf8');
    },
  });

  targetApp.use('/api/v1/webhooks', webhookJsonParser);
  targetApp.use(express.json({ limit: '512kb' }));
  targetApp.use(express.urlencoded({ extended: true, limit: '256kb' }));

  // Rate limiters
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: runtimeEnv.NODE_ENV === 'test' ? 1000 : 100,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: 'Too many authentication attempts from this IP, please try again after 15 minutes.',
    },
  });

  const inboundWebhookLimiter = rateLimit({
    windowMs: 1 * 60 * 1000,
    max: runtimeEnv.NODE_ENV === 'test' ? 2000 : 120,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: 'Too many inbound webhook requests from this IP.',
    },
  });

  // ============================================================================
  // STRICT /api/v1/* API SURFACE (ZERO UNVERSIONED LEGACY ALIASES)
  // ============================================================================

  // Health & South African POPIA Data Residency Probes (/api/v1/health & /api/v1/health/residency)
  targetApp.use('/api/v1/health', healthRouter);

  // Public & Portal Authentication Routes
  targetApp.use('/api/v1/auth', authLimiter, authRouter);
  targetApp.use('/api/v1/portal/auth', authLimiter, portalAuthRouter);

  // Public Inbound Webhooks (HMAC-SHA256 / Secret-Token Verified)
  targetApp.post('/api/v1/webhooks/automation/:id', inboundWebhookLimiter, triggerInboundAutomationWebhook);
  targetApp.use('/api/v1/webhooks/ecommerce', inboundWebhookLimiter, ecommerceWebhookRouter);
  targetApp.use('/api/v1/webhooks', inboundWebhookLimiter, peachWebhookRouter);
  targetApp.use('/api/v1/webhooks', inboundWebhookLimiter, whatsappWebhookRouter);

  // Scheduled Worker / Cron Routes (Constant-Time X-Cron-Secret Guarded)
  targetApp.use('/api/v1/cron', cronRouter);

  // Public Forms & Public Booking Surfaces
  targetApp.use('/api/v1/forms', formRouter);
  targetApp.use('/api/v1/public/bookings', publicBookingRouter);

  // Protected Multi-Tenant Internal Workspace Routes (Strictly Denies EXTERNAL_CLIENT JWTs)
  targetApp.use('/api/v1/crm', authenticateTenant, idempotencyMiddleware, crmRouter);
  targetApp.use('/api/v1/projects', authenticateTenant, idempotencyMiddleware, projectRouter);

  // Direct v1 Offline-First Field Mutation Endpoints (Idempotency-Key Guarded)
  targetApp.patch('/api/v1/tasks/:id', authenticateTenant, idempotencyMiddleware, updateTask);
  targetApp.post('/api/v1/timelogs', authenticateTenant, idempotencyMiddleware, async (req: Request, res: Response) => {
    try {
      const tenantId = req.user!.tenantId;
      const taskId = String(req.body?.taskId || '').trim();
      let projectId = req.body?.projectId ? String(req.body.projectId).trim() : '';

      if (!taskId) {
        res.status(400).json({ error: 'taskId is required to log time.' });
        return;
      }

      if (!projectId) {
        const taskRecord = await withTenantTx(tenantId, async (tx, canonicalTenantId) =>
          tx.task.findFirst({
            where: { id: taskId, tenantId: canonicalTenantId },
            select: { projectId: true },
          })
        );
        if (!taskRecord) {
          res.status(404).json({ error: 'Task not found in tenant.' });
          return;
        }
        projectId = taskRecord.projectId;
      }

      req.params.projectId = projectId;
      req.params.taskId = taskId;
      await addTimeLog(req, res);
    } catch (err: any) {
      res.status(500).json({
        error: runtimeEnv.NODE_ENV === 'production' ? 'Failed to record time log.' : err.message || 'Failed to record time log.',
      });
    }
  });

  targetApp.use('/api/v1/catalog', authenticateTenant, idempotencyMiddleware, catalogRouter);
  targetApp.use('/api/v1/ppm', authenticateTenant, idempotencyMiddleware, ppmRouter);
  targetApp.use('/api/v1/pm', authenticateTenant, idempotencyMiddleware, projectManagementRouter);
  targetApp.use('/api/v1/settings', authenticateTenant, idempotencyMiddleware, settingsRouter);
  targetApp.use('/api/v1/mcp', authenticateTenant, mcpRouter);
  targetApp.use('/api/v1/hierarchy', authenticateTenant, hierarchyRouter);
  targetApp.use('/api/v1/bookings', authenticateTenant, bookingRouter);
  targetApp.use('/api/v1/social', authenticateTenant, socialRouter);
  targetApp.use('/api/v1/compliance/popia', authenticateTenant, popiaRouter);
  targetApp.use('/api/v1/accounting', authenticateTenant, accountingRouter);
  targetApp.use('/api/v1/calendars', authenticateTenant, calendarRouter);
  targetApp.use('/api/v1/email-exchange', authenticateTenant, emailExchangeRouter);
  targetApp.use('/api/v1/whatsapp', authenticateTenant, idempotencyMiddleware, whatsappRouter);

  // Scoped External Client Portal Routes
  targetApp.use('/api/v1/portal', authenticatePortalSession, portalRouter);
  targetApp.use('/api/v1/portal', authenticatePortalSession, portalPaymentRouter);

  // Explicit 404 JSON guard so unknown /api/* paths never fall through to static or SPA HTML
  targetApp.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Endpoint not found.' });
  });

  // ============================================================================
  // UNIFIED REACT 19 SPA STATIC SERVING & DEEP-LINK FALLBACK
  // ============================================================================

  const clientDistPath = options.clientDistPath || runtimeEnv.CLIENT_DIST_PATH || DEFAULT_CLIENT_DIST_PATH;

  // Serve hashed Vite assets with immutable 1-year caching
  targetApp.use(
    '/assets',
    express.static(path.join(clientDistPath, 'assets'), {
      maxAge: '1y',
      immutable: true,
    })
  );

  // Serve root static assets; force no-cache headers for PWA & HTML entry files
  targetApp.use(
    express.static(clientDistPath, {
      index: false,
      setHeaders: (res, filePath) => {
        const basename = path.basename(filePath).toLowerCase();
        if (NO_CACHE_FILES.has(basename)) {
          res.setHeader('Cache-Control', NO_CACHE_HEADER);
          res.setHeader('Pragma', 'no-cache');
          res.setHeader('Expires', '0');
        }
      },
    })
  );

  // SPA deep-link fallback: serve index.html only for extensionless GET routes outside /api and /socket.io
  const indexHtmlPath = path.join(clientDistPath, 'index.html');
  targetApp.get('*', (req: Request, res: Response, next: NextFunction) => {
    if (
      req.path === '/api' ||
      req.path.startsWith('/api/') ||
      req.path === '/socket.io' ||
      req.path.startsWith('/socket.io/')
    ) {
      next();
      return;
    }

    if (path.posix.extname(req.path) !== '') {
      next();
      return;
    }

    if (!fs.existsSync(indexHtmlPath)) {
      next();
      return;
    }

    res.sendFile(indexHtmlPath, {
      cacheControl: false,
      headers: {
        'Cache-Control': NO_CACHE_HEADER,
        Pragma: 'no-cache',
        Expires: '0',
      },
    });
  });

  // 404 Route Catch-All
  targetApp.use((_req: Request, res: Response) => {
    res.status(404).json({ error: 'Endpoint not found.' });
  });

  // Global Error Handler
  targetApp.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || 500;
    logError('Express', 'Unhandled server error', {
      status,
      error: err?.message || String(err),
      ...(runtimeEnv.NODE_ENV === 'development' ? { stack: err?.stack } : {}),
    });
    res.status(status).json({
      error:
        status === 500 && runtimeEnv.NODE_ENV === 'production'
          ? 'Internal Server Error'
          : err.message || 'Internal Server Error',
      ...(runtimeEnv.NODE_ENV === 'development' ? { stack: err.stack } : {}),
    });
  });

  return targetApp;
}

export const app = createApp();

export default app;
