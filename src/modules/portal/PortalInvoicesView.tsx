import React, { useEffect, useState } from 'react';
import DOMPurify from 'dompurify';
import { isAllowedCheckoutRedirectUrl } from '../../utils/urlSecurity';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CreditCard,
  Download,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Smartphone,
  Landmark,
  Zap,
  ExternalLink,
  X,
  ShieldCheck,
} from 'lucide-react';
import {
  portalApi,
  formatZar,
  PortalTaxInvoice,
  PeachPaymentMethod,
} from './portalApi';

interface PortalInvoicesViewProps {
  projectId: string | null;
}

const PAYMENT_RAILS: Array<{
  id: PeachPaymentMethod;
  label: string;
  subtitle: string;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    id: 'PAYSHAP',
    label: 'PayShap',
    subtitle: 'Instant SA interbank clearing',
    icon: Zap,
  },
  {
    id: 'CAPITECPAY',
    label: 'Capitec Pay',
    subtitle: 'Approve in Capitec mobile app',
    icon: Smartphone,
  },
  {
    id: 'PAYBYBANK',
    label: 'PayByBank (Instant EFT)',
    subtitle: 'FNB, Standard Bank, Absa, Nedbank',
    icon: Landmark,
  },
  {
    id: 'CARD',
    label: 'Card',
    subtitle: 'Visa / Mastercard 3DS2 via Peach V2',
    icon: CreditCard,
  },
];

