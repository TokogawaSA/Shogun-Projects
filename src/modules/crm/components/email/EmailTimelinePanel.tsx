import React, { useCallback, useEffect, useState } from 'react';
import {
  Clock,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import clsx from 'clsx';
import { apiClient } from '../../../../services/api';
import { formatWaitDuration, type EmailThreadRecord } from './types';

export interface EmailTimelinePanelProps {
  entityType: 'contacts' | 'accounts' | 'deals';
  entityId: string;
}

export const EmailTimelinePanel: React.FC<EmailTimelinePanelProps> = ({
  entityType,
  entityId,
}) => {
  const [threads, setThreads] = useState<EmailThreadRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeReplyThreadId, setActiveReplyThreadId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [draftingId, setDraftingId] = useState<string | null>(null);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadThreads = useCallback(async () => {
    if (!entityId) return;
    setLoading(true);
    try {
      const paramKey =
        entityType === 'contacts'
          ? 'contactId'
          : entityType === 'accounts'
            ? 'accountId'
            : 'dealId';
      const data = await apiClient.get<{ threads: EmailThreadRecord[] }>(
        `/v1/email-exchange/threads?${paramKey}=${encodeURIComponent(entityId)}`
      );
      setThreads(Array.isArray(data?.threads) ? data.threads : []);
    } catch {
      setThreads([]);
    } finally {
      setLoading(false);
    }
  }, [entityType, entityId]);

  useEffect(() => {
    void loadThreads();
  }, [loadThreads]);

  const handleToggleVisibility = async (thread: EmailThreadRecord) => {
    try {
      await apiClient.patch(`/v1/email-exchange/threads/${thread.id}/visibility`, {
        isPrivate: !thread.isPrivate,
      });
      setThreads((prev) =>
        prev.map((t) => (t.id === thread.id ? { ...t, isPrivate: !t.isPrivate } : t))
      );
    } catch (err: any) {
      setFeedback(err?.response?.data?.error || 'Could not update thread visibility.');
    }
  };

  const handleAiDraft = async (threadId: string) => {
    setDraftingId(threadId);
    setActiveReplyThreadId(threadId);
    setFeedback(null);
    try {
      const res = await apiClient.post<{ draftText: string; redactedFieldCount: number }>(
        `/v1/email-exchange/threads/${threadId}/ai-draft`,
        { tone: 'professional' }
      );
      setReplyDraft(res.draftText || '');
      setFeedback(
        `AI Draft Reply ready via POPIA piiRedactor (${res.redactedFieldCount} PII fields redacted).`
      );
    } catch (err: any) {
      setFeedback(err?.response?.data?.error || 'Failed to generate AI draft reply.');
    } finally {
      setDraftingId(null);
    }
  };

  const handleSendReply = async (threadId: string) => {
    if (!replyDraft.trim()) return;
    setSendingId(threadId);
    setFeedback(null);
    try {
      await apiClient.post(`/v1/email-exchange/threads/${threadId}/reply`, {
        bodyText: replyDraft.trim(),
      });
      setReplyDraft('');
      setActiveReplyThreadId(null);
      setFeedback('Threaded reply sent and Needs Reply cleared.');
      await loadThreads();
    } catch (err: any) {
      setFeedback(err?.response?.data?.error || 'Failed to send threaded reply.');
    } finally {
      setSendingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
            <Mail className="w-4 h-4 text-indigo-400" />
            Two-Way Email Exchange Timeline
          </h3>
          <p className="text-xs text-slate-400">
            RFC 5322 threaded client emails (internal colleague emails automatically excluded).
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadThreads()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium border border-slate-700"
        >
          <RefreshCw className={clsx('w-3.5 h-3.5', loading && 'animate-spin')} />
          Refresh
        </button>
      </div>

      {feedback && (
        <div className="px-3.5 py-2 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-200 text-xs flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {loading && threads.length === 0 ? (
        <div className="flex items-center justify-center py-10 text-slate-400 gap-2 text-xs">
          <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
          Loading email conversations...
        </div>
      ) : threads.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-8 text-center space-y-2">
          <Mail className="w-7 h-7 text-slate-500 mx-auto" />
          <p className="text-sm font-medium text-slate-300">No synced email threads yet</p>
          <p className="text-xs text-slate-500">
            Connect your registered business email to automatically thread external client emails
            here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {threads.map((thread) => (
            <div
              key={thread.id}
              className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden"
            >
              {/* Thread Header */}
              <div className="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-900/90">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-sm font-semibold text-slate-100 truncate">
                    {thread.subject}
                  </span>
                  {thread.needsReply && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[11px] font-mono">
                      <Clock className="w-3 h-3" />
                      {formatWaitDuration(thread.lastMessageAt)}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {/* Private / Team Visible Toggle */}
                  <button
                    type="button"
                    onClick={() => void handleToggleVisibility(thread)}
                    className={clsx(
                      'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors',
                      thread.isPrivate
                        ? 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                        : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                    )}
                    title="Toggle Private vs. Team Visible"
                  >
                    {thread.isPrivate ? (
                      <>
                        <EyeOff className="w-3 h-3" /> Private
                      </>
                    ) : (
                      <>
                        <Eye className="w-3 h-3" /> Team Visible
                      </>
                    )}
                  </button>

                  {/* 1-Click AI Draft Reply */}
                  <button
                    type="button"
                    onClick={() => void handleAiDraft(thread.id)}
                    disabled={draftingId === thread.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/30 text-[11px] font-semibold"
                  >
                    {draftingId === thread.id ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Sparkles className="w-3 h-3" />
                    )}
                    AI Draft Reply
                  </button>
                </div>
              </div>

              {/* Threaded Messages */}
              <div className="divide-y divide-slate-800/70">
                {thread.messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={clsx(
                      'px-5 py-3.5 space-y-1.5',
                      msg.direction === 'OUTBOUND' ? 'bg-indigo-950/15' : 'bg-slate-950/40'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className={clsx(
                            'text-[10px] font-mono uppercase px-1.5 py-0.5 rounded border',
                            msg.direction === 'INBOUND'
                              ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                              : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          )}
                        >
                          {msg.direction}
                        </span>
                        <span className="font-medium text-slate-200">{msg.fromAddress}</span>
                        <span className="text-slate-500">→ {msg.toAddresses.join(', ')}</span>
                      </div>
                      <span className="text-[11px] font-mono text-slate-500">
                        {new Date(msg.sentOrReceivedAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 whitespace-pre-wrap leading-relaxed">
                      {msg.bodyText}
                    </p>
                  </div>
                ))}
              </div>

              {/* Inline Fast Reply Composer */}
              <div className="px-5 py-3 bg-slate-950/60 border-t border-slate-800">
                {activeReplyThreadId === thread.id ? (
                  <div className="space-y-2.5">
                    <textarea
                      rows={4}
                      value={replyDraft}
                      onChange={(e) => setReplyDraft(e.target.value)}
                      placeholder="Write your reply..."
                      className="w-full rounded-xl bg-slate-900 border border-slate-700 p-3 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveReplyThreadId(null);
                          setReplyDraft('');
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs text-slate-400 hover:text-slate-200"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSendReply(thread.id)}
                        disabled={sendingId === thread.id || !replyDraft.trim()}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold"
                      >
                        {sendingId === thread.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Send className="w-3.5 h-3.5" />
                        )}
                        Send Threaded Reply
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveReplyThreadId(thread.id);
                      setReplyDraft('');
                    }}
                    className="text-xs font-semibold text-indigo-400 hover:text-indigo-300"
                  >
                    + Reply to thread
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default EmailTimelinePanel;
