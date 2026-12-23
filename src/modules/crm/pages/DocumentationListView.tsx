import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileSignature,
  Plus,
  Search,
  Download,
  ExternalLink,
  Pencil,
  Trash2,
  GitBranch,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Building2,
  Briefcase,
  Loader2,
  FileText,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { CrmDocumentEntity } from '../../../types/crmEntities';
import {
  crmDocumentService,
  formatDocumentStatus,
  formatDocumentType,
  formatFileSize,
  getExpiryState,
} from '../services/crmDocumentService';
import { DocumentModal } from '../components/DocumentModal';
import { getStatusBadgeClasses } from '../components/ContextualDocumentationPanel';

export const DocumentationListView: React.FC = () => {
  const [documents, setDocuments] = useState<CrmDocumentEntity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [includeSuperseded, setIncludeSuperseded] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [modalState, setModalState] = useState<{
    isOpen: boolean;
    mode: 'create' | 'edit' | 'revision';
    doc: CrmDocumentEntity | null;
  }>({ isOpen: false, mode: 'create', doc: null });

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await crmDocumentService.list({
        documentType: typeFilter !== 'all' ? typeFilter : undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        search: search.trim() || undefined,
        includeSuperseded,
      });
      setDocuments(list);
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to load CRM documentation.');
    } finally {
      setLoading(false);
    }
  }, [typeFilter, statusFilter, search, includeSuperseded]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadDocuments();
    }, 180);
    return () => clearTimeout(timer);
  }, [loadDocuments]);

  const metrics = useMemo(() => {
    let signed = 0;
    let pendingSignature = 0;
    let expiringOrExpired = 0;

    for (const doc of documents) {
      if (doc.status === 'signed') signed += 1;
      if (doc.status === 'sent_for_signature' || doc.status === 'pending_review') {
        pendingSignature += 1;
      }
      const exp = getExpiryState(doc);
      if (exp.isExpired || exp.isExpiringSoon) expiringOrExpired += 1;
    }

    return {
      total: documents.length,
      signed,
      pendingSignature,
      expiringOrExpired,
    };
  }, [documents]);

  const handleDownload = async (doc: CrmDocumentEntity) => {
    try {
      setError(null);
      await crmDocumentService.downloadOrOpen(doc);
    } catch (err: any) {
      setError(err?.message || 'Unable to open document.');
    }
  };

  const handleDelete = async (doc: CrmDocumentEntity) => {
    if (!window.confirm(`Delete "${doc.title}" (${doc.documentNumber})?`)) return;
    try {
      setError(null);
      await crmDocumentService.remove(doc.id);
      await loadDocuments();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to delete document.');
    }
  };

  return (
    <div className="p-6 space-y-6 bg-slate-950 min-h-full text-slate-100 animate-fadeIn">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400">
            <FileSignature className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white">
              CRM Documentation &amp; Agreements
            </h1>
            <p className="text-xs text-slate-400">
              Central repository for contractual agreements, NDAs, Terms &amp; Conditions, MSAs, SLAs, SOWs, and POPIA DPAs across Accounts and Deals.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setModalState({ isOpen: true, mode: 'create', doc: null })}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white shadow-lg shadow-indigo-600/25 transition-all self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Add Document
        </button>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800/90 space-y-1">
          <div className="text-[11px] font-medium text-slate-400 flex items-center justify-between">
            <span>Total Agreements</span>
            <FileText className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-2xl font-bold text-white">{metrics.total}</div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800/90 space-y-1">
          <div className="text-[11px] font-medium text-slate-400 flex items-center justify-between">
            <span>Signed / Active</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-emerald-300">{metrics.signed}</div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800/90 space-y-1">
          <div className="text-[11px] font-medium text-slate-400 flex items-center justify-between">
            <span>Pending Review / Signature</span>
            <Clock className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-amber-300">{metrics.pendingSignature}</div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800/90 space-y-1">
          <div className="text-[11px] font-medium text-slate-400 flex items-center justify-between">
            <span>Expiring Soon / Expired</span>
            <AlertTriangle className="w-4 h-4 text-rose-400" />
          </div>
          <div className="text-2xl font-bold text-rose-300">{metrics.expiringOrExpired}</div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800/90 flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, DOC number, file name, or signatory..."
            className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
          >
            <option value="all">All Document Types</option>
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

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
          >
            <option value="all">All Statuses</option>
            <option value="draft">Draft</option>
            <option value="pending_review">Pending Review</option>
            <option value="sent_for_signature">Sent for Signature</option>
            <option value="signed">Signed / Active</option>
            <option value="expired">Expired</option>
            <option value="superseded">Superseded</option>
            <option value="terminated">Terminated</option>
          </select>

          <label className="inline-flex items-center gap-2 text-xs text-slate-400 cursor-pointer px-2 select-none">
            <input
              type="checkbox"
              checked={includeSuperseded}
              onChange={(e) => setIncludeSuperseded(e.target.checked)}
              className="rounded border-slate-700 bg-slate-950 text-indigo-600 focus:ring-indigo-500"
            />
            Show superseded
          </label>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
          {error}
        </div>
      )}

      {/* Documents Table */}
      <div className="rounded-2xl bg-slate-900/70 border border-slate-800/90 overflow-hidden shadow-xl">
        {loading ? (
          <div className="py-16 flex items-center justify-center gap-2 text-xs text-slate-400">
            <Loader2 className="w-5 h-5 animate-spin text-indigo-400" />
            Loading CRM documentation...
          </div>
        ) : documents.length === 0 ? (
          <div className="py-16 text-center space-y-3">
            <FileSignature className="w-10 h-10 text-slate-600 mx-auto" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-slate-200">No documents found</p>
              <p className="text-xs text-slate-400">
                Add contractual agreements, NDAs, Terms &amp; Conditions, or adjust your filters.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setModalState({ isOpen: true, mode: 'create', doc: null })}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white"
            >
              <Plus className="w-3.5 h-3.5" /> Add First Document
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400 bg-slate-950/60">
                <tr>
                  <th className="py-3 px-4">Document</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Account &amp; Deal</th>
                  <th className="py-3 px-4">Validity &amp; Signatory</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {documents.map((doc) => {
                  const expiry = getExpiryState(doc);
                  const revisions = doc.revisions || [];
                  const isExpanded = expandedId === doc.id;
                  const hasFile = Boolean(doc.storageKey || doc.fileUrl);

                  return (
                    <React.Fragment key={doc.id}>
                      <tr className="hover:bg-slate-800/35 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[11px] text-slate-400">
                                {doc.documentNumber}
                              </span>
                              <span className="font-semibold text-slate-100">{doc.title}</span>
                              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-950 text-slate-400 border border-slate-800">
                                v{doc.version}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400 flex items-center gap-2">
                              {doc.fileName ? (
                                <span>
                                  {doc.fileName}
                                  {doc.fileSize > 0 ? ` · ${formatFileSize(doc.fileSize)}` : ''}
                                </span>
                              ) : doc.fileUrl ? (
                                <span className="truncate max-w-xs">{doc.fileUrl}</span>
                              ) : (
                                <span className="text-slate-500">Metadata only</span>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <span className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-slate-800 text-slate-200 border border-slate-700 whitespace-nowrap">
                            {formatDocumentType(doc.documentType)}
                          </span>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="flex flex-col items-start gap-1">
                            <span
                              className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border whitespace-nowrap ${getStatusBadgeClasses(
                                doc.status
                              )}`}
                            >
                              {formatDocumentStatus(doc.status)}
                            </span>
                            {expiry.isExpired && (
                              <span className="inline-flex items-center gap-1 text-[10px] text-rose-400 font-semibold">
                                <AlertTriangle className="w-3 h-3" /> Expired
                              </span>
                            )}
                            {!expiry.isExpired && expiry.isExpiringSoon && (
                              <span className="inline-flex items-center gap-1 text-[10px] text-amber-400 font-semibold">
                                <Clock className="w-3 h-3" /> {expiry.daysRemaining}d left
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="space-y-1">
                            {doc.account ? (
                              <Link
                                to={`/crm/accounts/${doc.account.id}`}
                                className="flex items-center gap-1.5 text-purple-300 hover:underline font-medium"
                              >
                                <Building2 className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate max-w-[180px]">
                                  {doc.account.accountName}
                                </span>
                              </Link>
                            ) : (
                              <span className="text-slate-500">—</span>
                            )}
                            {doc.deal && (
                              <Link
                                to={`/crm/deals/${doc.deal.id}`}
                                className="flex items-center gap-1.5 text-amber-300 hover:underline text-[11px]"
                              >
                                <Briefcase className="w-3 h-3 shrink-0" />
                                <span className="truncate max-w-[180px]">{doc.deal.dealName}</span>
                              </Link>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 text-[11px] text-slate-300 space-y-0.5">
                          {doc.effectiveDate && (
                            <div>Eff: {new Date(doc.effectiveDate).toLocaleDateString()}</div>
                          )}
                          {doc.expiryDate && (
                            <div className={expiry.isExpired ? 'text-rose-400' : 'text-slate-400'}>
                              Exp: {new Date(doc.expiryDate).toLocaleDateString()}
                            </div>
                          )}
                          {doc.signatoryName && (
                            <div className="text-slate-400 truncate max-w-[160px]">
                              By: {doc.signatoryName}
                            </div>
                          )}
                          {!doc.effectiveDate && !doc.expiryDate && !doc.signatoryName && (
                            <span className="text-slate-500">—</span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            {hasFile && (
                              <button
                                type="button"
                                onClick={() => handleDownload(doc)}
                                title={
                                  doc.storageMode === 'external'
                                    ? 'Open external link'
                                    : 'Download file'
                                }
                                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
                              >
                                {doc.storageMode === 'external' ? (
                                  <ExternalLink className="w-4 h-4 text-sky-400" />
                                ) : (
                                  <Download className="w-4 h-4 text-indigo-400" />
                                )}
                              </button>
                            )}
                            {revisions.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setExpandedId(isExpanded ? null : doc.id)}
                                title="Toggle revision history"
                                className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg text-[10px] bg-slate-800 text-slate-300 hover:text-white"
                              >
                                {revisions.length}
                                {isExpanded ? (
                                  <ChevronUp className="w-3 h-3" />
                                ) : (
                                  <ChevronDown className="w-3 h-3" />
                                )}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setModalState({ isOpen: true, mode: 'revision', doc })
                              }
                              title="Upload new revision"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-sky-300 hover:bg-slate-800 transition-colors"
                            >
                              <GitBranch className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setModalState({ isOpen: true, mode: 'edit', doc })}
                              title="Edit document"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-300 hover:bg-slate-800 transition-colors"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(doc)}
                              title="Delete document"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {isExpanded && revisions.length > 0 && (
                        <tr className="bg-slate-950/60">
                          <td colSpan={6} className="px-6 py-3">
                            <div className="space-y-1.5">
                              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                                Revision History for {doc.documentNumber}
                              </div>
                              {revisions.map((rev) => (
                                <div
                                  key={rev.id}
                                  className="flex items-center justify-between text-[11px] px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800"
                                >
                                  <div className="flex items-center gap-2.5">
                                    <span className="font-mono font-semibold text-slate-200">
                                      v{rev.version}
                                    </span>
                                    <span
                                      className={`text-[10px] px-2 py-0.5 rounded-full border ${getStatusBadgeClasses(
                                        rev.status
                                      )}`}
                                    >
                                      {formatDocumentStatus(rev.status)}
                                    </span>
                                    <span className="text-slate-400">
                                      {new Date(rev.createdAt).toLocaleDateString()}
                                      {rev.uploadedBy?.displayName
                                        ? ` · ${rev.uploadedBy.displayName}`
                                        : ''}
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
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <DocumentModal
        isOpen={modalState.isOpen}
        mode={modalState.mode}
        initialDocument={modalState.doc}
        onClose={() => setModalState({ isOpen: false, mode: 'create', doc: null })}
        onSaved={() => {
          void loadDocuments();
        }}
      />
    </div>
  );
};

export default DocumentationListView;
