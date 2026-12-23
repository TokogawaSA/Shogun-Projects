import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageCircle, Check, CheckCheck, Clock, AlertCircle, Loader2 } from 'lucide-react';
import { api } from '../services/api';

export interface SendViaWhatsAppButtonProps {
  entityType: 'ClientChangeRequest' | 'Quote' | 'TaxInvoice' | 'ProjectMilestone';
  entityId: string;
  contactId?: string | null;
  accountId?: string | null;
  recipientPhone?: string | null;
  title?: string;
  summaryText?: string;
  className?: string;
  onSent?: () => void;
}

interface WhatsAppStatusLog {
  id: string;
  waMessageId: string;
  deliveryStatus: 'QUEUED' | 'SENT' | 'DELIVERED' | 'READ' | 'FAILED' | string;
  updatedAt: string;
}

export const SendViaWhatsAppButton: React.FC<SendViaWhatsAppButtonProps> = ({
  entityType,
  entityId,
  contactId,
  accountId,
  recipientPhone,
  title,
  summaryText,
  className = '',
  onSent,
}) => {
  const queryClient = useQueryClient();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: statusData } = useQuery({
    queryKey: ['whatsapp', 'status', entityType, entityId],
    queryFn: () =>
      api
        .get<{ latest: WhatsAppStatusLog | null; history: WhatsAppStatusLog[] }>(
          `/v1/whatsapp/status/${entityType}/${entityId}`
        )
        .then((r) => r.data),
    enabled: Boolean(entityId),
    refetchInterval: (query) => {
      const status = query.state.data?.latest?.deliveryStatus;
      if (!status || status === 'READ' || status === 'FAILED') {
        return false;
      }
      return 15_000;
    },
  });

  const sendMutation = useMutation({
    mutationFn: async () => {
      if (!contactId) {
        throw new Error('Link a client Contact before sending via WhatsApp.');
      }
      const res = await api.post('/v1/whatsapp/send', {
        contactId,
        accountId: accountId || undefined,
        recipientPhone: recipientPhone || undefined,
        entityType,
        entityId,
        title,
        summaryText,
      });
      return res.data;
    },
    onSuccess: () => {
      setErrorMsg(null);
      queryClient.invalidateQueries({
        queryKey: ['whatsapp', 'status', entityType, entityId],
      });
      onSent?.();
    },
    onError: (err: any) => {
      setErrorMsg(
        err?.response?.data?.error || err?.message || 'Failed to send via WhatsApp.'
      );
    },
  });

  const latestStatus = statusData?.latest?.deliveryStatus;

  const renderStatusBadge = () => {
    if (!latestStatus) return null;

    if (latestStatus === 'READ') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-500/30 text-sky-300 text-[10px] font-semibold">
          <CheckCheck className="w-3 h-3" /> Read
        </span>
      );
    }
    if (latestStatus === 'DELIVERED') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-semibold">
          <CheckCheck className="w-3 h-3" /> Delivered
        </span>
      );
    }
    if (latestStatus === 'SENT') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-[10px] font-semibold">
          <Check className="w-3 h-3" /> Sent
        </span>
      );
    }
    if (latestStatus === 'FAILED') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-300 text-[10px] font-semibold">
          <AlertCircle className="w-3 h-3" /> Failed
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-semibold">
        <Clock className="w-3 h-3" /> Queued
      </span>
    );
  };

  return (
    <div className={`inline-flex flex-wrap items-center gap-2 ${className}`}>
      <button
        type="button"
        disabled={sendMutation.isPending || !entityId}
        onClick={() => sendMutation.mutate()}
        className="px-3 py-1.5 rounded-xl text-xs font-semibold text-white bg-green-600 hover:bg-green-500 disabled:opacity-50 flex items-center gap-1.5 transition"
        title="Dispatch interactive Approve / Request Changes WhatsApp template (POPIA-gated)"
      >
        {sendMutation.isPending ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <MessageCircle className="w-3.5 h-3.5" />
        )}
        <span>Send via WhatsApp</span>
      </button>

      {renderStatusBadge()}

      {errorMsg && (
        <span className="text-[11px] text-rose-400 flex items-center gap-1">
          <AlertCircle className="w-3 h-3 shrink-0" />
          {errorMsg}
        </span>
      )}
    </div>
  );
};

export default SendViaWhatsAppButton;
