import express, { Request, Response, NextFunction } from 'express';
import compression from 'compression';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import './config/env.js';
import { withTenantTx } from './utils/tenantTx.js';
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

export const app = express();

// Behind cPanel Phusion Passenger / Nginx reverse proxy: ensure req.ip resolves client IP accurately
app.set('trust proxy', 1);

// Security & HTTP compression middleware
app.use(helmet());
app.use(compression());

const envOrigins = [
  ...(process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : []),
  ...(process.env.CLIENT_ORIGIN ? process.env.CLIENT_ORIGIN.split(',') : []),
]
  .map((o) => o.trim())
  .filter(Boolean);

const isProd = process.env.NODE_ENV === 'production';
const defaultDevOrigins = [
  'http://localhost:3000',
  'http://localhost:5173',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:5173',
];
const allowedOriginSet = new Set(
  isProd ? envOrigins : [...envOrigins, ...defaultDevOrigins]
);

app.use(
  cors({
    origin: (origin, callback) => {
      if (
        !origin ||
        allowedOriginSet.has(origin) ||
        (!isProd &&
          (origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')))
      ) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
    maxAge: 86400,
  })
);

// Scope raw-byte capture strictly to /api/v1/webhooks so standard API JSON requests never double-allocate buffers
const webhookJsonParser = express.json({
  limit: '1mb',
  verify: (req: any, _res, buf) => {
    req.rawBodyBuffer = buf;
    req.rawBody = buf.toString('utf8');
  },
});

app.use('/api/v1/webhooks', webhookJsonParser);
app.use(express.json({ limit: '512kb' }));
app.use(express.urlencoded({ extended: true, limit: '256kb' }));

// Rate limiters
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'test' ? 1000 : 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many authentication attempts from this IP, please try again after 15 minutes.',
  },
});

const inboundWebhookLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: process.env.NODE_ENV === 'test' ? 2000 : 120,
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
app.use('/api/v1/health', healthRouter);

// Public & Portal Authentication Routes
app.use('/api/v1/auth', authLimiter, authRouter);
app.use('/api/v1/portal/auth', authLimiter, portalAuthRouter);

// Public Inbound Webhooks (HMAC-SHA256 / Secret-Token Verified)
app.post('/api/v1/webhooks/automation/:id', inboundWebhookLimiter, triggerInboundAutomationWebhook);
app.use('/api/v1/webhooks/ecommerce', inboundWebhookLimiter, ecommerceWebhookRouter);
app.use('/api/v1/webhooks', inboundWebhookLimiter, peachWebhookRouter);
app.use('/api/v1/webhooks', inboundWebhookLimiter, whatsappWebhookRouter);

// Scheduled Worker / Cron Routes (Constant-Time X-Cron-Secret Guarded)
app.use('/api/v1/cron', cronRouter);

// Public Forms & Public Booking Surfaces
app.use('/api/v1/forms', formRouter);
app.use('/api/v1/public/bookings', publicBookingRouter);

// Protected Multi-Tenant Internal Workspace Routes (Strictly Denies EXTERNAL_CLIENT JWTs)
app.use('/api/v1/crm', authenticateTenant, idempotencyMiddleware, crmRouter);
app.use('/api/v1/projects', authenticateTenant, idempotencyMiddleware, projectRouter);

// Direct v1 Offline-First Field Mutation Endpoints (Idempotency-Key Guarded)
app.patch('/api/v1/tasks/:id', authenticateTenant, idempotencyMiddleware, updateTask);
app.post('/api/v1/timelogs', authenticateTenant, idempotencyMiddleware, async (req: Request, res: Response) => {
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
      error: process.env.NODE_ENV === 'production' ? 'Failed to record time log.' : err.message || 'Failed to record time log.',
    });
  }
});

app.use('/api/v1/catalog', authenticateTenant, idempotencyMiddleware, catalogRouter);
app.use('/api/v1/ppm', authenticateTenant, idempotencyMiddleware, ppmRouter);
app.use('/api/v1/pm', authenticateTenant, idempotencyMiddleware, projectManagementRouter);
app.use('/api/v1/settings', authenticateTenant, idempotencyMiddleware, settingsRouter);
app.use('/api/v1/mcp', authenticateTenant, mcpRouter);
app.use('/api/v1/hierarchy', authenticateTenant, hierarchyRouter);
app.use('/api/v1/bookings', authenticateTenant, bookingRouter);
app.use('/api/v1/social', authenticateTenant, socialRouter);
app.use('/api/v1/compliance/popia', authenticateTenant, popiaRouter);
app.use('/api/v1/accounting', authenticateTenant, accountingRouter);
app.use('/api/v1/calendars', authenticateTenant, calendarRouter);
app.use('/api/v1/email-exchange', authenticateTenant, emailExchangeRouter);
app.use('/api/v1/whatsapp', authenticateTenant, idempotencyMiddleware, whatsappRouter);

// Scoped External Client Portal Routes
app.use('/api/v1/portal', authenticatePortalSession, portalRouter);
app.use('/api/v1/portal', authenticatePortalSession, portalPaymentRouter);

// 404 Route Catch-All
app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'Endpoint not found.' });
});

// Global Error Handler
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[Unhandled Server Error]:', err);
  const status = err.status || 500;
  res.status(status).json({
    error:
      status === 500 && process.env.NODE_ENV === 'production'
        ? 'Internal Server Error'
        : err.message || 'Internal Server Error',
    ...(process.env.NODE_ENV === 'development' ? { stack: err.stack } : {}),
  });
});

export default app;
