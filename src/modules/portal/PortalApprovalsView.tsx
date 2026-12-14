import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  XCircle,
  Clock,
  FileSignature,
  AlertTriangle,
  CalendarClock,
  ShieldCheck,
  Loader2,
  X,
  ReceiptText,
  GitPullRequest,
} from 'lucide-react';
import {
  portalApi,
  formatZar,
  PortalQuote,
  PortalChangeRequest,
} from './portalApi';

interface PortalApprovalsViewProps {
  projectId: string | null;
  defaultSignerName: string;
}

type ApprovalTarget =
  | { kind: 'quote'; item: PortalQuote; decision: 'approved' | 'rejected' }
  | { kind: 'changeRequest'; item: PortalChangeRequest; decision: 'approved' | 'rejected' };

export const PortalApprovalsView: React.FC<PortalApprovalsViewProps> = ({
  projectId,
  defaultSignerName,
}) => {
  const queryClient = useQueryClient();
  const [modalTarget, setModalTarget] = useState<ApprovalTarget | null>(null);
  const [signerName, setSignerName] = useState(defaultSignerName);
  const [comment, setComment] = useState('');
  const [modalTimestamp, setModalTimestamp] = useState<string>('');
  const [lastAuditReceipt, setLastAuditReceipt] = useState<{
    title: string;
    decision: string;
    signerName: string;
    signedAt: string;
    ipAddress: string;
    popiaAuditLogId: string;
    auditTrailEntryId: string;
  } | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['portal', 'approvals', projectId],
    queryFn: () => portalApi.getApprovals(projectId),
  });

  const decisionMutation = useMutation({
    mutationFn: async (vars: {
      target: ApprovalTarget;
      signerName: string;
      comment: string;
    }) => {
      if (vars.target.kind === 'quote') {
        return portalApi.decideQuote(vars.target.item.id, {
          decision: vars.target.decision,
          signerName: vars.signerName,
          comment: vars.comment || undefined,
        });
      }
      return portalApi.decideChangeRequest(vars.target.item.id, {
        decision: vars.target.decision,
        signerName: vars.signerName,
        comment: vars.comment || undefined,
      });
    },
    onSuccess: (res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['portal', 'approvals'] });
      queryClient.invalidateQueries({ queryKey: ['portal', 'overview'] });
      setLastAuditReceipt({
        title:
          vars.target.kind === 'quote'
            ? `${vars.target.item.quoteNumber} — ${vars.target.item.title}`
            : vars.target.item.title,
        decision: vars.target.decision,
        signerName: res.audit?.signerName || vars.signerName,
        signedAt: res.audit?.signedAt || new Date().toISOString(),
        ipAddress: res.audit?.ipAddress || 'Captured server-side',
        popiaAuditLogId: res.audit?.popiaAuditLogId || '',
        auditTrailEntryId: res.audit?.auditTrailEntryId || '',
      });
      setModalTarget(null);
      setComment('');
    },
  });

  const openSignOffModal = (target: ApprovalTarget) => {
    setSignerName(defaultSignerName || '');
    setComment('');
    setModalTimestamp(new Date().toISOString());
    setModalTarget(target);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-400 gap-2 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-indigo-400" /> Loading Quotes &amp; Client Change Requests...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
        Unable to load pending approvals. Please refresh and try again.
      </div>
    );
  }

  const { quotes, changeRequests } = data;

  return (
    <div className="space-y-6">
      {/* Immutable Sign-Off Confirmation Banner */}
      {lastAuditReceipt && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-emerald-300 text-sm">
              <ShieldCheck className="w-4 h-4" /> Immutable Sign-Off Recorded ({lastAuditReceipt.decision.toUpperCase()})
            </div>
            <div>
              <strong>{lastAuditReceipt.title}</strong> signed by{' '}
              <strong>{lastAuditReceipt.signerName}</strong> at{' '}
              {new Date(lastAuditReceipt.signedAt).toLocaleString('en-ZA')} (IP:{' '}
              {lastAuditReceipt.ipAddress})
            </div>
            <div className="font-mono text-[11px] text-emerald-300/80">
              POPIA Audit ID: {lastAuditReceipt.popiaAuditLogId.slice(0, 12)}… · Trail ID:{' '}
              {lastAuditReceipt.auditTrailEntryId.slice(0, 12)}…
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLastAuditReceipt(null)}
            className="text-emerald-300 hover:text-white self-start sm:self-center"
            aria-label="Dismiss receipt"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Client Change Requests */}
      <section className="rounded-2xl bg-slate-900/70 border border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <GitPullRequest className="w-4 h-4 text-amber-400" />
            <div>
              <h2 className="text-sm font-semibold text-white">Client Change Requests</h2>
              <p className="text-xs text-slate-400">
                Scope variations with cost &amp; schedule impact requiring client sign-off
              </p>
            </div>
          </div>
          <span className="text-xs font-mono text-slate-400">
            {changeRequests.filter((c) => c.status === 'pending').length} pending
          </span>
        </div>

        {changeRequests.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No change requests found for the selected project.
          </div>
        ) : (
          <div className="divide-y divide-slate-800/80">
            {changeRequests.map((cr) => {
              const isPending = cr.status === 'pending';
              return (
                <div key={cr.id} className="p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-bold text-white">{cr.title}</h3>
                        <span
                          className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full uppercase ${
                            cr.status === 'approved'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : cr.status === 'rejected'
                              ? 'bg-rose-500/15 text-rose-300'
                              : 'bg-amber-500/15 text-amber-300'
                          }`}
                        >
                          {cr.status}
                        </span>
                        {cr.project && (
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                            {cr.project.title}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line">
                        {cr.description}
                      </p>
                    </div>

                    <div className="flex sm:flex-col gap-2 shrink-0">
                      <div className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-right">
                        <div className="text-[10px] uppercase tracking-wider text-slate-500">
                          Cost Impact (ZAR)
                        </div>
                        <div
                          className={`text-sm font-bold font-mono ${
                            cr.costImpact > 0 ? 'text-amber-300' : 'text-emerald-300'
                          }`}
                        >
                          {cr.costImpact >= 0 ? '+' : ''}
                          {formatZar(cr.costImpact)}
                        </div>
                      </div>
                      <div className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-right">
                        <div className="text-[10px] uppercase tracking-wider text-slate-500 flex items-center justify-end gap-1">
                          <CalendarClock className="w-3 h-3" /> Schedule Impact
                        </div>
                        <div className="text-sm font-bold font-mono text-white">
                          {cr.scheduleDaysImpact >= 0 ? '+' : ''}
                          {cr.scheduleDaysImpact} day(s)
                        </div>
                      </div>
                    </div>
                  </div>

                  {cr.clientNotes && (
                    <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 text-[11px] text-slate-400 font-mono whitespace-pre-line">
                      {cr.clientNotes}
                    </div>
                  )}

                  {isPending && (
                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          openSignOffModal({
                            kind: 'changeRequest',
                            item: cr,
                            decision: 'approved',
                          })
                        }
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white flex items-center gap-1.5 transition"
                      >
                        <FileSignature className="w-3.5 h-3.5" /> Approve &amp; Sign Off
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          openSignOffModal({
                            kind: 'changeRequest',
                            item: cr,
                            decision: 'rejected',
                          })
                        }
                        className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-rose-600/20 hover:text-rose-300 border border-slate-700 text-xs font-semibold text-slate-300 flex items-center gap-1.5 transition"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Decline
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Quote Proposals with 15% SARS VAT Breakdown */}
      <section className="rounded-2xl bg-slate-900/70 border border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ReceiptText className="w-4 h-4 text-indigo-400" />
            <div>
              <h2 className="text-sm font-semibold text-white">Commercial Quote Proposals</h2>
              <p className="text-xs text-slate-400">
                Itemized proposals with SARS 15% VAT breakdown
              </p>
            </div>
          </div>
          <span className="text-xs font-mono text-slate-400">
            {quotes.filter((q) => q.status === 'presented' || q.status === 'draft').length} awaiting review
          </span>
        </div>

        {quotes.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No quote proposals found for the selected project.
          </div>
        ) : (
          <div className="divide-y divide-slate-800/80">
            {quotes.map((q) => {
              const canDecide = q.status === 'presented' || q.status === 'draft';
              return (
                <div key={q.id} className="p-5 space-y-4">
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300">
                          {q.quoteNumber}
                        </span>
                        <h3 className="text-sm font-bold text-white">{q.title}</h3>
                        <span
                          className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full uppercase ${
                            q.status === 'approved' || q.status === 'converted'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : q.status === 'rejected'
                              ? 'bg-rose-500/15 text-rose-300'
                              : 'bg-amber-500/15 text-amber-300'
                          }`}
                        >
                          {q.status}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 flex items-center gap-3 flex-wrap">
                        {q.project && <span>Project: {q.project.title}</span>}
                        {q.validUntil && (
                          <span className="flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" /> Valid until{' '}
                            {new Date(q.validUntil).toLocaleDateString('en-ZA')}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* SARS 15% VAT Breakdown Box */}
                    <div className="w-full md:w-72 rounded-xl bg-slate-950 border border-slate-800 p-3.5 text-xs space-y-1.5 shrink-0">
                      <div className="flex justify-between text-slate-400">
                        <span>Subtotal (Excl. VAT)</span>
                        <span className="font-mono text-slate-200">
                          {formatZar(q.subtotalExclVat)}
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-400">
                        <span>SARS VAT ({Math.round((q.vatRate || 0.15) * 100)}%)</span>
                        <span className="font-mono text-slate-200">
                          {formatZar(q.vatAmount)}
                        </span>
                      </div>
                      <div className="flex justify-between font-bold text-white border-t border-slate-800 pt-1.5 text-sm">
                        <span>Total (Incl. VAT)</span>
                        <span className="font-mono text-indigo-300">
                          {formatZar(q.totalInclVat)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {q.lineItems.length > 0 && (
                    <div className="overflow-x-auto rounded-xl border border-slate-800">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px]">
                          <tr>
                            <th className="px-3 py-2">Line Item</th>
                            <th className="px-3 py-2 text-right">Qty</th>
                            <th className="px-3 py-2 text-right">Unit Price</th>
                            <th className="px-3 py-2 text-right">Line Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/70">
                          {q.lineItems.map((li) => (
                            <tr key={li.id}>
                              <td className="px-3 py-2">
                                <div className="font-medium text-slate-200">{li.name}</div>
                                {li.description && (
                                  <div className="text-[11px] text-slate-500">
                                    {li.description}
                                  </div>
                                )}
                              </td>
                              <td className="px-3 py-2 text-right font-mono text-slate-300">
                                {li.quantity}
                              </td>
                              <td className="px-3 py-2 text-right font-mono text-slate-300">
                                {formatZar(li.unitPrice)}
                              </td>
                              <td className="px-3 py-2 text-right font-mono font-semibold text-white">
                                {formatZar(li.lineTotal)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {canDecide && (
                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          openSignOffModal({
                            kind: 'quote',
                            item: q,
                            decision: 'approved',
                          })
                        }
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white flex items-center gap-1.5 transition"
                      >
                        <FileSignature className="w-3.5 h-3.5" /> Approve &amp; Sign Off
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          openSignOffModal({
                            kind: 'quote',
                            item: q,
                            decision: 'rejected',
                          })
                        }
                        className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-rose-600/20 hover:text-rose-300 border border-slate-700 text-xs font-semibold text-slate-300 flex items-center gap-1.5 transition"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Decline Quote
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 1-Click Approve & Sign Off Modal */}
      {modalTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                {modalTarget.decision === 'approved' ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-rose-400" />
                )}
                <h3 className="text-sm font-bold text-white">
                  {modalTarget.decision === 'approved'
                    ? 'Approve & Sign Off'
                    : 'Decline & Record Reason'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalTarget(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!signerName.trim()) return;
                decisionMutation.mutate({
                  target: modalTarget,
                  signerName: signerName.trim(),
                  comment: comment.trim(),
                });
              }}
              className="p-5 space-y-4"
            >
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1 text-xs">
                <div className="text-slate-400">
                  {modalTarget.kind === 'quote' ? 'Quote Proposal' : 'Client Change Request'}
                </div>
                <div className="text-sm font-bold text-white">
                  {modalTarget.kind === 'quote'
                    ? `${modalTarget.item.quoteNumber} — ${modalTarget.item.title}`
                    : modalTarget.item.title}
                </div>
                {modalTarget.kind === 'quote' ? (
                  <div className="text-indigo-300 font-mono font-semibold">
                    Total Incl. 15% VAT: {formatZar(modalTarget.item.totalInclVat)}
                  </div>
                ) : (
                  <div className="text-amber-300 font-mono font-semibold">
                    Impact: {formatZar(modalTarget.item.costImpact)} ·{' '}
                    {modalTarget.item.scheduleDaysImpact} day(s)
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="signer-full-name"
                  className="block text-xs font-semibold text-slate-300"
                >
                  Authorized Signer Full Name *
                </label>
                <input
                  id="signer-full-name"
                  type="text"
                  required
                  minLength={2}
                  value={signerName}
                  onChange={(e) => setSignerName(e.target.value)}
                  placeholder="e.g. Thabo Mokoena"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="signer-comment"
                  className="block text-xs font-semibold text-slate-300"
                >
                  Optional Comment / Reference Note
                </label>
                <textarea
                  id="signer-comment"
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Optional approval conditions, PO number, or feedback..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-[11px] text-indigo-200 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5" /> Cryptographic POPIA &amp; Audit Trail Capture
                </div>
                <p className="text-indigo-200/80">
                  Timestamp ({new Date(modalTimestamp).toLocaleString('en-ZA')}), your full name,
                  client IP address, and decision will be hash-chained into{' '}
                  <span className="font-mono">PopiaAuditLog</span> and{' '}
                  <span className="font-mono">AuditTrailEntry</span>.
                </p>
              </div>

              {decisionMutation.isError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
                  {(decisionMutation.error as any)?.response?.data?.error ||
                    'Failed to submit sign-off. Please try again.'}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalTarget(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={decisionMutation.isPending || signerName.trim().length < 2}
                  className={`px-4 py-2 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 disabled:opacity-60 ${
                    modalTarget.decision === 'approved'
                      ? 'bg-emerald-600 hover:bg-emerald-500'
                      : 'bg-rose-600 hover:bg-rose-500'
                  }`}
                >
                  {decisionMutation.isPending ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" /> Recording Sign-Off...
                    </>
                  ) : modalTarget.decision === 'approved' ? (
                    <>
                      <FileSignature className="w-3.5 h-3.5" /> Confirm Approve &amp; Sign Off
                    </>
                  ) : (
                    <>
                      <XCircle className="w-3.5 h-3.5" /> Confirm Decline
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
