import React, { useState, useEffect } from 'react';
import { Bell, Save, CheckCircle2, Loader2, Plus, Trash2 } from 'lucide-react';
import { NotificationChannelPref, SupportedModule } from '../../../types/settings';
import { MODULE_LIST, buildDefaultNotifications } from '../../../config/moduleRegistry';
import { useSettings } from '../../../context/SettingsContext';

export const NotificationDispatcherView: React.FC = () => {
  const { systemConfig, saveSystemConfigPatch } = useSettings();
  const [channels, setChannels] = useState<NotificationChannelPref[]>(
    systemConfig.notifications || buildDefaultNotifications()
  );
  const [newEventName, setNewEventName] = useState('');
  const [newModule, setNewModule] = useState<SupportedModule>('deals');
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    if (systemConfig.notifications) {
      setChannels(systemConfig.notifications);
    }
  }, [systemConfig.notifications]);

  const toggleFlag = (id: string, key: 'inAppRealtime' | 'emailAlert' | 'webhookDispatch') => {
    setChannels((prev) =>
      prev.map((c) => (c.id === id ? { ...c, [key]: !c[key] } : c))
    );
  };

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEventName.trim()) return;
    const item: NotificationChannelPref = {
      id: `notif_${Date.now()}`,
      label: newEventName.trim(),
      event: newEventName.trim(),
      module: newModule,
      targetModule: newModule,
      inAppRealtime: true,
      emailAlert: true,
      webhookDispatch: false,
    };
    setChannels((prev) => [...prev, item]);
    setNewEventName('');
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveSuccess(false);
    try {
      await saveSystemConfigPatch({ notifications: channels });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to save notification dispatcher config:', err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-100 tracking-tight flex items-center gap-2">
            <Bell className="w-5 h-5 text-emerald-400" />
            Notification Dispatcher & Real-Time Alert Queues
          </h2>
          <p className="text-xs text-slate-400">
            Control Socket.io real-time toast alerts, SMTP emails, and webhook fan-out per domain event.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {saveSuccess && (
            <span className="text-xs text-emerald-400 flex items-center gap-1 font-semibold">
              <CheckCircle2 className="w-4 h-4" /> Dispatcher Saved!
            </span>
          )}
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-md shadow-emerald-600/20 flex items-center gap-2"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>{saving ? 'Saving...' : 'Save Dispatcher Matrix'}</span>
          </button>
        </div>
      </div>

      <form
        onSubmit={handleAddRule}
        className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 flex flex-wrap items-center gap-3"
      >
        <input
          type="text"
          placeholder="Add notification trigger label (e.g. High-Value Quote Sent)"
          value={newEventName}
          onChange={(e) => setNewEventName(e.target.value)}
          className="flex-1 min-w-[220px] px-3 py-2 text-xs bg-slate-800 border border-slate-700 rounded-xl text-white"
        />
        <select
          value={newModule}
          onChange={(e) => setNewModule(e.target.value as SupportedModule)}
          className="px-3 py-2 text-xs bg-slate-800 border border-slate-700 rounded-xl text-white"
        >
          {MODULE_LIST.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-emerald-300 text-xs font-bold flex items-center gap-1"
        >
          <Plus className="w-3.5 h-3.5" /> Add Channel
        </button>
      </form>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden backdrop-blur-md">
        <table className="w-full text-left text-xs text-slate-200">
          <thead className="bg-slate-800/80 text-slate-400 uppercase font-mono text-[10px] border-b border-slate-800">
            <tr>
              <th className="px-5 py-3.5">Domain Event</th>
              <th className="px-5 py-3.5">Module</th>
              <th className="px-5 py-3.5 text-center">In-App WebSocket</th>
              <th className="px-5 py-3.5 text-center">Email Alert</th>
              <th className="px-5 py-3.5 text-center">Outbound Webhook</th>
              <th className="px-5 py-3.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {channels.map((ch) => (
              <tr key={ch.id} className="hover:bg-slate-800/40 transition-colors">
                <td className="px-5 py-3.5 font-semibold text-white">{ch.event || ch.label}</td>
                <td className="px-5 py-3.5">
                  <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300 font-mono text-[10px] uppercase">
                    {ch.targetModule || ch.module}
                  </span>
                </td>
                {(['inAppRealtime', 'emailAlert', 'webhookDispatch'] as const).map((flag) => (
                  <td key={flag} className="px-5 py-3.5 text-center">
                    <input
                      type="checkbox"
                      checked={ch[flag]}
                      onChange={() => toggleFlag(ch.id, flag)}
                      className="w-4 h-4 rounded bg-slate-800 border-slate-700 text-emerald-500 cursor-pointer"
                    />
                  </td>
                ))}
                <td className="px-5 py-3.5 text-right">
                  <button
                    type="button"
                    onClick={() => setChannels((prev) => prev.filter((item) => item.id !== ch.id))}
                    className="p-1 text-slate-500 hover:text-rose-400"
                    title="Remove Channel"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
