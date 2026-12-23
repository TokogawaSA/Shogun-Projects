import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileSignature,
  Plus,
  Download,
  ExternalLink,
  Pencil,
  Trash2,
  GitBranch,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Clock,
  ShieldCheck,
  Building2,
  Briefcase,
  Loader2,
  FileText,
} from 'lucide-react';
import { CrmDocumentEntity } from '../../../types/crmEntities';
import {
  crmDocumentService,
  formatDocumentStatus,
  formatDocumentType,
  formatFileSize,
  getExpiryState,
} from '../services/crmDocumentService';
import { DocumentModal } from './DocumentModal';

export interface ContextualDocumentationPanelProps {
  mode: 'account' | 'deal';
  accountId?: string;
  dealId?: string;
  title?: string;
  onCountChange?: (count: number) => void;
}

export function getStatusBadgeClasses(status: string): string {
  switch (status) {
    case 'signed':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
    case 'sent_for_signature':
      return 'bg-sky-500/15 text-sky-300 border-sky-500/30';
    case 'pending_review':
      return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
    case 'expired':
    case 'terminated':
      return 'bg-rose-500/15 text-rose-300 border-rose-500/30';
    case 'superseded':
      return 'bg-slate-800 text-slate-400 border-slate-700';
    default:
      return 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30';
  }
}

