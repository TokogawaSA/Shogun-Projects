import React, { useState, useEffect, useMemo } from 'react';
import DOMPurify from 'dompurify';
import {
  FileCode,
  Plus,
  Trash2,
  Save,
  Eye,
  Code2,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { apiClient } from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import { EmailTemplate, SupportedModule } from '../../../types/settings';
import { MODULE_LIST, MODULE_REGISTRY } from '../../../config/moduleRegistry';
import { useSettings } from '../../../context/SettingsContext';

export const EmailTemplateEditor: React.FC = () => {
  const { user } = useAuth();
  const { getModuleCustomFields, getStandardFields } = useSettings();
  const tenantId = user?.tenantId || 'tenant-default';

  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);

  const [templateName, setTemplateName] = useState('');
  const [targetModule, setTargetModule] = useState<SupportedModule>('deals');
  const [subject, setSubject] = useState('');
  const [htmlBody, setHtmlBody] = useState('');
  const [previewMode, setPreviewMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const availableTokens = useMemo(() => {
    const stdTokens = getStandardFields(targetModule)
      .filter((f) => !f.isHidden)
      .map((f) => ({
        label: f.label,
        token: `{{${f.key}}}`,
      }));
    const customTokens = getModuleCustomFields(targetModule).map((cf) => ({
      label: cf.label,
      token: `{{customFields.${cf.fieldId}}}`,
    }));
    return [
      ...stdTokens,
      ...customTokens,
      { label: 'Current User', token: '{{user.displayName}}' },
    ];
  }, [targetModule, getStandardFields, getModuleCustomFields]);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);

    const loadTemplates = async () => {
      try {
        const res = await apiClient.get<EmailTemplate[]>('/settings/templates').catch(() => []);
        if (Array.isArray(res) && res.length > 0 && isMounted) {
          setTemplates(res);
          if (!selectedTemplateId) {
            loadTemplateIntoEditor(res[0]);
          }
        } else if (isMounted) {
          setTemplates([]);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadTemplates();
    return () => {
      isMounted = false;
    };
  }, [tenantId]);

  const loadTemplateIntoEditor = (tpl: EmailTemplate) => {
    setSelectedTemplateId(tpl.id);
    setTemplateName(tpl.name || '');
    setTargetModule((tpl.targetModule as SupportedModule) || (tpl.module as SupportedModule) || 'deals');
    setSubject(tpl.subject || '');
    setHtmlBody(tpl.htmlBody || tpl.bodyHtml || '');
    setPreviewMode(false);
  };

  const handleNewTemplate = () => {
    const newId = `tpl_${Date.now()}`;
    const modMeta = MODULE_REGISTRY[targetModule];
    setSelectedTemplateId(newId);
    setTemplateName(`New ${modMeta.singularLabel} Notification`);
    setSubject(`Update regarding {{${modMeta.primaryDisplayField}}}`);
    setHtmlBody(
      `<div style="font-family: sans-serif; padding: 20px; color: #1e293b;">\n  <h2>${modMeta.singularLabel} Update</h2>\n  <p>Record: <strong>{{${modMeta.primaryDisplayField}}}</strong></p>\n</div>`
    );
    setPreviewMode(false);
  };

  const insertToken = (token: string) => {
    setHtmlBody((prev) => `${prev} ${token}`);
  };

  const handleSaveTemplate = async () => {
    if (!templateName.trim() || !selectedTemplateId) return;

    setSaving(true);
    setSaveSuccess(false);

    const templateData: EmailTemplate = {
      id: selectedTemplateId,
      name: templateName.trim(),
      targetModule,
      subject,
      htmlBody,
      updatedAt: new Date().toISOString(),
      updatedBy: user?.uid || 'system',
    };

    try {
      await apiClient.post('/settings/templates', templateData);
      setTemplates((prev) => {
        const existing = prev.some((t) => t.id === selectedTemplateId);
        if (existing) {
          return prev.map((t) => (t.id === selectedTemplateId ? templateData : t));
        }
        return [templateData, ...prev];
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to save email template:', err);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTemplate = async (templateId: string) => {
    if (!confirm('Are you sure you want to delete this email template?')) return;
    try {
      await apiClient.delete(`/settings/templates/${templateId}`);
      setTemplates(templates.filter((t) => t.id !== templateId));
      if (selectedTemplateId === templateId) {
        setSelectedTemplateId(null);
      }
    } catch (err) {
      console.error('Failed to delete template:', err);
    }
  };

  const getRenderedPreview = () => {
    let rendered = htmlBody;
    const sample: Record<string, any> = {
      ...MODULE_REGISTRY[targetModule].samplePayload,
      'user.displayName': user?.displayName || 'Alex Mercer',
    };

    rendered = rendered.replace(/\{\{([\w.]+)\}\}/g, (match, key) => {
      if (key in sample) return String(sample[key]);
      const parts = key.split('.');
      let cur: any = sample;
      for (const p of parts) {
        cur = cur?.[p];
      }
      return cur !== undefined ? String(cur) : match;
    });

    return rendered;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <FileCode className="w-5 h-5 text-sky-400" />
            Email Templates & Merge Token Designer
          </h2>
          <p className="text-xs text-slate-400">
            Author reusable HTML templates with standard and custom field merge tokens across all 11 modules.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {saveSuccess && (
            <span className="text-xs text-emerald-400 flex items-center gap-1 font-semibold">
              <CheckCircle2 className="w-4 h-4" /> Template Saved!
            </span>
          )}

          <button
            type="button"
            onClick={handleNewTemplate}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sky-300 hover:text-white text-xs font-bold transition-all flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Template</span>
          </button>

          <button
            type="button"
            onClick={handleSaveTemplate}
            disabled={saving || !selectedTemplateId}
            className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-all shadow-lg shadow-sky-600/20 flex items-center gap-2"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>{saving ? 'Saving...' : 'Save Template'}</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="p-12 text-center text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin text-sky-400 mx-auto mb-2" />
          <p className="text-xs">Loading templates catalogue...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <div className="lg:col-span-1 space-y-2">
            <h3 className="text-xs font-bold text-slate-400 uppercase font-mono px-1">
              Template Roster ({templates.length})
            </h3>
            <div className="space-y-1.5">
              {templates.map((tpl) => (
                <div
                  key={tpl.id}
                  onClick={() => loadTemplateIntoEditor(tpl)}
                  className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center justify-between group ${selectedTemplateId === tpl.id
                    ? 'bg-sky-500/10 border-sky-500/40 text-white shadow-md shadow-sky-500/10'
                    : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">{tpl.name}</p>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-400 font-mono uppercase mt-1 inline-block">
                      {tpl.targetModule}
                    </span>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteTemplate(tpl.id);
                    }}
                    className="p-1 text-slate-500 hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-opacity"
                    title="Delete Template"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {selectedTemplateId ? (
            <div className="lg:col-span-3 space-y-4">
              <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-4 backdrop-blur-md">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2 space-y-1.5">
                    <label className="text-xs font-semibold text-slate-300">Template Title</label>
                    <input
                      type="text"
                      value={templateName}
                      onChange={(e) => setTemplateName(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-slate-800 border border-slate-700 rounded-xl text-white focus:outline-none focus:border-sky-500"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-300">Target Module</label>
                    <select
                      value={targetModule}
                      onChange={(e) => setTargetModule(e.target.value as SupportedModule)}
                      className="w-full px-3 py-2 text-xs bg-slate-800 border border-slate-700 rounded-xl text-white focus:outline-none focus:border-sky-500 font-sans"
                    >
                      {MODULE_LIST.map((mod) => (
                        <option key={mod.id} value={mod.id}>
                          {mod.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">Email Subject Line</label>
                  <input
                    type="text"
                    placeholder="Subject with merge tokens..."
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-800 border border-slate-700 rounded-xl text-white font-mono focus:outline-none focus:border-sky-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-slate-400 uppercase font-mono">
                    Available Merge Tokens for {MODULE_REGISTRY[targetModule].label}
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {availableTokens.map((t) => (
                      <button
                        key={t.token}
                        type="button"
                        onClick={() => insertToken(t.token)}
                        title={t.label}
                        className="px-2.5 py-1 rounded-lg bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/25 text-sky-300 text-[11px] font-mono transition-colors flex items-center gap-1"
                      >
                        <span>+</span>
                        <span>{t.token}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
                      <button
                        type="button"
                        onClick={() => setPreviewMode(false)}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${!previewMode ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                          }`}
                      >
                        <Code2 className="w-3.5 h-3.5" />
                        <span>HTML Source</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewMode(true)}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${previewMode ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                          }`}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Live Merged Preview</span>
                      </button>
                    </div>
                  </div>

                  {!previewMode ? (
                    <textarea
                      rows={12}
                      value={htmlBody}
                      onChange={(e) => setHtmlBody(e.target.value)}
                      className="w-full p-4 text-xs font-mono bg-slate-950 border border-slate-800 rounded-xl text-sky-200 focus:outline-none focus:border-sky-500 leading-relaxed"
                    />
                  ) : (
                    <div className="rounded-xl bg-white border border-slate-300 min-h-[300px] overflow-hidden shadow-inner">
                      <iframe
                        title="Sanitized Email Template Preview"
                        sandbox=""
                        srcDoc={DOMPurify.sanitize(getRenderedPreview(), { WHOLE_DOCUMENT: false })}
                        className="w-full min-h-[300px] border-0 bg-white"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="lg:col-span-3 p-12 rounded-2xl bg-slate-900/40 border border-slate-800 text-center text-slate-500">
              Select an email template on the left or click "New Template" to begin.
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default EmailTemplateEditor;
