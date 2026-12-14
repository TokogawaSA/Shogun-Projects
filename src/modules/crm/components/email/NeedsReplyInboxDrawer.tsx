import React, { useCallback, useEffect, useState } from 'react';
import {
  Clock,
  Inbox,
  Loader2,
  Mail,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import clsx from 'clsx';
import { apiClient } from '../../../../services/api';
import { useAuth } from '../../../../context/AuthContext';
import {
  formatWaitDuration,
  type EmailThreadRecord,
  type MxDiscoveryResult,
} from './types';

export const NeedsReplyInboxDrawer: React.FC = () => {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [threads, setThreads] = useState<EmailThreadRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [discovery, setDiscovery] = useState<MxDiscoveryResult | null>(null);
  const [discovering, setDiscovering] = useState(false);

  const loadNeedsReply = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await apiClient.get<{ count: number; threads: EmailThreadRecord[] }>(
        '/v1/email-exchange/needs-reply'
      );
      setThreads(Array.isArray(data?.threads) ? data.threads : []);
    } catch {
      // Non-blocking when user hasn't connected email yet
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user?.uid) return;
    void loadNeedsReply();
    const poll = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        void loadNeedsReply();
      }
    }, 60_000);
    return () => {
      clearInterval(poll);
    };
  }, [user?.uid, loadNeedsReply]);

  useEffect(() => {
    if (!isOpen) return;
    setNowMs(Date.now());
    const ticker = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => clearInterval(ticker);
  }, [isOpen]);

  const handleDiscoverEmail = async () => {
    if (!user?.email) return;
    setDiscovering(true);
    try {
      const res = await apiClient.get<MxDiscoveryResult>(
        `/v1/email-exchange/discover?email=${encodeURIComponent(user.email)}`
      );
      setDiscovery(res);
    } catch {
      setStatusMessage('Unable to detect MX records for your registered email.');
    } finally {
      setDiscovering(false);
    }
  };

  const handleAiDraft = async (threadId: string) => {
    setDrafting(true);
    setStatusMessage(null);
    try {
      const res = await apiClient.post<{ draftText: string; redactedFieldCount: number }>(
        `/v1/email-exchange/threads/${threadId}/ai-draft`,
        { tone: 'professional' }
      );
      setReplyText(res.draftText || '');
      if (res.redactedFieldCount > 0) {
        setStatusMessage(
          `AI draft generated via POPIA piiRedactor (${res.redactedFieldCount} PII fields redacted).`
        );
      }
    } catch (err: any) {
      setStatusMessage(err?.response?.data?.error || 'Failed to generate AI draft reply.');
    } finally {
      setDrafting(false);
    }
  };

  const handleSendReply = async (threadId: string) => {
    if (!replyText.trim() || sending) return;
    setSending(true);
    setStatusMessage(null);
    try {
      await apiClient.post(`/v1/email-exchange/threads/${threadId}/reply`, {
        bodyText: replyText.trim(),
      });
      setReplyText('');
      setSelectedThreadId(null);
      setStatusMessage('Reply sent and thread cleared from Needs Reply.');
      await loadNeedsReply();
    } catch (err: any) {
      setStatusMessage(err?.response?.data?.error || 'Failed to send reply.');
    } finally {
      setSending(false);
    }
  };

  const count = threads.length;

  return (
    <>
      {/* Global Top Nav "Needs Reply" Inbox Badge */}
      <button
        type="button"
        onClick={() => {
          setIsOpen(true);
          void loadNeedsReply();
        }}
        className={clsx(
          'relative inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all',
          count > 0
            ? 'bg-amber-500/15 border-amber-500/40 text-amber-300 hover:bg-amber-500/25'
            : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700 hover:text-slate-100'
        )}
        title="Open Fast-Reply Client Inbox"
      >
        <Inbox className="w-3.5 h-3.5" />
        <span className="hidden md:inline">Needs Reply</span>
        <span
          className={clsx(
            'px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold tabular-nums',
            count > 0 ? 'bg-amber-500 text-slate-950' : 'bg-slate-700 text-slate-300'
          )}
        >
          {count}
        </span>
      </button>

      {/* Slide-Over Fast-Reply Inbox Drawer */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-sm">
          <div className="w-full max-w-xl bg-slate-900 border-l border-slate-800 h-full flex flex-col shadow-2xl">
            {/* Drawer Header */}
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                  <Mail className="w-4 h-4 text-amber-400" />
                  Fast-Reply Client Inbox
                  <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                    {count} waiting
                  </span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Unanswered client email threads ordered by longest wait time.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void loadNeedsReply()}
                  className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                  title="Refresh"
                >
                  <RefreshCw className={clsx('w-4 h-4', loading && 'animate-spin')} />
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                  title="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Registered Email MX Auto-Discovery Strip */}
            {user?.email && (
              <div className="px-6 py-3 bg-slate-950/70 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="text-slate-400">
                  Registered mailbox:{' '}
                  <span className="font-mono text-slate-200">{user.email}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDiscoverEmail()}
                  disabled={discovering}
                  className="px-2.5 py-1 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/30 font-medium"
                >
                  {discovering ? 'Detecting MX...' : 'Auto-Detect Provider'}
                </button>
                {discovery && (
                  <div className="w-full text-[11px] text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-lg px-2.5 py-1.5 mt-1">
                    Detected <strong>{discovery.displayLabel}</strong> ({discovery.provider})
                    {discovery.suggestedSettings && (
                      <span className="text-slate-300 ml-1">
                        • IMAP {discovery.suggestedSettings.imapHost}:
                        {discovery.suggestedSettings.imapPort} / SMTP{' '}
                        {discovery.suggestedSettings.smtpHost}:
                        {discovery.suggestedSettings.smtpPort}
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}

            {statusMessage && (
              <div className="mx-6 mt-3 px-3 py-2 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-200 text-xs flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{statusMessage}</span>
              </div>
            )}

            {/* Thread List */}
            <div className="flex-1 overflow-y-auto p-6 space-y-3">
              {loading && threads.length === 0 ? (
                <div className="flex items-center justify-center py-12 text-slate-400 gap-2 text-sm">
                  <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
                  Loading unanswered threads...
                </div>
              ) : threads.length === 0 ? (
                <div className="text-center py-12 space-y-2">
                  <Inbox className="w-8 h-8 text-emerald-400 mx-auto" />
                  <p className="text-sm font-semibold text-slate-200">Inbox Zero!</p>
                  <p className="text-xs text-slate-400">
                    All client email threads have been answered.
                  </p>
                </div>
              ) : (
                threads.map((thread) => {
                  const latest = thread.messages?.[0];
                  const isExpanded = selectedThreadId === thread.id;
                  return (
                    <div
                      key={thread.id}
                      className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-100 truncate">
                            {thread.subject}
                          </div>
                          <div className="text-xs text-slate-400 truncate mt-0.5">
                            From: {latest?.fromAddress || 'Client'}
                          </div>
                        </div>
                        <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[11px] font-mono">
                          <Clock className="w-3 h-3" />
                          {formatWaitDuration(thread.lastMessageAt, nowMs)}
                        </span>
                      </div>

                      {latest?.bodyText && (
                        <p className="text-xs text-slate-300 line-clamp-3 whitespace-pre-wrap">
                          {latest.bodyText}
                        </p>
                      )}

                      {!isExpanded ? (
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedThreadId(thread.id);
                              setReplyText('');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
                          >
                            Quick Reply
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedThreadId(thread.id);
                              void handleAiDraft(thread.id);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-indigo-300 border border-slate-700 text-xs font-medium"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            AI Draft Reply
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-2.5 pt-2 border-t border-slate-800">
                          <textarea
                            rows={4}
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                            placeholder="Write your threaded reply..."
                            className="w-full rounded-xl bg-slate-900 border border-slate-700 p-3 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                          />
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => void handleAiDraft(thread.id)}
                              disabled={drafting}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-indigo-300 border border-slate-700 text-xs font-medium"
                            >
                              {drafting ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Sparkles className="w-3.5 h-3.5" />
                              )}
                              AI Draft (POPIA Redacted)
                            </button>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedThreadId(null)}
                                className="px-3 py-1.5 rounded-lg text-xs text-slate-400 hover:text-slate-200"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleSendReply(thread.id)}
                                disabled={sending || !replyText.trim()}
                                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold"
                              >
                                {sending ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Send className="w-3.5 h-3.5" />
                                )}
                                Send Reply
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default NeedsReplyInboxDrawer;
