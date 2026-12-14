import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { EXTERNAL_CLIENT_ROLE } from '../types/auth.js';
import { withTenantTx } from '../utils/tenantTx.js';
import {
  createCheckoutSession,
  handlePeachWebhook,
  PeachWebhookSignatureError,
} from '../services/peachPaymentsService.js';
import { renderSarsTaxInvoiceHtml } from '../services/sarsInvoiceHtmlRenderer.js';

export const peachWebhookRouter = Router();
export const portalPaymentRouter = Router();

/**
 * POST /api/v1/webhooks/peach-payments
 * Public inbound Peach Payments V2 webhook receiver verified by HMAC-SHA256 signature.
 */
peachWebhookRouter.post('/peach-payments', async (req: Request, res: Response) => {
  try {
    const signature =
      (typeof req.headers['x-peach-signature'] === 'string'
        ? req.headers['x-peach-signature']
        : undefined) ||
      (typeof req.headers['x-signature'] === 'string'
        ? req.headers['x-signature']
        : undefined);

    const rawBody = (req as any).rawBody as string | undefined;
    const result = await handlePeachWebhook(req.body || {}, signature, { rawBody });

    res.status(200).json(result);
  } catch (err: any) {
    if (err instanceof PeachWebhookSignatureError || err.status === 401) {
      res.status(401).json({ error: err.message });
      return;
    }
    res.status(err.status || 500).json({
      error: err.message || 'Failed to process Peach Payments webhook.',
    });
  }
});

const createCheckoutBodySchema = z.object({
  defaultPaymentMethod: z
    .enum(['CARD', 'PAYSHAP', 'CAPITECPAY', 'PAYBYBANK'])
    .optional(),
  createRegistration: z.boolean().optional(),
  amount: z.coerce.number().positive().optional(),
  shopperResultUrl: z.string().url().optional(),
});

/**
 * GET /api/v1/portal/invoices
 * Retrieve tenant TaxInvoices (strictly account-scoped for EXTERNAL_CLIENT) with payment history.
 */
portalPaymentRouter.get('/invoices', async (req: Request, res: Response) => {
  try {
    const user = req.user!;
    const tenantId = user.tenantId;
    const isExternalClient = user.role === EXTERNAL_CLIENT_ROLE;
    const projectId =
      typeof req.query.projectId === 'string' && req.query.projectId.trim()
        ? req.query.projectId.trim()
        : undefined;

    const invoices = await withTenantTx(tenantId, async (tx) => {
      return tx.taxInvoice.findMany({
        where: {
          tenantId,
          ...(isExternalClient ? { accountId: user.accountId || '__none__' } : {}),
          ...(projectId ? { projectId } : {}),
        },
        include: {
          account: {
            select: {
              id: true,
              accountName: true,
              accountNumber: true,
              vatRegistrationNumber: true,
              cipcRegistrationNumber: true,
            },
          },
          project: { select: { id: true, title: true, code: true } },
          quote: {
            select: {
              id: true,
              quoteNumber: true,
              title: true,
              lineItems: {
                select: {
                  id: true,
                  productName: true,
                  notes: true,
                  quantity: true,
                  unitPrice: true,
                  taxRatePercent: true,
                  totalPrice: true,
                },
              },
            },
          },
          paymentTransactions: {
            orderBy: { createdAt: 'desc' },
            take: 10,
          },
        },
        orderBy: { createdAt: 'desc' },
      });
    });

    res.json({ invoices });
  } catch (err: any) {
    res.status(500).json({
      error: err.message || 'Failed to load Client Portal tax invoices.',
    });
  }
});

/**
 * GET /api/v1/portal/invoices/:id
 */
portalPaymentRouter.get('/invoices/:id', async (req: Request, res: Response) => {
  try {
    const user = req.user!;
    const tenantId = user.tenantId;
    const isExternalClient = user.role === EXTERNAL_CLIENT_ROLE;
    const { id } = req.params;

    const invoice = await withTenantTx(tenantId, async (tx) => {
      return tx.taxInvoice.findFirst({
        where: { id, tenantId },
        include: {
          account: {
            select: {
              id: true,
              accountName: true,
              accountNumber: true,
              vatRegistrationNumber: true,
              cipcRegistrationNumber: true,
              billingStreet: true,
              billingCity: true,
              billingPostalCode: true,
            },
          },
          project: { select: { id: true, title: true, code: true } },
          paymentTransactions: {
            orderBy: { createdAt: 'desc' },
          },
        },
      });
    });

    if (!invoice) {
      res.status(404).json({ error: 'TaxInvoice not found.' });
      return;
    }

    if (isExternalClient && invoice.accountId !== user.accountId) {
      res.status(403).json({
        error: 'Forbidden: You do not have permission to view invoices belonging to another account.',
      });
      return;
    }

    res.json({ invoice });
  } catch (err: any) {
    res.status(500).json({
      error: err.message || 'Failed to load TaxInvoice details.',
    });
  }
});

/**
 * GET /api/v1/portal/invoices/:id/pdf
 * Render a SARS-compliant Tax Invoice printable HTML document (15% VAT breakdown, VAT & CIPC numbers).
 */
