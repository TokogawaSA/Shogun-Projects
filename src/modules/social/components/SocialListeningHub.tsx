import React, { useState, useMemo, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toSafeExternalUrl } from '../../../utils/urlSecurity';
import {
  Search,
  RefreshCw,
  Sliders,
  Settings,
  Send,
  CornerDownRight,
  ExternalLink,
  FolderKanban,
  UserPlus,
  MessageSquare,
  MessageCircle,
  CheckCircle,
  Flame,
  Radio,
  ShieldCheck,
  Twitter,
  Linkedin,
  Facebook,
  Instagram,
  Smile,
  Meh,
  Frown,
  HelpCircle,
  ShoppingCart,
  Heart,
  Loader2,
  Share2,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Save,
  Image as ImageIcon,
} from 'lucide-react';
import clsx from 'clsx';
import { useSocialStream } from '../hooks/useSocialStream';
import { useSettings } from '../../../context/SettingsContext';
import { ModuleCustomFieldsSection } from '../../../components/common/ModuleCustomFieldsSection';
import { EscalateToTaskModal } from './EscalateToTaskModal';
import { LinkContactModal } from './LinkContactModal';
import { ListeningRulesModal } from './ListeningRulesModal';
import {
  SocialInteraction,
  SocialSentiment,
  SocialIntent,
  SocialInteractionStatus,
} from '../../../types/social';

function formatHandle(handle?: string | null): string {
  const clean = (handle || '').replace(/^@+/, '').trim();
  return clean ? `@${clean}` : '@unknown';
}

