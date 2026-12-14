import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Radio,
  Save,
  CheckCircle2,
  Loader2,
  Plus,
  Trash2,
  Twitter,
  Linkedin,
  Facebook,
  Instagram,
  MessageSquare,
  MessageCircle,
  Share2,
  Copy,
  Check,
  Eye,
  EyeOff,
  Send,
  ExternalLink,
  RotateCcw,
  AlertCircle,
  Wifi,
  WifiOff,
  AlertTriangle,
} from 'lucide-react';
import clsx from 'clsx';
import { SocialPlatformConfig } from '../../../types/settings';
import { useSettings } from '../../../context/SettingsContext';
import { socialApi } from '../../social/services/socialApi';

interface DefaultPlatformSpec {
  id: string;
  label: string;
  defaultHandle: string;
  accountIdLabel: string;
  accountIdPlaceholder: string;
}

const DEFAULT_SOCIAL_PLATFORMS: DefaultPlatformSpec[] = [
  {
    id: 'twitter',
    label: 'Twitter / X',
    defaultHandle: '@ShogunProjects',
    accountIdLabel: 'App / Account ID',
    accountIdPlaceholder: 'e.g. x_app_1928374',
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    defaultHandle: '@shogun-projects',
    accountIdLabel: 'Organization URN / Page ID',
    accountIdPlaceholder: 'e.g. urn:li:organization:847291',
  },
  {
    id: 'facebook',
    label: 'Facebook',
    defaultHandle: '@ShogunProjectsSA',
    accountIdLabel: 'Page ID',
    accountIdPlaceholder: 'e.g. 102938475610293',
  },
  {
    id: 'instagram',
    label: 'Instagram',
    defaultHandle: '@shogun.projects',
    accountIdLabel: 'IG Business Account ID',
    accountIdPlaceholder: 'e.g. 178414057931872',
  },
  {
    id: 'reddit',
    label: 'Reddit',
    defaultHandle: 'u/ShogunSupport',
    accountIdLabel: 'Subreddit / Client ID',
    accountIdPlaceholder: 'e.g. r/ShogunProjects',
  },
  {
    id: 'youtube',
    label: 'YouTube',
    defaultHandle: '@ShogunProjects',
    accountIdLabel: 'Channel ID',
    accountIdPlaceholder: 'e.g. UC_x5XG1OV2P6uZZ5FSM9Ttw',
  },
  {
    id: 'whatsapp',
    label: 'WhatsApp Business',
    defaultHandle: '+27 10 000 0000',
    accountIdLabel: 'Phone Number ID',
    accountIdPlaceholder: 'e.g. 104827592018472',
  },
];

const DEFAULT_PLATFORM_IDS = new Set(DEFAULT_SOCIAL_PLATFORMS.map((p) => p.id));

