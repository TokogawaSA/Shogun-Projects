import React, { useEffect, useState } from 'react';
import {
  X,
  Upload,
  Link as LinkIcon,
  FileText,
  Loader2,
  GitBranch,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { apiClient } from '../../../services/api';
import { useSettings } from '../../../context/SettingsContext';
import {
  CrmDocumentEntity,
  CrmDocumentStorageMode,
} from '../../../types/crmEntities';
import {
  crmDocumentService,
  formatDocumentStatus,
  formatDocumentType,
  formatFileSize,
} from '../services/crmDocumentService';

export interface DocumentModalProps {
  isOpen: boolean;
  mode: 'create' | 'edit' | 'revision';
  initialDocument?: CrmDocumentEntity | null;
  defaultAccountId?: string;
  defaultDealId?: string;
  lockContext?: boolean;
  onClose: () => void;
  onSaved: (doc: CrmDocumentEntity) => void;
}

interface AccountOption {
  id: string;
  accountName: string;
  accountNumber?: string;
}

interface DealOption {
  id: string;
  dealName: string;
  dealNumber?: string;
  accountId?: string;
}

function toDateInputValue(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

function suggestNextVersion(version?: string): string {
  const trimmed = (version || '1.0').trim();
  const match = trimmed.match(/^(\d+)(?:\.(\d+))?$/);
  if (!match) return `${trimmed}.1`;
  const major = Number(match[1]);
  const minor = match[2] !== undefined ? Number(match[2]) : 0;
  return `${major}.${minor + 1}`;
}

export const DocumentModal: React.FC<DocumentModalProps> = ({
  isOpen,
  mode,
  initialDocument,
  defaultAccountId,
  defaultDealId,
  lockContext = false,
  onClose,
  onSaved,
}) => {
  const { getPicklistValues } = useSettings();
  const documentTypeOptions = getPicklistValues('documentation', 'documentType');
  const statusOptions = getPicklistValues('documentation', 'status');

  const [title, setTitle] = useState('');
  const [documentType, setDocumentType] = useState('contractual_agreement');
  const [status, setStatus] = useState('draft');
  const [version, setVersion] = useState('1.0');
  const [accountId, setAccountId] = useState('');
  const [dealId, setDealId] = useState('');

  const [sourceTab, setSourceTab] = useState<'upload' | 'external'>('upload');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [externalUrl, setExternalUrl] = useState('');
  const [existingFileName, setExistingFileName] = useState<string | null>(null);
  const [existingStorageMode, setExistingStorageMode] = useState<CrmDocumentStorageMode>('external');
  const [existingStorageKey, setExistingStorageKey] = useState<string | null>(null);
  const [existingFileSize, setExistingFileSize] = useState<number>(0);
  const [existingMimeType, setExistingMimeType] = useState<string | null>(null);

  const [effectiveDate, setEffectiveDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [signedDate, setSignedDate] = useState('');
  const [signatoryName, setSignatoryName] = useState('');
  const [signatoryEmail, setSignatoryEmail] = useState('');
  const [internalSignatory, setInternalSignatory] = useState('');
  const [notes, setNotes] = useState('');

  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [deals, setDeals] = useState<DealOption[]>([]);
  const [loadingEntities, setLoadingEntities] = useState(false);

  const [saving, setSaving] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setSelectedFile(null);

    if (initialDocument && (mode === 'edit' || mode === 'revision')) {
      setTitle(initialDocument.title || '');
      setDocumentType(initialDocument.documentType || 'contractual_agreement');
      setStatus(mode === 'revision' ? 'draft' : initialDocument.status || 'draft');
      setVersion(
        mode === 'revision'
          ? suggestNextVersion(initialDocument.version)
          : initialDocument.version || '1.0'
      );
      setAccountId(initialDocument.accountId || defaultAccountId || '');
      setDealId(initialDocument.dealId || defaultDealId || '');
      setSourceTab(initialDocument.storageMode === 'external' ? 'external' : 'upload');
      setExternalUrl(initialDocument.storageMode === 'external' ? initialDocument.fileUrl || '' : '');
      setExistingFileName(initialDocument.fileName || null);
      setExistingStorageMode(initialDocument.storageMode || 'external');
      setExistingStorageKey(initialDocument.storageKey || null);
      setExistingFileSize(initialDocument.fileSize || 0);
      setExistingMimeType(initialDocument.mimeType || null);
      setEffectiveDate(toDateInputValue(initialDocument.effectiveDate));
      setExpiryDate(toDateInputValue(initialDocument.expiryDate));
      setSignedDate(mode === 'revision' ? '' : toDateInputValue(initialDocument.signedDate));
      setSignatoryName(initialDocument.signatoryName || '');
      setSignatoryEmail(initialDocument.signatoryEmail || '');
      setInternalSignatory(initialDocument.internalSignatory || '');
      setNotes(initialDocument.notes || '');
    } else {
      setTitle('');
      setDocumentType(documentTypeOptions[0] || 'contractual_agreement');
      setStatus('draft');
      setVersion('1.0');
      setAccountId(defaultAccountId || '');
      setDealId(defaultDealId || '');
      setSourceTab('upload');
      setExternalUrl('');
      setExistingFileName(null);
      setExistingStorageMode('external');
      setExistingStorageKey(null);
      setExistingFileSize(0);
      setExistingMimeType(null);
      setEffectiveDate('');
      setExpiryDate('');
      setSignedDate('');
      setSignatoryName('');
      setSignatoryEmail('');
      setInternalSignatory('');
      setNotes('');
    }
  }, [isOpen, mode, initialDocument, defaultAccountId, defaultDealId]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setLoadingEntities(true);
    Promise.all([
      apiClient.get<AccountOption[]>('/crm/accounts').catch(() => []),
      apiClient.get<DealOption[]>('/crm/deals').catch(() => []),
    ])
      .then(([accList, dealList]) => {
        if (!active) return;
        setAccounts(Array.isArray(accList) ? accList : []);
        setDeals(Array.isArray(dealList) ? dealList : []);
      })
      .finally(() => {
        if (active) setLoadingEntities(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const filteredDeals = accountId
    ? deals.filter((d) => !d.accountId || d.accountId === accountId)
    : deals;

  const handleDealChange = (nextDealId: string) => {
    setDealId(nextDealId);
    if (nextDealId) {
      const found = deals.find((d) => d.id === nextDealId);
      if (found?.accountId && !accountId) {
        setAccountId(found.accountId);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Document title is required.');
      return;
    }

    setSaving(true);
    setError(null);

    try {
      let storageMode: CrmDocumentStorageMode = existingStorageMode;
      let storageKey: string | null = existingStorageKey;
      let fileName: string | null = existingFileName;
      let fileUrl: string | null = null;
      let fileSize = existingFileSize;
      let mimeType: string | null = existingMimeType;

      if (sourceTab === 'upload') {
        if (selectedFile) {
          setUploadingFile(true);
          const uploaded = await crmDocumentService.uploadFile(selectedFile);
          setUploadingFile(false);
          storageMode = uploaded.storageMode;
          storageKey = uploaded.storageKey;
          fileName = uploaded.fileName;
          fileSize = uploaded.fileSize;
          mimeType = uploaded.mimeType;
          fileUrl = null;
        } else if (mode === 'create') {
          setError('Please select a file to upload or switch to External Link.');
          setSaving(false);
          return;
        }
      } else {
        const trimmedUrl = externalUrl.trim();
        if (!trimmedUrl) {
          setError('Please enter an external document URL (https://...) or switch to File Upload.');
          setSaving(false);
          return;
        }
        storageMode = 'external';
        storageKey = null;
        fileUrl = trimmedUrl;
        fileName = fileName || title.trim();
        fileSize = 0;
        mimeType = null;
      }

      const payload = {
        title: title.trim(),
        documentType,
        status,
        version: version.trim() || '1.0',
        accountId: accountId || null,
        dealId: dealId || null,
        storageMode,
        storageKey,
        fileName,
        fileUrl,
        mimeType,
        fileSize,
        effectiveDate: effectiveDate || null,
        expiryDate: expiryDate || null,
        signedDate: signedDate || null,
        signatoryName: signatoryName.trim() || null,
        signatoryEmail: signatoryEmail.trim() || null,
        internalSignatory: internalSignatory.trim() || null,
        notes: notes.trim() || null,
      };

      let saved: CrmDocumentEntity;
      if (mode === 'revision' && initialDocument) {
        saved = await crmDocumentService.createRevision(initialDocument.id, payload);
      } else if (mode === 'edit' && initialDocument) {
        saved = await crmDocumentService.update(initialDocument.id, payload);
      } else {
        saved = await crmDocumentService.create(payload);
      }

      onSaved(saved);
      onClose();
    } catch (err: any) {
      setUploadingFile(false);
      setError(
        err?.response?.data?.error || err?.message || 'Failed to save document.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden my-8">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/90">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              {mode === 'revision' ? (
                <GitBranch className="w-4 h-4" />
              ) : (
                <FileText className="w-4 h-4" />
              )}
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-100">
                {mode === 'revision'
                  ? `Upload New Revision (${initialDocument?.documentNumber})`
                  : mode === 'edit'
                    ? `Edit Document (${initialDocument?.documentNumber})`
                    : 'Add CRM Documentation'}
              </h2>
              <p className="text-[11px] text-slate-400">
                {mode === 'revision'
                  ? `Supersedes v${initialDocument?.version} and preserves full version history.`
                  : 'Attach contractual agreements, NDAs, Terms & Conditions, MSAs, SLAs, or POPIA DPAs.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Core Identity */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-8">
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Document Title <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Mutual NDA — Apex Structural Holdings"
                className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="sm:col-span-4">
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Version
              </label>
              <input
                type="text"
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                placeholder="1.0"
                className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-100 font-mono focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="sm:col-span-6">
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Document Type
              </label>
              <select
                value={documentType}
                onChange={(e) => setDocumentType(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
              >
                {documentTypeOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {formatDocumentType(opt)}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-6">
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Lifecycle Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
              >
                {statusOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {formatDocumentStatus(opt)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Account & Deal Linkage */}
          <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider">
                CRM Association
              </span>
              {loadingEntities && (
                <span className="text-[10px] text-slate-500 flex items-center gap-1">
                  <Loader2 className="w-3 h-3 animate-spin" /> Loading Accounts &amp; Deals...
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Client Account</label>
                <select
                  value={accountId}
                  disabled={lockContext && Boolean(defaultAccountId)}
                  onChange={(e) => {
                    setAccountId(e.target.value);
                    if (dealId) {
                      const d = deals.find((item) => item.id === dealId);
                      if (d?.accountId && e.target.value && d.accountId !== e.target.value) {
                        setDealId('');
                      }
                    }
                  }}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 disabled:opacity-60 focus:outline-none focus:border-indigo-500"
                >
                  <option value="">— No Account Linked —</option>
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.accountName}
                      {acc.accountNumber ? ` (${acc.accountNumber})` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Deal (Optional — rolls up to Account)
                </label>
                <select
                  value={dealId}
                  disabled={lockContext && Boolean(defaultDealId)}
                  onChange={(e) => handleDealChange(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 disabled:opacity-60 focus:outline-none focus:border-indigo-500"
                >
                  <option value="">— Account-Level Agreement —</option>
                  {filteredDeals.map((deal) => (
                    <option key={deal.id} value={deal.id}>
                      {deal.dealName}
                      {deal.dealNumber ? ` (${deal.dealNumber})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Attachment Source: File Upload vs External Link */}
          <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider">
                Document Source
              </span>
              <div className="inline-flex rounded-lg bg-slate-900 p-0.5 border border-slate-800">
                <button
                  type="button"
                  onClick={() => setSourceTab('upload')}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-[11px] font-semibold transition-all ${
                    sourceTab === 'upload'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Upload className="w-3 h-3" /> File Upload
                </button>
                <button
                  type="button"
                  onClick={() => setSourceTab('external')}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-[11px] font-semibold transition-all ${
                    sourceTab === 'external'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <LinkIcon className="w-3 h-3" /> External URL
                </button>
              </div>
            </div>

            {sourceTab === 'upload' ? (
              <div className="space-y-2">
                <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-700 hover:border-indigo-500/60 rounded-xl p-5 cursor-pointer bg-slate-900/50 transition-colors">
                  <Upload className="w-6 h-6 text-indigo-400 mb-1.5" />
                  <span className="text-xs font-medium text-slate-200">
                    {selectedFile
                      ? selectedFile.name
                      : existingFileName && mode !== 'create'
                        ? `Current file: ${existingFileName} (click to replace)`
                        : 'Click to upload PDF, DOCX, PNG, or JPG (max 25 MB)'}
                  </span>
                  <span className="text-[11px] text-slate-500 mt-0.5">
                    {selectedFile
                      ? `${formatFileSize(selectedFile.size)} · Ready to upload`
                      : 'Stored securely in tenant-isolated object storage'}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg,.xlsx,.pptx"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null;
                      setSelectedFile(file);
                      if (file && !title.trim()) {
                        setTitle(file.name.replace(/\.[^.]+$/, ''));
                      }
                    }}
                  />
                </label>
                {selectedFile && (
                  <div className="flex items-center gap-2 text-[11px] text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Selected: {selectedFile.name}</span>
                  </div>
                )}
              </div>
            ) : (
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Document Link (Google Drive, SharePoint, DocuSign, PandaDoc, etc.)
                </label>
                <input
                  type="url"
                  value={externalUrl}
                  onChange={(e) => setExternalUrl(e.target.value)}
                  placeholder="https://drive.google.com/file/d/..."
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                />
              </div>
            )}
          </div>

          {/* Dates */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Effective Date
              </label>
              <input
                type="date"
                value={effectiveDate}
                onChange={(e) => setEffectiveDate(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Expiry / Renewal Date
              </label>
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Signed Date
              </label>
              <input
                type="date"
                value={signedDate}
                onChange={(e) => setSignedDate(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Signatories */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Client Signatory Name
              </label>
              <input
                type="text"
                value={signatoryName}
                onChange={(e) => setSignatoryName(e.target.value)}
                placeholder="e.g., Naledi Dlamini"
                className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Client Signatory Email
              </label>
              <input
                type="email"
                value={signatoryEmail}
                onChange={(e) => setSignatoryEmail(e.target.value)}
                placeholder="signatory@client.co.za"
                className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Internal Signatory
              </label>
              <input
                type="text"
                value={internalSignatory}
                onChange={(e) => setInternalSignatory(e.target.value)}
                placeholder="e.g., Managing Director"
                className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
              Notes &amp; Key Terms Summary
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Key renewal notice period, liability cap, special clauses, or revision notes..."
              className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
            />
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 transition-all shadow-lg shadow-indigo-600/20"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {uploadingFile
                ? 'Uploading file...'
                : saving
                  ? 'Saving...'
                  : mode === 'revision'
                    ? 'Publish New Revision'
                    : mode === 'edit'
                      ? 'Save Changes'
                      : 'Save Document'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default DocumentModal;