portalPaymentRouter.get('/invoices/:id/pdf', async (req: Request, res: Response) => {
  try {
    const user = req.user!;
    const tenantId = user.tenantId;
    const isExternalClient = user.role === EXTERNAL_CLIENT_ROLE;
    const { id } = req.params;

    const data = await withTenantTx(tenantId, async (tx) => {
      const [invoice, tenant] = await Promise.all([
        tx.taxInvoice.findFirst({
          where: { id, tenantId },
          include: {
            account: true,
            project: { select: { id: true, title: true, code: true } },
            quote: {
              include: {
                lineItems: true,
              },
            },
            paymentTransactions: {
              where: { status: 'SUCCEEDED' },
              orderBy: { settledAt: 'desc' },
            },
          },
        }),
        tx.tenant.findUnique({
          where: { id: tenantId },
          include: { systemConfig: true },
        }),
      ]);
      return { invoice, tenant };
    });

    if (!data.invoice) {
      res.status(404).json({ error: 'TaxInvoice not found.' });
      return;
    }

    if (isExternalClient && data.invoice.accountId !== user.accountId) {
      res.status(403).json({
        error: 'Forbidden: Cannot download a Tax Invoice belonging to another account.',
      });
      return;
    }

    const inv = data.invoice;
    const html = renderSarsTaxInvoiceHtml(inv, data.tenant);

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="TaxInvoice-${inv.invoiceNumber.replace(/[^A-Za-z0-9_-]/g, '_')}.html"`
    );
    res.status(200).send(html);
  } catch (err: any) {
    res.status(500).json({
      error: err.message || 'Failed to generate SARS Tax Invoice document.',
    });
  }
});

/**
 * POST /api/v1/portal/invoices/:id/checkout
 * Create a Peach Payments V2 ZAR Checkout Session for a TaxInvoice (account-scoped for EXTERNAL_CLIENT).
 */
portalPaymentRouter.post('/invoices/:id/checkout', async (req: Request, res: Response) => {
  try {
    const user = req.user!;
    const isExternalClient = user.role === EXTERNAL_CLIENT_ROLE;

    const parsed = createCheckoutBodySchema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid Peach checkout request payload.',
        details: parsed.error.flatten(),
      });
      return;
    }

    if (isExternalClient) {
      const targetInvoice = await withTenantTx(user.tenantId, async (tx) => {
        return tx.taxInvoice.findFirst({
          where: { id: req.params.id, tenantId: user.tenantId },
          select: { id: true, accountId: true },
        });
      });

      if (!targetInvoice) {
        res.status(404).json({ error: 'TaxInvoice not found.' });
        return;
      }

      if (targetInvoice.accountId !== user.accountId) {
        res.status(403).json({
          error: 'Forbidden: Cannot initiate payment for an invoice belonging to another account.',
        });
        return;
      }
    }

    const session = await createCheckoutSession(
      user.tenantId,
      req.params.id,
      parsed.data
    );

    res.status(201).json(session);
  } catch (err: any) {
    res.status(err.status || 500).json({
      error: err.message || 'Failed to initialize Peach Payments V2 checkout session.',
    });
  }
});

/**
 * GET /api/v1/portal/payments/:merchantTransactionId/status
 * Poll real-time payment confirmation upon shopper return to `shopperResultUrl`.
 */
portalPaymentRouter.get(
  '/payments/:merchantTransactionId/status',
  async (req: Request, res: Response) => {
    try {
      const user = req.user!;
      const tenantId = user.tenantId;
      const isExternalClient = user.role === EXTERNAL_CLIENT_ROLE;
      const { merchantTransactionId } = req.params;

      const paymentTx = await withTenantTx(tenantId, async (tx) => {
        return tx.paymentTransaction.findFirst({
          where: {
            tenantId,
            merchantTransactionId,
          },
          include: {
            taxInvoice: {
              select: {
                id: true,
                accountId: true,
                invoiceNumber: true,
                status: true,
                totalInclVat: true,
                amountPaid: true,
                currency: true,
              },
            },
          },
        });
      });

      if (!paymentTx) {
        res.status(404).json({ error: 'Payment transaction not found.' });
        return;
      }

      if (isExternalClient && paymentTx.taxInvoice?.accountId !== user.accountId) {
        res.status(403).json({
          error: 'Forbidden: Cannot inspect payment transactions for another account.',
        });
        return;
      }

      res.json({
        merchantTransactionId: paymentTx.merchantTransactionId,
        checkoutId: paymentTx.checkoutId,
        status: paymentTx.status,
        resultCode: paymentTx.resultCode,
        amount: Number(paymentTx.amount),
        currency: paymentTx.currency,
        paymentMethod: paymentTx.paymentMethod,
        settledAt: paymentTx.settledAt,
        taxInvoice: paymentTx.taxInvoice,
      });
    } catch (err: any) {
      res.status(500).json({
        error: err.message || 'Failed to check payment confirmation status.',
      });
    }
  }
);

export default portalPaymentRouter;
