import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  FileSpreadsheet,
  Plus,
  Search,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { Quote, QuoteStatus } from '../../types';
import { LineItemEditor, type LineItemEditorProps } from './lineItems/LineItemEditor';
import {
  bankersRound2,
  formatSaQuoteCurrency,
  listQuotes,
  saveQuote,
  todayIsoDate,
} from './services/billingService';

export type QuoteBuilderProps = LineItemEditorProps;

function formatStatusLabel(status: string): string {
  return status
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function isQuoteExpired(quote: Quote): boolean {
  const normalized = String(quote.status || '').toLowerCase();
  if (
    normalized === 'approved' ||
    normalized === 'invoiced' ||
    normalized === 'converted' ||
    normalized === 'rejected'
  ) {
    return false;
  }
  if (!quote.validUntil) return false;
  return quote.validUntil.slice(0, 10) < todayIsoDate();
}

function getStatusPillClass(status: string): string {
  const normalized = String(status || '').toLowerCase();
  switch (normalized) {
    case 'draft':
      return 'bg-slate-800 text-slate-300 border-slate-700';
    case 'presented':
      return 'bg-sky-500/15 text-sky-300 border-sky-500/30';
    case 'approved':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
    case 'invoiced':
    case 'converted':
      return 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30';
    case 'rejected':
      return 'bg-rose-500/15 text-rose-300 border-rose-500/30';
    default:
      return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
  }
}

export const QuoteBuilder: React.FC<QuoteBuilderProps> = (props) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { id: routeQuoteId } = useParams<{ id?: string }>();
  const { user } = useAuth();
  const tenantId = user?.tenantId || props.initialQuote?.tenantId || 'tenant-default';
  const { getPicklistValues, canPerformModuleAction } = useSettings();
  const quoteStatusOptions = getPicklistValues('quotes', 'status');

  const isEmbedded = Boolean(
    props.initialQuote ||
    props.onCancel ||
    props.onSaveQuote ||
    props.readOnly ||
    props.attachedEntityId ||
    props.defaultAccountId ||
    props.defaultDealId ||
    props.defaultProjectId
  );

  const isNewRoute = location.pathname.endsWith('/quotes/new');
  const isEditorView = isEmbedded || isNewRoute || Boolean(routeQuoteId);

  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [loadingList, setLoadingList] = useState<boolean>(!isEditorView);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [updatingQuoteId, setUpdatingQuoteId] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  const showBanner = useCallback((msg: string) => {
    setBannerMsg(msg);
    setTimeout(() => setBannerMsg(null), 3000);
  }, []);

  const loadQuotesList = useCallback(async () => {
    setLoadingList(true);
    try {
      const list = await listQuotes(tenantId);
      const sorted = [...list].sort((a, b) => {
        const aTime = new Date(a.updatedAt || a.createdAt || 0).getTime();
        const bTime = new Date(b.updatedAt || b.createdAt || 0).getTime();
        return bTime - aTime;
      });
      setQuotes(sorted);
    } finally {
      setLoadingList(false);
    }
  }, [tenantId]);

  useEffect(() => {
    if (!isEditorView) {
      void loadQuotesList();
    }
  }, [isEditorView, loadQuotesList]);

  const handleInlineStatusChange = async (quote: Quote, nextStatus: QuoteStatus) => {
    if (quote.status === nextStatus) return;
    setUpdatingQuoteId(quote.id);
    const updatedPayload: Quote = {
      ...quote,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    };

    setQuotes((prev) =>
      prev.map((q) => (q.id === quote.id ? updatedPayload : q))
    );

    try {
      const saved = await saveQuote(updatedPayload);
      setQuotes((prev) =>
        prev.map((q) => (q.id === saved.id ? saved : q))
      );
      showBanner(
        `Updated ${quote.quoteNumber} status to ${formatStatusLabel(nextStatus)}.`
      );
    } catch (err) {
      console.error('Error updating quote status:', err);
      setQuotes((prev) =>
        prev.map((q) => (q.id === quote.id ? quote : q))
      );
    } finally {
      setUpdatingQuoteId(null);
    }
  };

  const summary = useMemo(() => {
    let totalQuoted = 0;
    let pendingPresented = 0;
    let approvedInvoiced = 0;

    for (const q of quotes) {
      const amount = Number(q.totalInclVat ?? q.grandTotal ?? 0);
      const normalized = String(q.status || '').toLowerCase();

      if (normalized !== 'rejected') {
        totalQuoted = bankersRound2(totalQuoted + amount);
      }
      if (normalized === 'draft' || normalized === 'presented') {
        pendingPresented = bankersRound2(pendingPresented + amount);
      }
      if (
        normalized === 'approved' ||
        normalized === 'invoiced' ||
        normalized === 'converted'
      ) {
        approvedInvoiced = bankersRound2(approvedInvoiced + amount);
      }
    }

    return { totalQuoted, pendingPresented, approvedInvoiced };
  }, [quotes]);

  const filteredQuotes = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return quotes.filter((q) => {
      const matchesSearch =
        !query ||
        (q.quoteNumber || '').toLowerCase().includes(query) ||
        (q.title || '').toLowerCase().includes(query) ||
        (q.clientDetails?.clientName || '').toLowerCase().includes(query) ||
        (q.clientDetails?.contactName || '').toLowerCase().includes(query);

      if (!matchesSearch) return false;
      if (statusFilter === 'EXPIRED') return isQuoteExpired(q);
      if (statusFilter !== 'ALL') {
        return String(q.status || '').toLowerCase() === statusFilter.toLowerCase();
      }
      return true;
    });
  }, [quotes, searchQuery, statusFilter]);

  if (isEditorView) {
    return (
      <LineItemEditor
        key={!isEmbedded ? routeQuoteId || 'new' : undefined}
        {...props}
        onBack={!isEmbedded ? () => navigate('/catalog/quotes') : undefined}
      />
    );
  }

  return (
    <div className="space-y-5 max-w-6xl mx-auto pb-12 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-lg font-bold text-slate-100 flex items-center gap-2">
          <FileSpreadsheet className="w-5 h-5 text-indigo-400" />
          Quotes
        </h1>

        <div className="flex flex-wrap items-center gap-2">
          {canPerformModuleAction('quotes', 'create') && (
            <button
              type="button"
              onClick={() => navigate('/catalog/quotes/new')}
              className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 flex items-center gap-1.5 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Quote</span>
            </button>
          )}
        </div>
      </div>

      {bannerMsg && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{bannerMsg}</span>
        </div>
      )}

      {/* Summary Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 flex items-center justify-between">
          <span className="text-xs text-slate-400">Total Quoted</span>
          <span className="text-sm font-bold font-mono text-slate-100">
            {formatSaQuoteCurrency(summary.totalQuoted, 'ZAR')}
          </span>
        </div>
        <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 flex items-center justify-between">
          <span className="text-xs text-slate-400">Pending / Presented</span>
          <span className="text-sm font-bold font-mono text-sky-300">
            {formatSaQuoteCurrency(summary.pendingPresented, 'ZAR')}
          </span>
        </div>
        <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 flex items-center justify-between">
          <span className="text-xs text-slate-400">Approved &amp; Invoiced</span>
          <span className="text-sm font-bold font-mono text-emerald-400">
            {formatSaQuoteCurrency(summary.approvedInvoiced, 'ZAR')}
          </span>
        </div>
      </div>

      {/* Search & Status Filter */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search quotes by number, title, or client..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-100 text-xs focus:outline-none focus:border-indigo-500"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-200 text-xs"
        >
          <option value="ALL">All Statuses</option>
          {quoteStatusOptions.map((st) => (
            <option key={st} value={st}>
              {formatStatusLabel(st)}
            </option>
          ))}
          <option value="EXPIRED">Expired</option>
        </select>
      </div>

      {/* Quotes Table */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/60 text-[11px] font-medium text-slate-400">
                <th className="py-3 px-4">Quote</th>
                <th className="py-3 px-3">Client</th>
                <th className="py-3 px-3">Issued</th>
                <th className="py-3 px-3">Valid Until</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-right">Total</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-xs">
              {loadingList ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    Loading quotes...
                  </td>
                </tr>
              ) : filteredQuotes.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    {quotes.length === 0
                      ? 'No quotes yet. Click "New Quote" to create one.'
                      : 'No quotes match your search or status filter.'}
                  </td>
                </tr>
              ) : (
                filteredQuotes.map((quote) => {
                  const expired = isQuoteExpired(quote);
                  const total = Number(quote.totalInclVat ?? quote.grandTotal ?? 0);
                  const currency = quote.currency || 'ZAR';
                  const statusOptionsForRow = quoteStatusOptions.includes(quote.status)
                    ? quoteStatusOptions
                    : [quote.status, ...quoteStatusOptions];

                  return (
                    <tr
                      key={quote.id}
                      className="hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => navigate(`/catalog/quotes/${quote.id}`)}
                          className="font-mono font-bold text-indigo-300 hover:text-indigo-200 block text-left"
                        >
                          {quote.quoteNumber}
                        </button>
                        {quote.title && (
                          <div className="text-[11px] text-slate-400">
                            {quote.title}
                          </div>
                        )}
                        {quote.linkedInvoiceId && (
                          <button
                            type="button"
                            onClick={() =>
                              navigate(`/catalog/invoices/${quote.linkedInvoiceId}`)
                            }
                            className="mt-0.5 text-[10px] font-mono text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1"
                          >
                            <span>
                              Invoice {quote.linkedInvoiceNumber || quote.linkedInvoiceId}
                            </span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </button>
                        )}
                      </td>

                      <td className="py-3 px-3 text-slate-200">
                        <div>{quote.clientDetails?.clientName || '—'}</div>
                        {quote.clientDetails?.contactName && (
                          <div className="text-[11px] text-slate-400">
                            {quote.clientDetails.contactName}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-3 font-mono text-[11px] text-slate-300">
                        {quote.issueDate?.slice(0, 10) ||
                          quote.createdAt?.slice(0, 10) ||
                          '—'}
                      </td>

                      <td className="py-3 px-3 font-mono text-[11px]">
                        <span
                          className={
                            expired
                              ? 'text-rose-400 font-bold'
                              : 'text-slate-300'
                          }
                        >
                          {quote.validUntil?.slice(0, 10) || '—'}
                        </span>
                      </td>

                      <td className="py-3 px-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <select
                            aria-label={`Status for ${quote.quoteNumber}`}
                            value={quote.status}
                            disabled={updatingQuoteId === quote.id}
                            onChange={(e) =>
                              void handleInlineStatusChange(
                                quote,
                                e.target.value as QuoteStatus
                              )
                            }
                            className={clsx(
                              'px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold border cursor-pointer focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:opacity-60',
                              getStatusPillClass(quote.status)
                            )}
                          >
                            {statusOptionsForRow.map((st) => (
                              <option
                                key={st}
                                value={st}
                                className="bg-slate-900 text-slate-100"
                              >
                                {formatStatusLabel(st)}
                              </option>
                            ))}
                          </select>

                          {expired && (
                            <span className="px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold border bg-rose-500/15 text-rose-300 border-rose-500/30">
                              EXPIRED
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-3 text-right font-mono font-semibold text-slate-100 whitespace-nowrap">
                        {formatSaQuoteCurrency(total, currency)}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => navigate(`/catalog/quotes/${quote.id}`)}
                          className="text-xs text-indigo-300 hover:text-indigo-200 font-medium"
                        >
                          Open
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default QuoteBuilder;
