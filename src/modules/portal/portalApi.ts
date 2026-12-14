import axios from 'axios';
import { normalizeApiV1Path } from '../../services/api';

export const PORTAL_TOKEN_STORAGE_KEY = 'shogun_portal_jwt_token';

const baseURL = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/+$/, '');

export const portalHttp = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});

/**
 * Strictly isolated External Client Portal token (never falls back to internal staff JWT).
 */
export function getPortalToken(): string | null {
  return localStorage.getItem(PORTAL_TOKEN_STORAGE_KEY);
}

export function setPortalToken(token: string): void {
  localStorage.setItem(PORTAL_TOKEN_STORAGE_KEY, token);
}

export function clearPortalToken(): void {
  localStorage.removeItem(PORTAL_TOKEN_STORAGE_KEY);
}

portalHttp.interceptors.request.use((config) => {
  config.url = normalizeApiV1Path(config.url);
  const token = getPortalToken();
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

portalHttp.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err?.response?.status === 401) {
      clearPortalToken();
    }
    return Promise.reject(err);
  }
);

// ==========================================
// Typed Portal Contracts
// ==========================================

export interface PortalTenantBranding {
  id: string;
  name: string;
  domain?: string | null;
  logoUrl?: string | null;
  vatNumber?: string | null;
  cipcNumber?: string | null;
  address?: string | null;
}

export interface PortalContactInfo {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  jobTitle?: string | null;
  accountId?: string | null;
  tenantId: string;
}

export interface PortalAccountInfo {
  id: string;
  accountName: string;
  accountNumber: string;
  vatRegistrationNumber?: string | null;
  cipcRegistrationNumber?: string | null;
}

export interface PortalProjectSummary {
  id: string;
  title: string;
  code?: string | null;
  description?: string | null;
  accountId?: string | null;
  accountName?: string | null;
}

export interface PortalSessionResponse {
  role: string;
  isExternalClient: boolean;
  contact: PortalContactInfo;
  account: PortalAccountInfo | null;
  tenant: PortalTenantBranding;
  projects: PortalProjectSummary[];
}

export interface PortalMilestone {
  id: string;
  projectId: string;
  projectTitle: string;
  projectCode?: string | null;
  title: string;
  dueDate?: string | null;
  status: string;
  completionPercentage: number;
  description?: string | null;
}

export interface PortalProjectPhase {
  id: string;
  projectId: string;
  projectTitle: string;
  projectCode?: string | null;
  phaseType: 'SD' | 'DD' | 'CD' | 'CA';
  feeModel: string;
  allocatedFee: number;
  spentFee: number;
  signOffDate?: string | null;
  signOffBy?: string | null;
  isCompleted: boolean;
}

export interface PortalOverviewResponse {
  projects: PortalProjectSummary[];
  milestones: PortalMilestone[];
  phases: PortalProjectPhase[];
  summary: {
    activeProjects: number;
    pendingQuotes: number;
    pendingChangeRequests: number;
    pendingApprovals: number;
    unpaidInvoicesCount: number;
    outstandingZar: number;
    documentsCount: number;
  };
}

export interface PortalQuoteLineItem {
  id: string;
  name: string;
  description?: string | null;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  taxRatePercent: number;
  lineTotal: number;
}

export interface PortalQuote {
  id: string;
  quoteNumber: string;
  title: string;
  status: string;
  currency: string;
  taxMode: string;
  vatRate: number;
  subtotalExclVat: number;
  vatAmount: number;
  totalInclVat: number;
  validUntil?: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
  project?: { id: string; title: string; code?: string | null } | null;
  account?: { id: string; accountName: string } | null;
  lineItems: PortalQuoteLineItem[];
}

export interface PortalChangeRequest {
  id: string;
  projectId: string;
  title: string;
  description: string;
  costImpact: number;
  scheduleDaysImpact: number;
  status: string;
  clientNotes?: string | null;
  createdAt: string;
  updatedAt: string;
  project?: { id: string; title: string; code?: string | null; accountId?: string | null } | null;
}

export interface PortalApprovalsResponse {
  quotes: PortalQuote[];
  changeRequests: PortalChangeRequest[];
}

export interface PortalPaymentTransaction {
  id: string;
  merchantTransactionId: string;
  checkoutId?: string | null;
  amount: string | number;
  currency: string;
  paymentMethod?: string | null;
  status: string;
  resultCode?: string | null;
  settledAt?: string | null;
  createdAt: string;
}

export interface PortalTaxInvoice {
  id: string;
  invoiceNumber: string;
  accountId?: string | null;
  projectId?: string | null;
  status: 'DRAFT' | 'ISSUED' | 'PARTIALLY_PAID' | 'PAID' | 'VOID' | string;
  currency: string;
  subtotalExclVat: string | number;
  vatAmount: string | number;
  totalInclVat: string | number;
  amountPaid: string | number;
  dueDate: string;
  createdAt: string;
  account?: {
    id: string;
    accountName: string;
    accountNumber: string;
    vatRegistrationNumber?: string | null;
  } | null;
  project?: { id: string; title: string; code?: string | null } | null;
  paymentTransactions: PortalPaymentTransaction[];
}

