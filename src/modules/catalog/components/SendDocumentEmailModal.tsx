import React, { useState, useEffect } from 'react';
import { X, Mail, Send, Loader2, AlertCircle } from 'lucide-react';
import { api } from '../../../services/api';

export interface SendDocumentEmailModalProps {
  isOpen: boolean;
  onClose: () => void;
  documentType: 'quote' | 'invoice';
  documentId: string;
  documentNumber: string;
  documentTitle?: string;
  defaultRecipientEmail?: string;
  clientName?: string;
  totalFormatted?: string;
  onSent?: (updatedStatus?: string) => void;
}

export const SendDocumentEmailModal: React.FC<SendDocumentEmailModalProps> = ({
  isOpen,
  onClose,
  documentType,
  documentId,
  documentNumber,
  documentTitle,
  defaultRecipientEmail = '',
  clientName = '',
  totalFormatted = '',
  onSent,
}) => {
  const [to, setTo] = useState(defaultRecipientEmail);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const label = documentType === 'quote' ? 'Quotation' : 'Tax Invoice';
    const greeting = clientName ? `Hi ${clientName},` : 'Hello,';
    const totalLine = totalFormatted ? ` Total amount: ${totalFormatted}.` : '';

    setTo(defaultRecipientEmail || '');
    setSubject(
      `${label} ${documentNumber}${documentTitle ? ` — ${documentTitle}` : ''}`
    );
    setMessage(
      `${greeting}\n\nPlease find attached your ${label.toLowerCase()} (${documentNumber}).${totalLine}\n\nPlease let us know if you have any questions.`
    );
    setErrorMsg(null);
  }, [
    isOpen,
    documentType,
    documentNumber,
    documentTitle,
    defaultRecipientEmail,
    clientName,
    totalFormatted,
  ]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTo = to.trim();
    const trimmedSubject = subject.trim();
    if (!trimmedTo) {
      setErrorMsg('Recipient email address is required.');
      return;
    }
    if (!trimmedSubject) {
      setErrorMsg('Email subject is required.');
      return;
    }

    setSending(true);
    setErrorMsg(null);
    try {
      const endpoint =
        documentType === 'quote'
          ? `/catalog/quotes/${documentId}/send-email`
          : `/catalog/tax-invoices/${documentId}/send-email`;

      const res = await api.post<{ ok: boolean; status?: string }>(endpoint, {
        to: trimmedTo,
        subject: trimmedSubject,
        message: message.trim() || undefined,
      });
      onSent?.(res.data?.status);
      onClose();
    } catch (err: any) {
      setErrorMsg(
        err?.response?.data?.error ||
          err?.message ||
          `Failed to send ${documentType} via email.`
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/90">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-400 flex items-center justify-center">
              <Mail className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-100">
                Send {documentType === 'quote' ? 'Quote' : 'Tax Invoice'} via Email
              </h3>
              <p className="text-[11px] text-slate-400 font-mono">{documentNumber}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Recipient Email <span className="text-rose-400">*</span>
            </label>
            <input
              type="email"
              required
              value={to}
              onChange={(e) => setTo(e.target.value)}
              placeholder="client@company.com"
              className="w-full px-3.5 py-2 rounded-xl bg-slate-800/90 border border-slate-700 text-slate-100 text-xs focus:ring-2 focus:ring-sky-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Subject <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-800/90 border border-slate-700 text-slate-100 text-xs focus:ring-2 focus:ring-sky-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Message
            </label>
            <textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-800/90 border border-slate-700 text-slate-100 text-xs focus:ring-2 focus:ring-sky-500 focus:border-transparent resize-none"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={sending}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={sending}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-sky-600 hover:bg-sky-500 disabled:opacity-50 flex items-center gap-1.5 transition"
            >
              {sending ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Sending...</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Email</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default SendDocumentEmailModal;