export const ContextualDocumentationPanel: React.FC<ContextualDocumentationPanelProps> = ({
  mode,
  accountId,
  dealId,
  title,
  onCountChange,
}) => {
  const [documents, setDocuments] = useState<CrmDocumentEntity[]>([]);
  const [inheritedAccountDocs, setInheritedAccountDocs] = useState<CrmDocumentEntity[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [modalState, setModalState] = useState<{
    isOpen: boolean;
    mode: 'create' | 'edit' | 'revision';
    doc: CrmDocumentEntity | null;
  }>({ isOpen: false, mode: 'create', doc: null });

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setActionError(null);
    try {
      if (mode === 'deal' && dealId) {
        const res = await crmDocumentService.listForDeal(dealId, accountId);
        setDocuments(res.documents);
        setInheritedAccountDocs(res.inheritedAccountDocuments);
        onCountChange?.(res.documents.length + res.inheritedAccountDocuments.length);
      } else if (mode === 'account' && accountId) {
        const list = await crmDocumentService.list({ accountId });
        setDocuments(list);
        setInheritedAccountDocs([]);
        onCountChange?.(list.length);
      } else {
        setDocuments([]);
        setInheritedAccountDocs([]);
        onCountChange?.(0);
      }
    } catch (err: any) {
      setActionError(err?.response?.data?.error || 'Failed to load documentation.');
    } finally {
      setLoading(false);
    }
  }, [mode, accountId, dealId, onCountChange]);

  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);

  const handleDownload = async (doc: CrmDocumentEntity) => {
    try {
      setActionError(null);
      await crmDocumentService.downloadOrOpen(doc);
    } catch (err: any) {
      setActionError(err?.message || 'Unable to open document.');
    }
  };

  const handleDelete = async (doc: CrmDocumentEntity) => {
    if (!window.confirm(`Delete "${doc.title}" (${doc.documentNumber})?`)) return;
    try {
      setActionError(null);
      await crmDocumentService.remove(doc.id);
      await loadDocuments();
    } catch (err: any) {
      setActionError(err?.response?.data?.error || 'Failed to delete document.');
    }
  };

  const filteredDocuments =
    typeFilter === 'all'
      ? documents
      : documents.filter((d) => d.documentType === typeFilter);

  const renderDocumentRow = (doc: CrmDocumentEntity, isInherited = false) => {
    const expiry = getExpiryState(doc);
    const revisions = doc.revisions || [];
    const isExpanded = expandedId === doc.id;
    const hasFile = Boolean(doc.storageKey || doc.fileUrl);

    return (
      <div
        key={doc.id}
        className="p-4 rounded-xl bg-slate-950/60 border border-slate-800/80 hover:border-indigo-500/35 transition-all space-y-3"
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-sky-400 shrink-0 mt-0.5">
              <FileSignature className="w-4 h-4" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-[11px] text-slate-400">
                  {doc.documentNumber}
                </span>
                <span className="text-xs font-semibold text-slate-100 truncate">
                  {doc.title}
                </span>
                <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                  {formatDocumentType(doc.documentType)}
                </span>
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${getStatusBadgeClasses(
                    doc.status
                  )}`}
                >
                  {formatDocumentStatus(doc.status)}
                </span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-900 text-slate-400 border border-slate-800">
                  v{doc.version}
                </span>

                {expiry.isExpired && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30">
                    <AlertTriangle className="w-3 h-3" /> Expired
                  </span>
                )}
                {!expiry.isExpired && expiry.isExpiringSoon && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                    <Clock className="w-3 h-3" /> Expiring in {expiry.daysRemaining}d
                  </span>
                )}

                {isInherited && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-300 border border-purple-500/30">
                    <Building2 className="w-3 h-3" /> Account-Level
                  </span>
                )}

                {mode === 'account' && doc.deal && (
                  <Link
                    to={`/crm/deals/${doc.deal.id}`}
                    className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/25 hover:bg-amber-500/20 transition-colors"
                  >
                    <Briefcase className="w-3 h-3" /> Deal: {doc.deal.dealName}
                  </Link>
                )}
              </div>

              <div className="flex items-center gap-3 flex-wrap text-[11px] text-slate-400">
                {doc.fileName && (
                  <span className="inline-flex items-center gap-1 text-slate-300">
                    <FileText className="w-3 h-3 text-slate-500" />
                    {doc.fileName}
                    {doc.fileSize > 0 && ` (${formatFileSize(doc.fileSize)})`}
                  </span>
                )}
                {doc.effectiveDate && (
                  <span>
                    Effective: {new Date(doc.effectiveDate).toLocaleDateString()}
                  </span>
                )}
                {doc.expiryDate && (
                  <span>
                    Expires: {new Date(doc.expiryDate).toLocaleDateString()}
                  </span>
                )}
                {doc.signatoryName && (
                  <span>
                    Signatory: {doc.signatoryName}
                    {doc.signedDate ? ` (${new Date(doc.signedDate).toLocaleDateString()})` : ''}
                  </span>
                )}
              </div>

              {doc.notes && (
                <p className="text-[11px] text-slate-400 line-clamp-2">{doc.notes}</p>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-1.5 shrink-0">
            {hasFile && (
              <button
                type="button"
                onClick={() => handleDownload(doc)}
                title={doc.storageMode === 'external' ? 'Open external link' : 'Download file'}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-100 transition-colors"
              >
                {doc.storageMode === 'external' ? (
                  <>
                    <ExternalLink className="w-3.5 h-3.5 text-sky-400" /> Open
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5 text-indigo-400" /> Download
                  </>
                )}
              </button>
            )}

            {revisions.length > 0 && (
              <button
                type="button"
                onClick={() => setExpandedId(isExpanded ? null : doc.id)}
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-300"
              >
                {revisions.length} Rev
                {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
            )}

            {!isInherited && (
              <>
                <button
                  type="button"
                  onClick={() => setModalState({ isOpen: true, mode: 'revision', doc })}
                  title="Upload new revision"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-sky-300 hover:bg-slate-800 transition-colors"
                >
                  <GitBranch className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setModalState({ isOpen: true, mode: 'edit', doc })}
                  title="Edit document"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-300 hover:bg-slate-800 transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(doc)}
                  title="Delete document"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Expandable Revision History */}
        {isExpanded && revisions.length > 0 && (
          <div className="pl-12 pt-2 border-t border-slate-800/70 space-y-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Revision History
            </div>
            {revisions.map((rev) => (
              <div
                key={rev.id}
                className="flex items-center justify-between text-[11px] px-3 py-1.5 rounded-lg bg-slate-900/80 border border-slate-800/70"
              >
                <div className="flex items-center gap-2">
                  <span className="font-mono font-semibold text-slate-200">v{rev.version}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-full border ${getStatusBadgeClasses(
                      rev.status
                    )}`}
                  >
                    {formatDocumentStatus(rev.status)}
                  </span>
                  <span className="text-slate-400">
                    {new Date(rev.createdAt).toLocaleDateString()}
                    {rev.uploadedBy?.displayName ? ` · ${rev.uploadedBy.displayName}` : ''}
                  </span>
                </div>
                {(rev.storageKey || rev.fileUrl) && (
                  <button
                    type="button"
                    onClick={() =>
                      crmDocumentService.downloadOrOpen({
                        id: rev.id,
                        storageMode: rev.storageMode,
                        fileUrl: rev.fileUrl,
                        fileName: rev.fileName,
                        title: rev.title,
                      })
                    }
                    className="text-indigo-400 hover:text-indigo-300 font-medium inline-flex items-center gap-1"
                  >
                    <Download className="w-3 h-3" /> Open
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4 animate-fadeIn">
      {/* Primary Section */}
      <div className="bg-slate-900/70 border border-slate-800/90 rounded-2xl p-6 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <FileSignature className="w-4 h-4 text-sky-400" />
              {title || (mode === 'deal' ? 'Deal Documentation' : 'Account Documentation & Agreements')}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {mode === 'account'
                ? 'Contractual agreements, NDAs, Terms & Conditions, and rolled-up Deal documentation.'
                : 'Agreements, SOWs, NDAs, and T&Cs attached directly to this deal.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-indigo-500"
            >
              <option value="all">All Types</option>
              <option value="contractual_agreement">Contractual Agreement</option>
              <option value="nda">NDA</option>
              <option value="terms_and_conditions">Terms &amp; Conditions</option>
              <option value="msa">MSA</option>
              <option value="sla">SLA</option>
              <option value="sow">SOW</option>
              <option value="popia_dpa">POPIA DPA</option>
              <option value="addendum">Addendum</option>
              <option value="other">Other</option>
            </select>
            <button
              type="button"
              onClick={() => setModalState({ isOpen: true, mode: 'create', doc: null })}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl transition-all shadow"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Document
            </button>
          </div>
        </div>

        {actionError && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
            {actionError}
          </div>
        )}

        {loading ? (
          <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
            Loading documentation...
          </div>
        ) : filteredDocuments.length === 0 ? (
          <div className="py-10 text-center border border-dashed border-slate-800 rounded-xl space-y-2">
            <FileSignature className="w-8 h-8 text-slate-600 mx-auto" />
            <p className="text-xs text-slate-300 font-medium">
              No documentation attached yet.
            </p>
            <p className="text-[11px] text-slate-500">
              Upload a contractual agreement, NDA, Terms &amp; Conditions, or link an external document.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredDocuments.map((doc) => renderDocumentRow(doc, false))}
          </div>
        )}
      </div>

      {/* Deal Mode: Inherited Account-Level Agreements */}
      {mode === 'deal' && accountId && (
        <div className="bg-slate-900/60 border border-purple-500/20 rounded-2xl p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
            <div>
              <h4 className="text-xs font-semibold text-slate-100 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-purple-400" />
                Inherited Account-Level Agreements
              </h4>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Active Master NDAs, MSAs, and standard Terms &amp; Conditions governing this deal&apos;s parent Account.
              </p>
            </div>
            <Link
              to={`/crm/accounts/${accountId}`}
              className="text-[11px] font-semibold text-purple-300 hover:text-purple-200 inline-flex items-center gap-1"
            >
              View Account <ExternalLink className="w-3 h-3" />
            </Link>
          </div>

          {inheritedAccountDocs.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500 border border-dashed border-slate-800 rounded-xl">
              No Account-level agreements (e.g. Master NDA or MSA) are currently on file for this client.
            </div>
          ) : (
            <div className="space-y-2.5">
              {inheritedAccountDocs.map((doc) => renderDocumentRow(doc, true))}
            </div>
          )}
        </div>
      )}

      <DocumentModal
        isOpen={modalState.isOpen}
        mode={modalState.mode}
        initialDocument={modalState.doc}
        defaultAccountId={accountId}
        defaultDealId={mode === 'deal' ? dealId : undefined}
        lockContext={mode === 'deal'}
        onClose={() => setModalState({ isOpen: false, mode: 'create', doc: null })}
        onSaved={() => {
          void loadDocuments();
        }}
      />
    </div>
  );
};

export default ContextualDocumentationPanel;