export interface PortalDocument {
  id: string;
  projectId: string;
  fileName: string;
  fileUrl: string;
  fileCategory: string;
  fileSize: number;
  version: string;
  createdAt: string;
  updatedAt: string;
  project?: { id: string; title: string; code?: string | null } | null;
  uploadedBy?: { id: string; displayName: string } | null;
}

export interface PortalSheetVersion {
  id: string;
  revision: string;
  fileUrl?: string | null;
  markupUrl?: string | null;
  issueDate: string;
  notes?: string | null;
}

export interface PortalDrawingSheet {
  id: string;
  projectId: string;
  sheetNumber: string;
  title: string;
  discipline: string;
  currentRevision: string;
  issueStatus: string;
  updatedAt: string;
  project?: { id: string; title: string; code?: string | null } | null;
  versions: PortalSheetVersion[];
}

export interface PortalDocumentsResponse {
  documents: PortalDocument[];
  drawingSheets: PortalDrawingSheet[];
}

export type PeachPaymentMethod = 'PAYSHAP' | 'CAPITECPAY' | 'PAYBYBANK' | 'CARD';

export interface PeachCheckoutSessionResponse {
  paymentTransactionId: string;
  checkoutId: string;
  checkoutUrl: string;
  merchantTransactionId: string;
  merchantInvoiceId: string;
  amount: string;
  currency: 'ZAR';
  defaultPaymentMethod: PeachPaymentMethod | null;
}

// ==========================================
// API Methods
// ==========================================

export const portalApi = {
  requestMagicLink: (payload: { email: string; tenantId?: string }) =>
    portalHttp
      .post<{
        ok: boolean;
        message: string;
        expiresInSeconds: number;
        tenantName?: string;
        accountName?: string;
        devPreview?: { otp: string; magicToken: string; magicLink: string };
      }>('/v1/portal/auth/request-link', payload)
      .then((r) => r.data),

  verifyAuth: (payload: { email?: string; otp?: string; token?: string }) =>
    portalHttp
      .post<{
        token: string;
        expiresIn: string;
        role: string;
        contact: PortalContactInfo;
        account: PortalAccountInfo | null;
        tenant: PortalTenantBranding;
      }>('/v1/portal/auth/verify', payload)
      .then((r) => r.data),

  getSession: () =>
    portalHttp.get<PortalSessionResponse>('/v1/portal/auth/session').then((r) => r.data),

  getOverview: (projectId?: string | null) =>
    portalHttp
      .get<PortalOverviewResponse>('/v1/portal/overview', {
        params: projectId ? { projectId } : undefined,
      })
      .then((r) => r.data),

  getApprovals: (projectId?: string | null) =>
    portalHttp
      .get<PortalApprovalsResponse>('/v1/portal/approvals', {
        params: projectId ? { projectId } : undefined,
      })
      .then((r) => r.data),

  decideChangeRequest: (
    id: string,
    payload: { decision: 'approved' | 'rejected'; signerName: string; comment?: string }
  ) =>
    portalHttp
      .post(`/v1/portal/approvals/change-requests/${id}/decision`, payload)
      .then((r) => r.data),

  decideQuote: (
    id: string,
    payload: { decision: 'approved' | 'rejected'; signerName: string; comment?: string }
  ) =>
    portalHttp
      .post(`/v1/portal/approvals/quotes/${id}/decision`, payload)
      .then((r) => r.data),

  getInvoices: (projectId?: string | null) =>
    portalHttp
      .get<{ invoices: PortalTaxInvoice[] }>('/v1/portal/invoices', {
        params: projectId ? { projectId } : undefined,
      })
      .then((r) => r.data),

  createCheckoutSession: (
    invoiceId: string,
    payload: {
      defaultPaymentMethod: PeachPaymentMethod;
      amount?: number;
      createRegistration?: boolean;
      shopperResultUrl?: string;
    }
  ) =>
    portalHttp
      .post<PeachCheckoutSessionResponse>(`/v1/portal/invoices/${invoiceId}/checkout`, payload)
      .then((r) => r.data),

  getPaymentStatus: (merchantTransactionId: string) =>
    portalHttp
      .get<{
        merchantTransactionId: string;
        status: string;
        amount: number;
        currency: string;
        paymentMethod?: string | null;
        settledAt?: string | null;
        taxInvoice?: {
          id: string;
          invoiceNumber: string;
          status: string;
          totalInclVat: string | number;
          amountPaid: string | number;
        };
      }>(`/v1/portal/payments/${merchantTransactionId}/status`)
      .then((r) => r.data),

  downloadInvoicePdfHtml: (invoiceId: string) =>
    portalHttp
      .get<string>(`/v1/portal/invoices/${invoiceId}/pdf`, { responseType: 'text' })
      .then((r) => r.data),

  getDocuments: (projectId?: string | null) =>
    portalHttp
      .get<PortalDocumentsResponse>('/v1/portal/documents', {
        params: projectId ? { projectId } : undefined,
      })
      .then((r) => r.data),
};

export function formatZar(amount: number | string | null | undefined): string {
  const num = Number(amount ?? 0);
  return `R ${num.toLocaleString('en-ZA', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
