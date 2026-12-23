import api, { apiClient } from '../../../services/api';
import { CrmDocumentEntity, CrmDocumentStorageMode } from '../../../types/crmEntities';
import { toSafeExternalUrl } from '../../../utils/urlSecurity';

export interface CrmDocumentListParams {
  accountId?: string;
  dealId?: string;
  documentType?: string;
  status?: string;
  search?: string;
  includeSuperseded?: boolean;
  includeAccountInherited?: boolean;
}

export interface DealDocumentsResponse {
  documents: CrmDocumentEntity[];
  inheritedAccountDocuments: CrmDocumentEntity[];
}

export interface UploadedFileMeta {
  storageMode: CrmDocumentStorageMode;
  storageKey: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
}

export interface CrmDocumentPayload {
  title: string;
  documentType: string;
  status: string;
  version?: string;
  accountId?: string | null;
  dealId?: string | null;
  storageMode: CrmDocumentStorageMode;
  storageKey?: string | null;
  fileName?: string | null;
  fileUrl?: string | null;
  mimeType?: string | null;
  fileSize?: number;
  effectiveDate?: string | null;
  expiryDate?: string | null;
  signedDate?: string | null;
  signatoryName?: string | null;
  signatoryEmail?: string | null;
  internalSignatory?: string | null;
  notes?: string | null;
}

export const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  contractual_agreement: 'Contractual Agreement',
  nda: 'NDA',
  terms_and_conditions: 'Terms & Conditions',
  msa: 'MSA',
  sla: 'SLA',
  sow: 'SOW',
  popia_dpa: 'POPIA DPA',
  addendum: 'Addendum',
  other: 'Other',
};

export const DOCUMENT_STATUS_LABELS: Record<string, string> = {
  draft: 'Draft',
  pending_review: 'Pending Review',
  sent_for_signature: 'Sent for Signature',
  signed: 'Signed / Active',
  expired: 'Expired',
  superseded: 'Superseded',
  terminated: 'Terminated',
};

export function formatDocumentType(type: string): string {
  return DOCUMENT_TYPE_LABELS[type] || type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function formatDocumentStatus(status: string): string {
  return DOCUMENT_STATUS_LABELS[status] || status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function formatFileSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getExpiryState(doc: Pick<CrmDocumentEntity, 'expiryDate' | 'status'>): {
  isExpired: boolean;
  isExpiringSoon: boolean;
  daysRemaining: number | null;
} {
  if (!doc.expiryDate || doc.status === 'superseded' || doc.status === 'terminated') {
    return { isExpired: doc.status === 'expired', isExpiringSoon: false, daysRemaining: null };
  }
  const now = new Date();
  const expiry = new Date(doc.expiryDate);
  const diffMs = expiry.getTime() - now.getTime();
  const daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  return {
    isExpired: daysRemaining < 0 || doc.status === 'expired',
    isExpiringSoon: daysRemaining >= 0 && daysRemaining <= 30,
    daysRemaining,
  };
}

export const crmDocumentService = {
  async list(params: CrmDocumentListParams = {}): Promise<CrmDocumentEntity[]> {
    const res = await apiClient.get<CrmDocumentEntity[] | DealDocumentsResponse>('/crm/documents', {
      params,
    });
    if (Array.isArray(res)) return res;
    return res?.documents || [];
  },

  async listForDeal(dealId: string, accountId?: string): Promise<DealDocumentsResponse> {
    const res = await apiClient.get<DealDocumentsResponse>('/crm/documents', {
      params: {
        dealId,
        accountId,
        includeAccountInherited: 'true',
      },
    });
    return {
      documents: Array.isArray(res?.documents) ? res.documents : [],
      inheritedAccountDocuments: Array.isArray(res?.inheritedAccountDocuments)
        ? res.inheritedAccountDocuments
        : [],
    };
  },

  async uploadFile(file: File): Promise<UploadedFileMeta> {
    const contentType = file.type || 'application/octet-stream';
    const presign = await apiClient.post<{
      mode: 's3' | 'local';
      uploadUrl: string;
      storageKey: string;
      fileName: string;
      requiredHeaders?: Record<string, string>;
    }>('/crm/documents/presign-upload', {
      fileName: file.name,
      contentType,
      fileSize: file.size,
    });

    if (presign.mode === 's3') {
      const putRes = await fetch(presign.uploadUrl, {
        method: 'PUT',
        headers: presign.requiredHeaders || { 'Content-Type': contentType },
        body: file,
      });
      if (!putRes.ok) {
        throw new Error(`Object storage upload failed (${putRes.status}).`);
      }
      return {
        storageMode: 's3',
        storageKey: presign.storageKey,
        fileName: presign.fileName,
        fileSize: file.size,
        mimeType: contentType,
      };
    }

    // Local dev fallback: stream raw binary to authenticated backend endpoint
    const buffer = await file.arrayBuffer();
    const uploaded = await apiClient.post<UploadedFileMeta>('/crm/documents/upload-raw', buffer, {
      headers: {
        'Content-Type': contentType,
        'X-File-Name': encodeURIComponent(file.name),
      },
    });
    return uploaded;
  },

  async create(payload: CrmDocumentPayload): Promise<CrmDocumentEntity> {
    return apiClient.post<CrmDocumentEntity>('/crm/documents', payload);
  },

  async createRevision(
    documentId: string,
    payload: Partial<CrmDocumentPayload>
  ): Promise<CrmDocumentEntity> {
    return apiClient.post<CrmDocumentEntity>(`/crm/documents/${documentId}/revisions`, payload);
  },

  async update(
    documentId: string,
    payload: Partial<CrmDocumentPayload>
  ): Promise<CrmDocumentEntity> {
    return apiClient.put<CrmDocumentEntity>(`/crm/documents/${documentId}`, payload);
  },

  async remove(documentId: string): Promise<void> {
    await apiClient.delete(`/crm/documents/${documentId}`);
  },

  async downloadOrOpen(
    doc: Pick<CrmDocumentEntity, 'id' | 'storageMode' | 'fileUrl' | 'fileName' | 'title'>,
    inline = false
  ): Promise<void> {
    if (doc.storageMode === 'external') {
      const safe = toSafeExternalUrl(doc.fileUrl);
      if (!safe) {
        throw new Error('Document has no valid external URL.');
      }
      window.open(safe, '_blank', 'noopener,noreferrer');
      return;
    }

    if (doc.storageMode === 's3') {
      const res = await apiClient.get<{ mode: string; url: string }>(
        `/crm/documents/${doc.id}/download`,
        { params: { inline: inline ? '1' : '0' } }
      );
      const safe = toSafeExternalUrl(res?.url);
      if (!safe) throw new Error('Unable to obtain pre-signed download link.');
      window.open(safe, '_blank', 'noopener,noreferrer');
      return;
    }

    // Local file stream via authenticated axios blob request
    const response = await api.get<Blob>(`/crm/documents/${doc.id}/download`, {
      params: { inline: inline ? '1' : '0' },
      responseType: 'blob',
    });
    const blobUrl = URL.createObjectURL(response.data);
    if (inline) {
      window.open(blobUrl, '_blank', 'noopener,noreferrer');
    } else {
      const anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.download = doc.fileName || `${doc.title}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    }
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
  },
};