export const PortalInvoicesView: React.FC<PortalInvoicesViewProps> = ({ projectId }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const [payingInvoice, setPayingInvoice] = useState<PortalTaxInvoice | null>(null);
  const [selectedRail, setSelectedRail] = useState<PeachPaymentMethod>('PAYSHAP');
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [paymentBanner, setPaymentBanner] = useState<{
    status: string;
    message: string;
  } | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['portal', 'invoices', projectId],
    queryFn: () => portalApi.getInvoices(projectId),
  });

  // Poll Peach Payments transaction status if shopper returned with ?merchantTransactionId=
  useEffect(() => {
    const txId = searchParams.get('merchantTransactionId');
    if (!txId) return;

    let cancelled = false;
    portalApi
      .getPaymentStatus(txId)
      .then((res) => {
        if (cancelled) return;
        if (res.status === 'SUCCEEDED') {
          setPaymentBanner({
            status: 'SUCCEEDED',
            message: `Payment ${res.merchantTransactionId} (${formatZar(
              res.amount
            )}) confirmed via ${res.paymentMethod || 'Peach Payments V2'}.`,
          });
          queryClient.invalidateQueries({ queryKey: ['portal', 'invoices'] });
          queryClient.invalidateQueries({ queryKey: ['portal', 'overview'] });
        } else {
          setPaymentBanner({
            status: res.status,
            message: `Payment ${res.merchantTransactionId} is currently ${res.status}.`,
          });
        }
        searchParams.delete('merchantTransactionId');
        setSearchParams(searchParams, { replace: true });
      })
      .catch(() => {
        // Non-fatal if transaction is still settling
      });

    return () => {
      cancelled = true;
    };
  }, [searchParams, setSearchParams, queryClient]);

  const checkoutMutation = useMutation({
    mutationFn: async (vars: {
      invoiceId: string;
      method: PeachPaymentMethod;
    }) => {
      return portalApi.createCheckoutSession(vars.invoiceId, {
        defaultPaymentMethod: vars.method,
        shopperResultUrl: `${window.location.origin}/portal/invoices`,
      });
    },
    onSuccess: (session) => {
      setCheckoutError(null);
      if (session.checkoutUrl) {
        if (!isAllowedCheckoutRedirectUrl(session.checkoutUrl)) {
          setCheckoutError('Blocked redirect to untrusted payment checkout domain.');
          return;
        }
        window.location.href = session.checkoutUrl;
      }
    },
    onError: (err: any) => {
      setCheckoutError(
        err?.response?.data?.error ||
          'Unable to initialize Peach Payments V2 checkout session.'
      );
    },
  });

  const handleDownloadSarsPdf = async (invoice: PortalTaxInvoice) => {
    setDownloadingId(invoice.id);
    try {
      const rawHtml = await portalApi.downloadInvoicePdfHtml(invoice.id);
      const safeHtml = DOMPurify.sanitize(rawHtml, {
        WHOLE_DOCUMENT: true,
        ADD_TAGS: ['style', 'meta', 'title', 'head', 'body', 'html'],
      });
      const iframe = document.createElement('iframe');
      iframe.setAttribute('sandbox', 'allow-modals');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      iframe.srcdoc = safeHtml;
      document.body.appendChild(iframe);
      iframe.onload = () => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } finally {
          setTimeout(() => {
            iframe.remove();
          }, 30_000);
        }
      };
    } catch (err: any) {
      setCheckoutError(
        err?.response?.data?.error || 'Failed to download SARS Tax Invoice document.'
      );
    } finally {
      setDownloadingId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-400 gap-2 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-indigo-400" /> Loading SARS Tax Invoices...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
        Unable to load tax invoices. Please refresh or contact billing support.
      </div>
    );
  }

  const invoices = data.invoices || [];

  return (
    <div className="space-y-5">
      {paymentBanner && (
        <div
          className={`p-4 rounded-2xl border flex items-center justify-between gap-3 text-xs ${
            paymentBanner.status === 'SUCCEEDED'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {paymentBanner.status === 'SUCCEEDED' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
            )}
            <span>{paymentBanner.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setPaymentBanner(null)}
            className="hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="rounded-2xl bg-slate-900/70 border border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">
              SARS 15% VAT Tax Invoices &amp; Peach Payments V2
            </h2>
            <p className="text-xs text-slate-400">
              Settle ZAR balances via PayShap, Capitec Pay, PayByBank (Instant EFT), or Card
            </p>
          </div>
          <span className="text-xs font-mono text-slate-400">
            {invoices.length} invoice(s)
          </span>
        </div>

        {invoices.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No SARS Tax Invoices have been issued for your account yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-800/80">
            {invoices.map((inv) => {
              const subtotal = Number(inv.subtotalExclVat);
              const vat = Number(inv.vatAmount);
              const total = Number(inv.totalInclVat);
              const paid = Number(inv.amountPaid);
              const balance = Math.max(0, total - paid);
              const isPayable =
                inv.status !== 'PAID' && inv.status !== 'VOID' && balance > 0;

              return (
                <div key={inv.id} className="p-5 space-y-4">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-sm font-bold text-white">
                          {inv.invoiceNumber}
                        </span>
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase ${
                            inv.status === 'PAID'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : inv.status === 'PARTIALLY_PAID'
                              ? 'bg-sky-500/15 text-sky-300'
                              : inv.status === 'VOID'
                              ? 'bg-slate-800 text-slate-500'
                              : 'bg-amber-500/15 text-amber-300'
                          }`}
                        >
                          {inv.status.replace('_', ' ')}
                        </span>
                        {inv.project && (
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                            {inv.project.title}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-400">
                        Issued {new Date(inv.createdAt).toLocaleDateString('en-ZA')} · Due{' '}
                        {new Date(inv.dueDate).toLocaleDateString('en-ZA')}
                      </div>
                    </div>

                    {/* SARS VAT Summary Row */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                      <div className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800">
                        <div className="text-[10px] text-slate-500 uppercase">Excl. VAT</div>
                        <div className="font-mono font-semibold text-slate-200">
                          {formatZar(subtotal)}
                        </div>
                      </div>
                      <div className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800">
                        <div className="text-[10px] text-slate-500 uppercase">15% VAT</div>
                        <div className="font-mono font-semibold text-slate-200">
                          {formatZar(vat)}
                        </div>
                      </div>
                      <div className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800">
                        <div className="text-[10px] text-slate-500 uppercase">Total Incl.</div>
                        <div className="font-mono font-bold text-white">
                          {formatZar(total)}
                        </div>
                      </div>
                      <div className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800">
                        <div className="text-[10px] text-slate-500 uppercase">Balance Due</div>
                        <div
                          className={`font-mono font-bold ${
                            balance > 0 ? 'text-amber-300' : 'text-emerald-400'
                          }`}
                        >
                          {formatZar(balance)}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2.5">
                    {isPayable && (
                      <button
                        type="button"
                        onClick={() => {
                          setCheckoutError(null);
                          setSelectedRail('PAYSHAP');
                          setPayingInvoice(inv);
                        }}
                        className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white flex items-center gap-1.5 transition"
                      >
                        <CreditCard className="w-3.5 h-3.5" /> Pay Now ({formatZar(balance)})
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={downloadingId === inv.id}
                      onClick={() => handleDownloadSarsPdf(inv)}
                      className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5 transition"
                    >
                      {downloadingId === inv.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      Download SARS Tax Invoice PDF
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Peach Payments V2 Payment Rail Selection Modal */}
      {payingInvoice && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white">
                  Settle {payingInvoice.invoiceNumber}
                </h3>
                <p className="text-xs text-slate-400">
                  Choose your South African payment rail via Peach Payments V2
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayingInvoice(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                <span className="text-xs text-slate-400">Amount Payable (ZAR)</span>
                <span className="text-lg font-mono font-bold text-white">
                  {formatZar(
                    Math.max(
                      0,
                      Number(payingInvoice.totalInclVat) - Number(payingInvoice.amountPaid)
                    )
                  )}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                {PAYMENT_RAILS.map((rail) => {
                  const Icon = rail.icon;
                  const active = selectedRail === rail.id;
                  return (
                    <button
                      key={rail.id}
                      type="button"
                      onClick={() => setSelectedRail(rail.id)}
                      className={`p-3.5 rounded-xl border text-left flex items-center gap-3 transition ${
                        active
                          ? 'bg-indigo-600/15 border-indigo-500 text-white'
                          : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                          active
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold">{rail.label}</div>
                        <div className="text-[11px] text-slate-400">{rail.subtitle}</div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {checkoutError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
                  {checkoutError}
                </div>
              )}

              <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                Encrypted Peach Payments V2 Hosted Checkout · Automatic SARS invoice settlement
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setPayingInvoice(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={checkoutMutation.isPending}
                  onClick={() =>
                    checkoutMutation.mutate({
                      invoiceId: payingInvoice.id,
                      method: selectedRail,
                    })
                  }
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-xs font-bold text-white flex items-center gap-1.5"
                >
                  {checkoutMutation.isPending ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" /> Redirecting...
                    </>
                  ) : (
                    <>
                      Proceed to Peach Checkout <ExternalLink className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