function formatPlatformLabel(id: string): string {
  const known = DEFAULT_SOCIAL_PLATFORMS.find((p) => p.id === id.toLowerCase());
  if (known) return known.label;
  return id.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

const PlatformBadgeIcon: React.FC<{ platform: string; className?: string }> = ({
  platform,
  className = 'w-5 h-5',
}) => {
  switch (platform.toLowerCase()) {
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

export const SocialPlatformsConfig: React.FC = () => {
  const { systemConfig, getPicklistValues, saveSystemConfigPatch } = useSettings();

  const buildInitialPlatforms = useMemo(() => {
    return (): SocialPlatformConfig[] => {
      const savedList = Array.isArray(systemConfig.socialPlatforms)
        ? systemConfig.socialPlatforms
        : [];
      const activePicklist = getPicklistValues('social', 'platform');
      const activeSet = new Set(activePicklist.map((p) => p.toLowerCase()));
      const hasSavedConfig = savedList.length > 0;

      const byId = new Map<string, SocialPlatformConfig>();

      // 1. Seed default 7 platforms
      for (const spec of DEFAULT_SOCIAL_PLATFORMS) {
        const existing = savedList.find(
          (s) => s.id.toLowerCase() === spec.id.toLowerCase()
        );
        const isInPicklist = activeSet.size === 0 || activeSet.has(spec.id);
        byId.set(spec.id, {
          id: spec.id,
          label: existing?.label || spec.label,
          enabled: existing ? existing.enabled : isInPicklist,
          handle: existing?.handle ?? spec.defaultHandle,
          accountId: existing?.accountId ?? '',
          webhookUrl: existing?.webhookUrl ?? '/api/v1/social/simulate-inbound',
          apiKeyMasked: existing?.apiKeyMasked ?? '',
          autoReplyEnabled: existing?.autoReplyEnabled ?? false,
          pollingIntervalMinutes: existing?.pollingIntervalMinutes ?? 5,
          connectionStatus:
            existing?.connectionStatus ||
            (hasSavedConfig ? 'disconnected' : isInPicklist ? 'connected' : 'disconnected'),
          lastSyncedAt: existing?.lastSyncedAt,
        });
      }

      // 2. Include any custom platforms from saved config or picklist
      for (const item of savedList) {
        const key = item.id.toLowerCase();
        if (!byId.has(key)) {
          byId.set(key, {
            ...item,
            id: key,
            label: item.label || formatPlatformLabel(key),
            webhookUrl: item.webhookUrl || '/api/v1/social/simulate-inbound',
            pollingIntervalMinutes: item.pollingIntervalMinutes ?? 5,
          });
        }
      }

      for (const pickId of activePicklist) {
        const key = pickId.toLowerCase();
        if (!byId.has(key)) {
          byId.set(key, {
            id: key,
            label: formatPlatformLabel(key),
            enabled: true,
            handle: '',
            accountId: '',
            webhookUrl: '/api/v1/social/simulate-inbound',
            apiKeyMasked: '',
            autoReplyEnabled: false,
            pollingIntervalMinutes: 5,
            connectionStatus: 'disconnected',
          });
        }
      }

      return Array.from(byId.values());
    };
  }, [systemConfig.socialPlatforms, getPicklistValues]);

  const [platforms, setPlatforms] = useState<SocialPlatformConfig[]>(buildInitialPlatforms);
  const [revealedSecrets, setRevealedSecrets] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testFeedback, setTestFeedback] = useState<Record<string, { ok: boolean; msg: string }>>({});
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Custom platform creation form
  const [newSlug, setNewSlug] = useState('');
  const [newLabel, setNewLabel] = useState('');

  useEffect(() => {
    setPlatforms(buildInitialPlatforms());
  }, [buildInitialPlatforms]);

  const enabledCount = platforms.filter((p) => p.enabled).length;
  const connectedCount = platforms.filter((p) => p.connectionStatus === 'connected').length;

  const updatePlatform = (id: string, patch: Partial<SocialPlatformConfig>) => {
    setPlatforms((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...patch } : p))
    );
  };

  const handleToggleEnabled = (id: string) => {
    setPlatforms((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const nextEnabled = !p.enabled;
        return {
          ...p,
          enabled: nextEnabled,
          connectionStatus: !nextEnabled
            ? 'disconnected'
            : p.connectionStatus === 'disconnected' && (p.apiKeyMasked || p.handle)
              ? 'needs_attention'
              : p.connectionStatus,
        };
      })
    );
  };

  const handleCopyWebhook = async (id: string, relativePath: string) => {
    const fullUrl = `${window.location.origin}${relativePath}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 2000);
    } catch {
      setErrorMsg('Unable to copy webhook URL to clipboard.');
    }
  };

  const handleSendTestMention = async (platform: SocialPlatformConfig) => {
    setTestingId(platform.id);
    setTestFeedback((prev) => {
      const next = { ...prev };
      delete next[platform.id];
      return next;
    });
    try {
      await socialApi.simulateInbound({
        platform: platform.id,
        authorName: `${platform.label} Diagnostics`,
        authorHandle: platform.handle || `@${platform.id}_test`,
        content: `Test inbound mention dispatched from Social Platform Settings for ${platform.label}.`,
        isVerified: true,
      });
      const nowIso = new Date().toISOString();
      updatePlatform(platform.id, {
        enabled: true,
        connectionStatus: 'connected',
        lastSyncedAt: nowIso,
      });
      setTestFeedback((prev) => ({
        ...prev,
        [platform.id]: { ok: true, msg: 'Test mention captured in Social Hub!' },
      }));
    } catch (err: any) {
      updatePlatform(platform.id, { connectionStatus: 'needs_attention' });
      setTestFeedback((prev) => ({
        ...prev,
        [platform.id]: { ok: false, msg: err?.message || 'Test mention dispatch failed.' },
      }));
    } finally {
      setTestingId(null);
    }
  };

  const handleAddCustomPlatform = (e: React.FormEvent) => {
    e.preventDefault();
    const slug = newSlug
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, '_')
      .replace(/^_+|_+$/g, '');
    const label = newLabel.trim() || formatPlatformLabel(slug);
    if (!slug) {
      setErrorMsg('Please enter a valid platform slug (e.g. tiktok, threads, bluesky).');
      return;
    }
    if (platforms.some((p) => p.id === slug)) {
      setErrorMsg(`Platform "${slug}" already exists.`);
      return;
    }

    setErrorMsg('');
    setPlatforms((prev) => [
      ...prev,
      {
        id: slug,
        label,
        enabled: true,
        handle: '',
        accountId: '',
        webhookUrl: '/api/v1/social/simulate-inbound',
        apiKeyMasked: '',
        autoReplyEnabled: false,
        pollingIntervalMinutes: 5,
        connectionStatus: 'needs_attention',
      },
    ]);
    setNewSlug('');
    setNewLabel('');
  };

  const handleRemovePlatform = (id: string) => {
    if (DEFAULT_PLATFORM_IDS.has(id)) return;
    setPlatforms((prev) => prev.filter((p) => p.id !== id));
  };

  const handleResetDefaults = () => {
    setErrorMsg('');
    setPlatforms(
      DEFAULT_SOCIAL_PLATFORMS.map((spec) => ({
        id: spec.id,
        label: spec.label,
        enabled: true,
        handle: spec.defaultHandle,
        accountId: '',
        webhookUrl: '/api/v1/social/simulate-inbound',
        apiKeyMasked: '',
        autoReplyEnabled: false,
        pollingIntervalMinutes: 5,
        connectionStatus: 'disconnected',
      }))
    );
  };

  const handleSave = async () => {
    const enabledPlatformIds = platforms.filter((p) => p.enabled).map((p) => p.id);
    if (enabledPlatformIds.length === 0) {
      setErrorMsg('Enable at least one social media platform for the Social Listening Hub.');
      return;
    }

    setSaving(true);
    setSaveSuccess(false);
    setErrorMsg('');
    try {
      await saveSystemConfigPatch({
        socialPlatforms: platforms,
        systemPicklists: {
          ...(systemConfig.systemPicklists || {}),
          'social.platform': enabledPlatformIds,
        },
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save social media platform settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-100 tracking-tight flex items-center gap-2">
            <Radio className="w-5 h-5 text-indigo-400" />
            Social Media Platforms & Channel Credentials
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Configure connected channels, brand handles, polling cadence, and webhook ingestion for the{' '}
            <Link to="/social" className="text-indigo-400 hover:text-indigo-300 underline">
              Social Listening Hub
            </Link>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {saveSuccess && (
            <span className="text-xs text-emerald-400 flex items-center gap-1 font-semibold">
              <CheckCircle2 className="w-4 h-4" /> Platforms Synced Live!
            </span>
          )}
          <Link
            to="/social"
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <ExternalLink className="w-3.5 h-3.5 text-indigo-400" />
            <span>Open Social Hub</span>
          </Link>
          <button
            type="button"
            onClick={handleResetDefaults}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition shadow-md shadow-indigo-600/20 flex items-center gap-1.5 disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>{saving ? 'Saving...' : 'Save Social Platforms'}</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-mono uppercase text-slate-400">Enabled Channels</p>
            <p className="text-lg font-bold text-white mt-0.5">
              {enabledCount} / {platforms.length}
            </p>
          </div>
          <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center">
            <Radio className="w-4 h-4" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-mono uppercase text-slate-400">Connected Streams</p>
            <p className="text-lg font-bold text-emerald-400 mt-0.5">{connectedCount} Live</p>
          </div>
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center">
            <Wifi className="w-4 h-4" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-mono uppercase text-slate-400">Auto-Reply Enabled</p>
            <p className="text-lg font-bold text-amber-300 mt-0.5">
              {platforms.filter((p) => p.enabled && p.autoReplyEnabled).length} Channels
            </p>
          </div>
          <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center">
            <Send className="w-4 h-4" />
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Platform Cards Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {platforms.map((platform) => {
          const spec = DEFAULT_SOCIAL_PLATFORMS.find((d) => d.id === platform.id);
          const isDefault = DEFAULT_PLATFORM_IDS.has(platform.id);
          const isSecretVisible = Boolean(revealedSecrets[platform.id]);
          const feedback = testFeedback[platform.id];
          const webhookPath = platform.webhookUrl || '/api/v1/social/simulate-inbound';

          return (
            <div
              key={platform.id}
              className={clsx(
                'p-5 rounded-2xl border transition-all space-y-4 backdrop-blur-md',
                platform.enabled
                  ? 'bg-slate-900/70 border-slate-800 hover:border-slate-700'
                  : 'bg-slate-950/50 border-slate-800/60 opacity-75'
              )}
            >
              {/* Card Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-slate-800/80 border border-slate-700 flex items-center justify-center flex-shrink-0">
                    <PlatformBadgeIcon platform={platform.id} className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-white truncate">{platform.label}</h3>
                      <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-[10px] font-mono text-slate-400">
                        {platform.id}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      {platform.connectionStatus === 'connected' ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                          <Wifi className="w-3 h-3" /> Connected
                        </span>
                      ) : platform.connectionStatus === 'needs_attention' ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-300 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full">
                          <AlertTriangle className="w-3 h-3" /> Needs Attention
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400 bg-slate-800 border border-slate-700 px-2 py-0.5 rounded-full">
                          <WifiOff className="w-3 h-3" /> Disconnected
                        </span>
                      )}
                      {platform.lastSyncedAt && (
                        <span className="text-[10px] text-slate-500 font-mono">
                          Last synced: {new Date(platform.lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  {!isDefault && (
                    <button
                      type="button"
                      onClick={() => handleRemovePlatform(platform.id)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800 transition"
                      title="Remove custom platform"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={platform.enabled}
                    onClick={() => handleToggleEnabled(platform.id)}
                    className={clsx(
                      'relative inline-flex h-6 w-11 items-center rounded-full transition-colors border',
                      platform.enabled
                        ? 'bg-indigo-600 border-indigo-500'
                        : 'bg-slate-800 border-slate-700'
                    )}
                    title={platform.enabled ? 'Disable in Social Hub' : 'Enable in Social Hub'}
                  >
                    <span
                      className={clsx(
                        'inline-block h-4 w-4 transform rounded-full bg-white transition-transform',
                        platform.enabled ? 'translate-x-6' : 'translate-x-1'
                      )}
                    />
                  </button>
                </div>
              </div>

              {/* Fields Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-400">Brand Handle / Identity</label>
                  <input
                    type="text"
                    value={platform.handle || ''}
                    placeholder={spec?.defaultHandle || '@brand_handle'}
                    onChange={(e) => updatePlatform(platform.id, { handle: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 placeholder-slate-600 focus:outline-none focus:border-indigo-500 font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-400">
                    {spec?.accountIdLabel || 'Account / Page ID'}
                  </label>
                  <input
                    type="text"
                    value={platform.accountId || ''}
                    placeholder={spec?.accountIdPlaceholder || 'External channel ID'}
                    onChange={(e) => updatePlatform(platform.id, { accountId: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 placeholder-slate-600 focus:outline-none focus:border-indigo-500 font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-400">API / Access Token</label>
                  <div className="relative">
                    <input
                      type={isSecretVisible ? 'text' : 'password'}
                      value={platform.apiKeyMasked || ''}
                      placeholder="Enter bearer token or webhook secret..."
                      onChange={(e) => updatePlatform(platform.id, { apiKeyMasked: e.target.value })}
                      className="w-full pl-3 pr-8 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 placeholder-slate-600 focus:outline-none focus:border-indigo-500 font-mono"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setRevealedSecrets((prev) => ({
                          ...prev,
                          [platform.id]: !prev[platform.id],
                        }))
                      }
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                      title={isSecretVisible ? 'Hide token' : 'Reveal token'}
                    >
                      {isSecretVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400">Poll Interval (min)</label>
                    <input
                      type="number"
                      min={1}
                      max={1440}
                      value={platform.pollingIntervalMinutes ?? 5}
                      onChange={(e) =>
                        updatePlatform(platform.id, {
                          pollingIntervalMinutes: Math.max(1, Number(e.target.value) || 5),
                        })
                      }
                      className="w-full px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400">Auto-Reply</label>
                    <button
                      type="button"
                      onClick={() =>
                        updatePlatform(platform.id, {
                          autoReplyEnabled: !platform.autoReplyEnabled,
                        })
                      }
                      className={clsx(
                        'w-full px-3 py-1.5 rounded-xl border text-xs font-semibold transition',
                        platform.autoReplyEnabled
                          ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                      )}
                    >
                      {platform.autoReplyEnabled ? 'Enabled' : 'Manual'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Webhook Endpoint + Test Action */}
              <div className="pt-2 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-1.5 min-w-0 flex-1 bg-slate-950/80 border border-slate-800 rounded-xl px-2.5 py-1.5">
                  <span className="text-[10px] font-mono text-slate-500 uppercase shrink-0">Webhook:</span>
                  <code className="text-[11px] font-mono text-indigo-300 truncate">{webhookPath}</code>
                  <button
                    type="button"
                    onClick={() => handleCopyWebhook(platform.id, webhookPath)}
                    className="ml-auto p-1 text-slate-400 hover:text-white flex-shrink-0"
                    title="Copy full webhook URL"
                  >
                    {copiedId === platform.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleSendTestMention(platform)}
                  disabled={testingId === platform.id}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5 transition disabled:opacity-50 shrink-0"
                >
                  {testingId === platform.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-400" />
                  ) : (
                    <Send className="w-3.5 h-3.5 text-indigo-400" />
                  )}
                  <span>Send Test Mention</span>
                </button>
              </div>

              {feedback && (
                <div
                  className={clsx(
                    'text-[11px] px-3 py-1.5 rounded-lg border flex items-center gap-1.5',
                    feedback.ok
                      ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
                      : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
                  )}
                >
                  {feedback.ok ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{feedback.msg}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Add Custom Platform Form */}
      <form
        onSubmit={handleAddCustomPlatform}
        className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 flex flex-wrap items-center gap-3"
      >
        <div className="text-xs font-bold text-slate-300 mr-2">Add Custom Platform:</div>
        <input
          type="text"
          placeholder="Platform slug (e.g. tiktok, threads, bluesky)"
          value={newSlug}
          onChange={(e) => setNewSlug(e.target.value)}
          className="flex-1 min-w-[200px] px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-xl text-white placeholder-slate-500 font-mono focus:outline-none focus:border-indigo-500"
        />
        <input
          type="text"
          placeholder="Display Label (e.g. TikTok Business)"
          value={newLabel}
          onChange={(e) => setNewLabel(e.target.value)}
          className="flex-1 min-w-[200px] px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
        />
        <button
          type="submit"
          className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-indigo-300 text-xs font-bold flex items-center gap-1.5 transition"
        >
          <Plus className="w-3.5 h-3.5" /> Add Platform
        </button>
      </form>
    </div>
  );
};

export default SocialPlatformsConfig;