function formatPicklistLabel(value: string): string {
  const map: Record<string, string> = {
    whatsapp: 'WhatsApp',
    youtube: 'YouTube',
    linkedin: 'LinkedIn',
    support_issue: 'Support Issue',
    purchase_intent: 'Purchase Intent',
    in_progress: 'In Progress',
  };
  if (map[value]) return map[value];
  return value
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

// Platform Icon Component
const PlatformIcon: React.FC<{ platform: string; className?: string }> = ({ platform, className = 'w-4 h-4' }) => {
  const p = (platform || '').toLowerCase();
  switch (p) {
    case 'twitter':
    case 'x':
      return <Twitter className={clsx('text-sky-400', className)} />;
    case 'linkedin':
      return <Linkedin className={clsx('text-blue-500', className)} />;
    case 'facebook':
      return <Facebook className={clsx('text-blue-600', className)} />;
    case 'instagram':
      return <Instagram className={clsx('text-pink-400', className)} />;
    case 'reddit':
      return <MessageSquare className={clsx('text-orange-500', className)} />;
    case 'youtube':
      return <Share2 className={clsx('text-red-500', className)} />;
    case 'whatsapp':
      return <MessageCircle className={clsx('text-emerald-400', className)} />;
    default:
      return <Radio className={clsx('text-indigo-400', className)} />;
  }
};

export const SocialListeningHub: React.FC = () => {
  const navigate = useNavigate();
  const {
    systemConfig,
    getModuleMeta,
    getPicklistValues,
    canPerformModuleAction,
    getFieldPermission,
    getStandardField,
  } = useSettings();

  const moduleMeta = getModuleMeta('social');
  const brandName = systemConfig.companyDetails?.name || 'our team';
  const configuredPlatformsMap = useMemo(() => {
    const map = new Map<string, NonNullable<typeof systemConfig.socialPlatforms>[number]>();
    for (const sp of systemConfig.socialPlatforms || []) {
      map.set(sp.id.toLowerCase(), sp);
    }
    return map;
  }, [systemConfig.socialPlatforms]);

  const getPlatformDisplayLabel = (platformId: string) => {
    const customLabel = configuredPlatformsMap.get(platformId.toLowerCase())?.label?.trim();
    return customLabel || formatPicklistLabel(platformId);
  };

  // Settings-driven Picklists
  const socialStatuses = getPicklistValues('social', 'status');
  const socialPlatforms = getPicklistValues('social', 'platform');
  const socialSentiments = getPicklistValues('social', 'sentiment');
  const socialIntents = getPicklistValues('social', 'intent');
  const socialUrgencies = getPicklistValues('social', 'urgency');

  // RBAC & Field-Level Security
  const canEditSocial = canPerformModuleAction('social', 'edit');
  const canCreateSocial = canPerformModuleAction('social', 'create');
  const statusFieldPerm = getFieldPermission('social', 'status');
  const statusFieldMeta = getStandardField('social', 'status');
  const isStatusHidden = statusFieldPerm === 'hidden' || Boolean(statusFieldMeta?.isHidden);
  const isStatusReadOnly =
    !canEditSocial || statusFieldPerm === 'read_only' || Boolean(statusFieldMeta?.isReadOnly);

  // Filter & Pagination States
  const [platformFilter, setPlatformFilter] = useState<string>('all');
  const [sentimentFilter, setSentimentFilter] = useState<SocialSentiment | 'all'>('all');
  const [intentFilter, setIntentFilter] = useState<SocialIntent | 'all'>('all');
  const [urgencyFilter, setUrgencyFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<SocialInteractionStatus | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Reply Draft & Action Error Feedback
  const [replyText, setReplyText] = useState<string>('');
  const [actionError, setActionError] = useState<string | null>(null);

  // Custom Fields Draft (prevents firing a PUT request on every keystroke)
  const [customFieldsDraft, setCustomFieldsDraft] = useState<Record<string, any>>({});
  const [customFieldsDirty, setCustomFieldsDirty] = useState<boolean>(false);

  // Modals
  const [isEscalateModalOpen, setIsEscalateModalOpen] = useState<boolean>(false);
  const [isLinkContactModalOpen, setIsLinkContactModalOpen] = useState<boolean>(false);
  const [isRulesModalOpen, setIsRulesModalOpen] = useState<boolean>(false);

  // Debounce search query (300ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [platformFilter, sentimentFilter, intentFilter, urgencyFilter, statusFilter, debouncedSearch]);

  // Active Query
  const filterParams = useMemo(
    () => ({
      page: currentPage,
      limit: 20,
      platform: platformFilter !== 'all' ? platformFilter : undefined,
      sentiment: sentimentFilter !== 'all' ? sentimentFilter : undefined,
      intent: intentFilter !== 'all' ? intentFilter : undefined,
      urgency: urgencyFilter !== 'all' ? urgencyFilter : undefined,
      status: statusFilter !== 'all' ? statusFilter : undefined,
      search: debouncedSearch !== '' ? debouncedSearch : undefined,
    }),
    [currentPage, platformFilter, sentimentFilter, intentFilter, urgencyFilter, statusFilter, debouncedSearch]
  );

  const {
    interactions,
    total,
    page,
    totalPages,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
    newMentionsCount,
    clearNewMentionsCount,
    replyMutation,
    updateInteractionMutation,
    escalateMutation,
    linkContactMutation,
  } = useSocialStream(filterParams);

  // Selected item reference
  const selectedInteraction: SocialInteraction | null = useMemo(() => {
    if (selectedId) {
      const found = interactions.find((i) => i.id === selectedId);
      if (found) return found;
    }
    return interactions.length > 0 ? interactions[0] : null;
  }, [interactions, selectedId]);

  // Sync custom fields draft when selected interaction changes
  useEffect(() => {
    setCustomFieldsDraft(selectedInteraction?.customFields || {});
    setCustomFieldsDirty(false);
    setActionError(null);
  }, [selectedInteraction?.id, selectedInteraction?.updatedAt]);

  // Branded reply quick snippets
  const quickReplies = useMemo(
    () => [
      'We are investigating this right now! Thanks for flagging.',
      'Thanks for your feedback! Our support team has created an urgent ticket.',
      `Glad you're enjoying ${brandName}! We appreciate the shoutout.`,
      'Please send us a direct message with your account email so we can look into this.',
    ],
    [brandName]
  );

  const handleSendReply = async () => {
    if (!canEditSocial || !selectedInteraction || !replyText.trim()) return;
    setActionError(null);
    try {
      await replyMutation.mutateAsync({
        id: selectedInteraction.id,
        replyText: replyText.trim(),
      });
      setReplyText('');
    } catch (err: any) {
      setActionError(err?.message || 'Failed to send reply.');
    }
  };

  const handleStatusChange = async (nextStatus: string) => {
    if (isStatusReadOnly || !selectedInteraction) return;
    setActionError(null);
    try {
      await updateInteractionMutation.mutateAsync({
        id: selectedInteraction.id,
        payload: { status: nextStatus },
      });
    } catch (err: any) {
      setActionError(err?.message || 'Failed to update triage status.');
    }
  };

  const handleSaveCustomFields = async () => {
    if (!canEditSocial || !selectedInteraction || !customFieldsDirty) return;
    setActionError(null);
    try {
      await updateInteractionMutation.mutateAsync({
        id: selectedInteraction.id,
        payload: { customFields: customFieldsDraft },
      });
      setCustomFieldsDirty(false);
    } catch (err: any) {
      setActionError(err?.message || 'Failed to save custom fields.');
    }
  };

  const getSentimentPill = (sentiment: string, score?: number | null) => {
    switch (sentiment) {
      case 'positive':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <Smile className="w-3 h-3" /> Positive {score ? `(${score})` : ''}
          </span>
        );
      case 'negative':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/20">
            <Frown className="w-3 h-3" /> Negative {score ? `(${score})` : ''}
          </span>
        );
      case 'neutral':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-800 text-slate-300 border border-slate-700">
            <Meh className="w-3 h-3" /> {formatPicklistLabel(sentiment || 'neutral')}
          </span>
        );
    }
  };

  const getUrgencyBadge = (urgency: string) => {
    switch (urgency) {
      case 'critical':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-red-600/20 text-red-400 border border-red-500/30 animate-pulse">
            <Flame className="w-3 h-3" /> Critical
          </span>
        );
      case 'high':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/30">
            High
          </span>
        );
      case 'medium':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-blue-500/20 text-blue-300 border border-blue-500/30">
            Medium
          </span>
        );
      case 'low':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-slate-800 text-slate-400 border border-slate-700">
            {formatPicklistLabel(urgency || 'low')}
          </span>
        );
    }
  };

  const getIntentBadge = (intent: string) => {
    switch (intent) {
      case 'support_issue':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-rose-500/10 text-rose-300 border border-rose-500/20">
            <HelpCircle className="w-3 h-3" /> Support Issue
          </span>
        );
      case 'purchase_intent':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
            <ShoppingCart className="w-3 h-3" /> Purchase Intent
          </span>
        );
      case 'praise':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-purple-500/10 text-purple-300 border border-purple-500/20">
            <Heart className="w-3 h-3" /> Praise
          </span>
        );
      case 'general':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-slate-800 text-slate-400 border border-slate-700">
            {formatPicklistLabel(intent || 'general')}
          </span>
        );
    }
  };

  const getSentimentIcon = (sentiment: string) => {
    if (sentiment === 'positive') return { Icon: Smile, color: 'text-emerald-400' };
    if (sentiment === 'negative') return { Icon: Frown, color: 'text-rose-400' };
    if (sentiment === 'neutral') return { Icon: Meh, color: 'text-slate-400' };
    return { Icon: Radio, color: 'text-indigo-400' };
  };

  return (
    <div className="flex flex-col h-[calc(100vh-5rem)] bg-slate-950 text-slate-100 overflow-hidden font-sans">
      {/* Real-time incoming mentions notification bar */}
      {newMentionsCount > 0 && (
        <div className="bg-gradient-to-r from-indigo-900/90 to-purple-900/90 border-b border-indigo-500/40 px-6 py-2 flex items-center justify-between text-xs text-indigo-200 animate-slideDown">
          <div className="flex items-center gap-2 font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <span>
              <strong>{newMentionsCount} new mention{newMentionsCount > 1 ? 's' : ''}</strong> captured by live stream!
            </span>
          </div>
          <button
            onClick={() => {
              clearNewMentionsCount();
              refetch();
            }}
            className="px-2.5 py-1 rounded-lg bg-indigo-500/30 hover:bg-indigo-500/50 text-white font-semibold text-[11px] transition"
          >
            Refresh Feed
          </button>
        </div>
      )}

      {/* Top Action Bar */}
      <div className="h-14 px-6 border-b border-slate-800 bg-slate-900/60 flex items-center justify-between gap-4 backdrop-blur-md flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-pink-500 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-indigo-500/20">
            <Radio className="w-4 h-4 animate-pulse" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-white flex items-center gap-2">
              {moduleMeta.label}
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                {total} Total Mentions
              </span>
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Manage Keyword Rules Button */}
          <button
            onClick={() => setIsRulesModalOpen(true)}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 flex items-center gap-1.5 transition"
          >
            <Sliders className="w-3.5 h-3.5 text-indigo-400" />
            Listening Rules
          </button>

          {/* Module Settings Shortcuts */}
          {(canEditSocial || canCreateSocial) && (
            <Link
              to="/settings/communication/social"
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 flex items-center gap-1.5 transition"
              title="Configure Social Media Platforms & Channels"
            >
              <Settings className="w-3.5 h-3.5 text-emerald-400" />
              <span>Platforms</span>
            </Link>
          )}

          {/* Refresh button */}
          <button
            onClick={() => refetch()}
            disabled={isFetching}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition"
            title="Refresh feed"
          >
            <RefreshCw className={clsx('w-3.5 h-3.5', isFetching && 'animate-spin text-indigo-400')} />
          </button>
        </div>
      </div>

      {/* Main 3-Pane Layout */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* ================================================================= */}
        {/* LEFT PANE: Filter Drawer (Settings Picklist-Driven) */}
        {/* ================================================================= */}
        <aside className="w-64 border-r border-slate-800 bg-slate-900/30 p-4 space-y-5 overflow-y-auto flex-shrink-0">
          {/* Search Input */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">
              Search Content
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-500" />
              <input
                type="text"
                placeholder="Keywords or @handle..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Platform Filters */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">
                Platform
              </label>
              {(canEditSocial || canCreateSocial) && (
                <Link
                  to="/settings/communication/social"
                  className="text-[10px] text-indigo-400 hover:text-indigo-300 font-medium"
                >
                  Manage
                </Link>
              )}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {['all', ...socialPlatforms].map((p) => {
                const cfg = p !== 'all' ? configuredPlatformsMap.get(p.toLowerCase()) : undefined;
                const isConnected = cfg?.connectionStatus === 'connected';
                return (
                  <button
                    key={p}
                    onClick={() => setPlatformFilter(p)}
                    className={clsx(
                      'px-2.5 py-1.5 rounded-lg text-xs font-medium text-left flex items-center gap-1.5 transition border truncate',
                      platformFilter === p
                        ? 'bg-indigo-600 text-white border-indigo-500 font-semibold shadow-sm'
                        : 'bg-slate-900/50 text-slate-400 border-slate-800/80 hover:bg-slate-800 hover:text-slate-200'
                    )}
                    title={cfg?.handle ? `${getPlatformDisplayLabel(p)} (${cfg.handle})` : undefined}
                  >
                    {p !== 'all' && <PlatformIcon platform={p} className="w-3.5 h-3.5 flex-shrink-0" />}
                    <span className="truncate flex-1">
                      {p === 'all' ? 'All Platforms' : getPlatformDisplayLabel(p)}
                    </span>
                    {isConnected && (
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-emerald-400 flex-shrink-0"
                        title="Connected"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Urgency Filters */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">
              Urgency Tier
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {['all', ...socialUrgencies].map((u) => (
                <button
                  key={u}
                  onClick={() => setUrgencyFilter(u)}
                  className={clsx(
                    'px-2.5 py-1.5 rounded-lg text-xs font-medium text-left transition border truncate',
                    urgencyFilter === u
                      ? 'bg-indigo-600/20 text-indigo-300 border-indigo-500/40 font-semibold'
                      : 'bg-slate-900/40 text-slate-400 border-slate-800/60 hover:bg-slate-800 hover:text-slate-200'
                  )}
                >
                  {u === 'all' ? 'All Urgencies' : formatPicklistLabel(u)}
                </button>
              ))}
            </div>
          </div>

          {/* Sentiment Filters */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">
              Sentiment
            </label>
            <div className="space-y-1">
              {['all', ...socialSentiments].map((s) => {
                const { Icon, color } = s === 'all' ? { Icon: Radio, color: '' } : getSentimentIcon(s);
                const isSelected = sentimentFilter === s;
                return (
                  <button
                    key={s}
                    onClick={() => setSentimentFilter(s as any)}
                    className={clsx(
                      'w-full px-3 py-1.5 rounded-lg text-xs font-medium flex items-center justify-between transition border',
                      isSelected
                        ? 'bg-indigo-600/20 text-indigo-300 border-indigo-500/40 font-semibold'
                        : 'bg-slate-900/40 text-slate-400 border-slate-800/60 hover:bg-slate-800 hover:text-slate-200'
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <Icon className={clsx('w-3.5 h-3.5', color)} />
                      {s === 'all' ? 'All Sentiments' : formatPicklistLabel(s)}
                    </span>
                    {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Intent Filters */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">
              Detected Intent
            </label>
            <div className="space-y-1">
              {['all', ...socialIntents].map((intent) => {
                const isSelected = intentFilter === intent;
                return (
                  <button
                    key={intent}
                    onClick={() => setIntentFilter(intent as any)}
                    className={clsx(
                      'w-full px-3 py-1.5 rounded-lg text-xs font-medium text-left transition border',
                      isSelected
                        ? 'bg-indigo-600/20 text-indigo-300 border-indigo-500/40 font-semibold'
                        : 'bg-slate-900/40 text-slate-400 border-slate-800/60 hover:bg-slate-800 hover:text-slate-200'
                    )}
                  >
                    {intent === 'all' ? 'All Intents' : formatPicklistLabel(intent)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Status Filters (Settings-driven) */}
          {!isStatusHidden && (
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">
                {statusFieldMeta?.label || 'Workflow Status'}
              </label>
              <div className="space-y-1">
                {['all', ...socialStatuses].map((st) => {
                  const isSelected = statusFilter === st;
                  return (
                    <button
                      key={st}
                      onClick={() => setStatusFilter(st as any)}
                      className={clsx(
                        'w-full px-3 py-1.5 rounded-lg text-xs font-medium text-left transition border',
                        isSelected
                          ? 'bg-indigo-600/20 text-indigo-300 border-indigo-500/40 font-semibold'
                          : 'bg-slate-900/40 text-slate-400 border-slate-800/60 hover:bg-slate-800 hover:text-slate-200'
                      )}
                    >
                      {st === 'all' ? 'All Statuses' : formatPicklistLabel(st)}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </aside>

        {/* ================================================================= */}
        {/* CENTER PANE: Interactive Social Timeline + Pagination */}
        {/* ================================================================= */}
        <section className="flex-1 flex flex-col min-w-0 border-r border-slate-800 overflow-hidden bg-slate-950/40">
          {/* Timeline Feed Container */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {isError ? (
              <div className="p-8 text-center border border-rose-500/30 rounded-2xl bg-rose-950/20 space-y-3 max-w-md mx-auto my-12">
                <AlertCircle className="w-8 h-8 text-rose-400 mx-auto" />
                <h3 className="text-sm font-bold text-white">Failed to load social mentions</h3>
                <p className="text-xs text-rose-200/80">
                  {(error as any)?.message || 'An unexpected error occurred while fetching the feed.'}
                </p>
                <button
                  onClick={() => refetch()}
                  className="px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition"
                >
                  Retry
                </button>
              </div>
            ) : isLoading ? (
              <div className="flex flex-col items-center justify-center py-20 text-slate-400 space-y-3">
                <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
                <p className="text-xs font-medium">Loading social timeline...</p>
              </div>
            ) : interactions.length === 0 ? (
              <div className="p-12 text-center border border-dashed border-slate-800 rounded-2xl bg-slate-900/20 space-y-3 max-w-md mx-auto my-12">
                <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 text-indigo-400 mx-auto flex items-center justify-center">
                  <Radio className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-bold text-white">No mentions matching filters</h3>
                <p className="text-xs text-slate-400">
                  Try adjusting your filters or configuring your Listening Rules to capture inbound mentions.
                </p>
              </div>
            ) : (
              interactions.map((interaction) => {
                const isSelected = selectedInteraction?.id === interaction.id;
                const mediaCount = Array.isArray(interaction.mediaUrls) ? interaction.mediaUrls.length : 0;

                return (
                  <div
                    key={interaction.id}
                    onClick={() => setSelectedId(interaction.id)}
                    className={clsx(
                      'p-4 rounded-2xl border transition-all cursor-pointer relative group',
                      isSelected
                        ? 'bg-slate-900 border-indigo-500/60 shadow-lg shadow-indigo-950/20 ring-1 ring-indigo-500/30'
                        : 'bg-slate-900/40 border-slate-800/80 hover:bg-slate-900/80 hover:border-slate-700'
                    )}
                  >
                    {/* Header: Author + Badges */}
                    <div className="flex items-start justify-between gap-3 mb-2.5">
                      <div className="flex items-center gap-2.5 truncate">
                        <img
                          src={
                            interaction.authorAvatar ||
                            `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(
                              interaction.authorHandle
                            )}`
                          }
                          alt={interaction.authorName}
                          className="w-9 h-9 rounded-xl border border-slate-700 object-cover bg-slate-800 flex-shrink-0"
                        />
                        <div className="truncate">
                          <div className="flex items-center gap-1.5 truncate">
                            <span className="text-xs font-bold text-white truncate">
                              {interaction.authorName}
                            </span>
                            {interaction.isVerified && (
                              <ShieldCheck className="w-3.5 h-3.5 text-sky-400 flex-shrink-0" />
                            )}
                            <span className="text-[11px] text-slate-400 truncate">
                              {formatHandle(interaction.authorHandle)}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-[10px] text-slate-500 mt-0.5">
                            <PlatformIcon platform={interaction.platform} className="w-3 h-3" />
                            <span>{getPlatformDisplayLabel(interaction.platform)}</span>
                            <span>•</span>
                            <span>
                              {new Date(interaction.publishedAt).toLocaleDateString([], {
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Urgency & Sentiment Badges */}
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        {getUrgencyBadge(interaction.urgency)}
                        {getSentimentPill(interaction.sentiment, interaction.sentimentScore)}
                      </div>
                    </div>

                    {/* Post Content */}
                    <p className="text-xs text-slate-200 leading-relaxed font-normal mb-3 whitespace-pre-wrap">
                      {interaction.content}
                    </p>

                    {/* Bottom Metadata & Status Links */}
                    <div className="flex items-center justify-between pt-2 border-t border-slate-800/60 text-[11px]">
                      <div className="flex items-center gap-2 flex-wrap">
                        {getIntentBadge(interaction.intent)}

                        {/* Escalated Task Badge */}
                        {interaction.escalatedTaskId && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 font-semibold text-[10px]">
                            <FolderKanban className="w-3 h-3" /> Task Linked
                          </span>
                        )}

                        {/* Linked CRM Contact Badge */}
                        {interaction.linkedContactId && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 font-semibold text-[10px]">
                            <CheckCircle className="w-3 h-3" />
                            {interaction.linkedContact
                              ? `${interaction.linkedContact.firstName} ${interaction.linkedContact.lastName}`
                              : 'CRM Contact'}
                          </span>
                        )}

                        {mediaCount > 0 && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 border border-slate-700 text-[10px]">
                            <ImageIcon className="w-3 h-3" /> {mediaCount}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 text-[10px] text-slate-500">
                        {Array.isArray(interaction.threadHistory) && interaction.threadHistory.length > 1 && (
                          <span className="flex items-center gap-1 text-indigo-400 font-medium">
                            <MessageSquare className="w-3 h-3" />
                            {interaction.threadHistory.length} messages
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Pagination Footer */}
          {totalPages > 1 && (
            <div className="px-4 py-2.5 border-t border-slate-800 bg-slate-900/60 flex items-center justify-between text-xs text-slate-400">
              <span className="font-mono text-[11px]">
                Page {page} of {totalPages} ({total} total)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page <= 1 || isFetching}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 disabled:opacity-40 flex items-center gap-1 transition"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Prev
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages || isFetching}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 disabled:opacity-40 flex items-center gap-1 transition"
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </section>

        {/* ================================================================= */}
        {/* RIGHT PANE: Detail & Quick Action Drawer */}
        {/* ================================================================= */}
        <aside className="w-96 border-l border-slate-800 bg-slate-900/50 flex flex-col min-h-0 flex-shrink-0">
          {selectedInteraction ? (
            <div className="flex-1 flex flex-col min-h-0">
              {/* Detail Header */}
              <div className="p-4 border-b border-slate-800 bg-slate-900/80 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <PlatformIcon platform={selectedInteraction.platform} className="w-4 h-4" />
                    <span className="text-xs font-bold text-white">
                      {getPlatformDisplayLabel(selectedInteraction.platform)} Thread
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {!isStatusHidden && (
                      <select
                        value={selectedInteraction.status}
                        disabled={isStatusReadOnly || updateInteractionMutation.isPending}
                        onChange={(e) => handleStatusChange(e.target.value)}
                        className="px-2 py-1 rounded-lg bg-slate-800 border border-slate-700 text-[11px] font-mono text-slate-200 disabled:opacity-50"
                      >
                        {socialStatuses.map((st) => (
                          <option key={st} value={st}>
                            {formatPicklistLabel(st)}
                          </option>
                        ))}
                      </select>
                    )}
                    {toSafeExternalUrl(selectedInteraction.postUrl) && (
                      <a
                        href={toSafeExternalUrl(selectedInteraction.postUrl)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" /> Original
                      </a>
                    )}
                  </div>
                </div>

                {/* Action Error Alert */}
                {actionError && (
                  <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-[11px] flex items-center gap-2">
                    <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                    <span className="truncate">{actionError}</span>
                  </div>
                )}

                {/* Quick Action Escalation Bar */}
                <div className="grid grid-cols-2 gap-2">
                  {selectedInteraction.escalatedTaskId ? (
                    <button
                      onClick={() => {
                        const targetProjectId = selectedInteraction.escalatedTask?.projectId;
                        navigate(targetProjectId ? `/projects/${targetProjectId}` : '/pm');
                      }}
                      className="px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition border shadow-sm bg-indigo-600/20 hover:bg-indigo-600/30 border-indigo-500/40 text-indigo-300"
                      title={selectedInteraction.escalatedTask?.title || 'Open linked project task'}
                    >
                      <FolderKanban className="w-3.5 h-3.5" />
                      <span>View Task</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => setIsEscalateModalOpen(true)}
                      disabled={!canEditSocial}
                      className="px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition border shadow-sm bg-indigo-600 hover:bg-indigo-500 text-white border-transparent disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <FolderKanban className="w-3.5 h-3.5" />
                      <span>Escalate to Task</span>
                    </button>
                  )}

                  <button
                    onClick={() => setIsLinkContactModalOpen(true)}
                    disabled={!canEditSocial}
                    className={clsx(
                      'px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition border shadow-sm disabled:opacity-40 disabled:cursor-not-allowed',
                      selectedInteraction.linkedContactId
                        ? 'bg-emerald-600/20 hover:bg-emerald-600/30 border-emerald-500/40 text-emerald-300'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                    )}
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>{selectedInteraction.linkedContactId ? 'Relink Contact' : 'Link Contact'}</span>
                  </button>
                </div>

                {/* Linked CRM Contact Card */}
                {selectedInteraction.linkedContact && (
                  <div className="px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between text-[11px]">
                    <div className="truncate">
                      <span className="font-semibold text-emerald-200">
                        {selectedInteraction.linkedContact.firstName}{' '}
                        {selectedInteraction.linkedContact.lastName}
                      </span>
                      <span className="text-emerald-300/70 ml-1.5 truncate">
                        {selectedInteraction.linkedContact.email}
                      </span>
                    </div>
                    <Link
                      to={`/crm/contacts/${selectedInteraction.linkedContact.id}`}
                      className="text-emerald-300 hover:text-emerald-200 font-semibold flex items-center gap-1 flex-shrink-0 ml-2"
                    >
                      Open <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>
                )}
              </div>

              {/* Thread History Stream */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">
                  Conversation Thread
                </h4>

                {Array.isArray(selectedInteraction.threadHistory) &&
                selectedInteraction.threadHistory.length > 0 ? (
                  selectedInteraction.threadHistory.map((msg, idx) => {
                    const isOutbound = msg.isOutbound;
                    return (
                      <div
                        key={msg.id || idx}
                        className={clsx(
                          'p-3.5 rounded-2xl border text-xs space-y-1.5',
                          isOutbound
                            ? 'bg-indigo-950/40 border-indigo-500/30 text-indigo-100 ml-4'
                            : 'bg-slate-950/60 border-slate-800 text-slate-200 mr-4'
                        )}
                      >
                        <div className="flex items-center justify-between text-[10px]">
                          <span className={clsx('font-bold', isOutbound ? 'text-indigo-300' : 'text-slate-300')}>
                            {msg.author} ({formatHandle(msg.handle)})
                          </span>
                          <span className="text-slate-500 font-mono">
                            {new Date(msg.timestamp).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                      </div>
                    );
                  })
                ) : (
                  <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 text-xs">
                    {selectedInteraction.content}
                  </div>
                )}

                {/* Attached Media Preview */}
                {Array.isArray(selectedInteraction.mediaUrls) &&
                  selectedInteraction.mediaUrls.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">
                        Attached Media
                      </h4>
                      <div className="grid grid-cols-2 gap-2">
                        {selectedInteraction.mediaUrls
                          .map((rawUrl) => ({ rawUrl, safeUrl: toSafeExternalUrl(rawUrl) }))
                          .filter((item): item is { rawUrl: string; safeUrl: string } => Boolean(item.safeUrl))
                          .map(({ safeUrl }, idx) => (
                          <a
                            key={idx}
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block rounded-xl overflow-hidden border border-slate-800 hover:border-indigo-500/50 transition bg-slate-950"
                          >
                            <img
                              src={safeUrl}
                              alt={`Attachment ${idx + 1}`}
                              className="w-full h-24 object-cover"
                            />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                {/* Settings-driven Custom Fields (saved explicitly to avoid PUT-per-keystroke) */}
                <div className="space-y-2 pt-1">
                  <ModuleCustomFieldsSection
                    module="social"
                    values={customFieldsDraft}
                    readOnly={!canEditSocial}
                    onChange={(nextCf) => {
                      setCustomFieldsDraft(nextCf);
                      setCustomFieldsDirty(true);
                    }}
                    compact
                  />
                  {customFieldsDirty && canEditSocial && (
                    <button
                      type="button"
                      onClick={handleSaveCustomFields}
                      disabled={updateInteractionMutation.isPending}
                      className="w-full py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition disabled:opacity-50"
                    >
                      {updateInteractionMutation.isPending ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Save className="w-3.5 h-3.5" />
                      )}
                      <span>Save Custom Fields</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Inline Reply Textarea */}
              {canEditSocial && (
                <div className="p-4 border-t border-slate-800 bg-slate-900/80 space-y-2.5">
                  {/* Quick response templates */}
                  <div className="flex flex-wrap gap-1.5">
                    {quickReplies.map((snippet, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setReplyText(snippet)}
                        className="px-2 py-1 rounded-md bg-slate-800/80 hover:bg-slate-700 text-[10px] text-slate-300 border border-slate-700 transition truncate max-w-[165px]"
                        title={snippet}
                      >
                        {snippet}
                      </button>
                    ))}
                  </div>

                  <div className="relative">
                    <textarea
                      rows={3}
                      placeholder={`Reply in-thread to ${formatHandle(selectedInteraction.authorHandle)}... (Ctrl+Enter to send)`}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      onKeyDown={(e) => {
                        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                          e.preventDefault();
                          void handleSendReply();
                        }
                      }}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 pb-10 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500 resize-none font-sans"
                    />
                    <button
                      onClick={handleSendReply}
                      disabled={replyMutation.isPending || !replyText.trim()}
                      className="absolute right-2.5 bottom-3 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition flex items-center gap-1.5 shadow"
                    >
                      {replyMutation.isPending ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                      <span>Reply</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-500 space-y-2">
              <CornerDownRight className="w-8 h-8 text-slate-600" />
              <p className="text-xs font-medium">Select an interaction from the timeline to view details and reply.</p>
            </div>
          )}
        </aside>
      </div>

      {/* ================================================================= */}
      {/* MODALS */}
      {/* ================================================================= */}

      {/* 1. Escalate to Project Task Modal */}
      <EscalateToTaskModal
        isOpen={isEscalateModalOpen}
        onClose={() => setIsEscalateModalOpen(false)}
        interaction={selectedInteraction}
        onEscalate={async (payload) => {
          if (selectedInteraction) {
            await escalateMutation.mutateAsync({
              id: selectedInteraction.id,
              payload,
            });
          }
        }}
      />

      {/* 2. Link CRM Contact Modal */}
      <LinkContactModal
        isOpen={isLinkContactModalOpen}
        onClose={() => setIsLinkContactModalOpen(false)}
        interaction={selectedInteraction}
        onLinkContact={async (payload) => {
          if (selectedInteraction) {
            await linkContactMutation.mutateAsync({
              id: selectedInteraction.id,
              payload,
            });
          }
        }}
      />

      {/* 3. Listening Rules Modal */}
      <ListeningRulesModal
        isOpen={isRulesModalOpen}
        onClose={() => setIsRulesModalOpen(false)}
        onRulesChanged={() => refetch()}
      />
    </div>
  );
};

export default SocialListeningHub;
