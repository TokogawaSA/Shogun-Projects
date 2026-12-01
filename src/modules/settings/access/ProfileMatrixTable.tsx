import React, { useState, useEffect, useMemo } from 'react';
import {
  KeyRound,
  Save,
  CheckCircle2,
  Loader2,
  Layers,
  Plus,
} from 'lucide-react';
import { apiClient } from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import {
  Profile,
  SupportedModule,
  FieldPermissionLevel,
  ModuleCrudPermissions,
} from '../../../types/settings';
import { MODULE_LIST } from '../../../config/moduleRegistry';
import { useSettings } from '../../../context/SettingsContext';

export const ProfileMatrixTable: React.FC = () => {
  const { user } = useAuth();
  const { getModuleCustomFields, getStandardFields, getModuleMeta, refreshSettings } = useSettings();
  const tenantId = user?.tenantId || 'tenant-default';

  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [selectedProfileId, setSelectedProfileId] = useState<string>('admin_profile');
  const [activeTab, setActiveTab] = useState<'module_crud' | 'field_security'>('module_crud');
  const [selectedFieldModule, setSelectedFieldModule] = useState<SupportedModule>('deals');
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const loadProfiles = async () => {
      try {
        const res = await apiClient.get<Profile[]>('/settings/profiles').catch(() => []);
        if (Array.isArray(res) && res.length > 0 && isMounted) {
          setProfiles(res);
          if (!res.some((p) => p.id === selectedProfileId)) {
            setSelectedProfileId(res[0].id);
          }
        } else if (isMounted) {
          const defaultProfile: Profile = {
            id: 'standard_profile',
            name: 'Standard Operator Profile',
            description: 'Default workspace member permissions across all 11 modules.',
            modulePermissions: {},
            fieldPermissions: {},
          };
          setProfiles([defaultProfile]);
          setSelectedProfileId(defaultProfile.id);
        }
      } catch {
        // Ignore
      }
    };

    loadProfiles();
    return () => {
      isMounted = false;
    };
  }, [tenantId]);

  const currentProfile = profiles.find((p) => p.id === selectedProfileId);

  const moduleFieldsList = useMemo(() => {
    const std = getStandardFields(selectedFieldModule).map((f) => ({
      key: f.key,
      label: f.isHidden ? `${f.label} (Hidden in Layout)` : f.label,
      isCustom: false,
    }));
    const custom = getModuleCustomFields(selectedFieldModule).map((cf) => ({
      key: `customFields.${cf.fieldId}`,
      label: `${cf.label} (Custom)`,
      isCustom: true,
    }));
    return [...std, ...custom];
  }, [selectedFieldModule, getStandardFields, getModuleCustomFields]);

  const handleCreateProfile = () => {
    const name = prompt('Enter new profile name (e.g. Sales Representative, Project Manager):');
    if (!name || !name.trim()) return;
    const newProf: Profile = {
      id: `prof_${Date.now()}`,
      name: name.trim(),
      description: `Custom security profile: ${name.trim()}`,
      modulePermissions: {},
      fieldPermissions: {},
    };
    setProfiles((prev) => [...prev, newProf]);
    setSelectedProfileId(newProf.id);
  };

  const handleToggleModulePerm = (
    moduleKey: SupportedModule,
    permKey: keyof ModuleCrudPermissions
  ) => {
    if (!currentProfile) return;

    const modulePerms = currentProfile.modulePermissions[moduleKey] || {
      view: true,
      create: true,
      edit: true,
      delete: false,
    };

    const updatedProfile: Profile = {
      ...currentProfile,
      modulePermissions: {
        ...currentProfile.modulePermissions,
        [moduleKey]: {
          ...modulePerms,
          [permKey]: !modulePerms[permKey],
        },
      },
    };

    setProfiles(profiles.map((p) => (p.id === currentProfile.id ? updatedProfile : p)));
  };

  const handleSetFieldPerm = (
    moduleKey: string,
    fieldName: string,
    level: FieldPermissionLevel
  ) => {
    if (!currentProfile) return;

    const moduleFields = currentProfile.fieldPermissions[moduleKey] || {};
    const updatedProfile: Profile = {
      ...currentProfile,
      fieldPermissions: {
        ...currentProfile.fieldPermissions,
        [moduleKey]: {
          ...moduleFields,
          [fieldName]: level,
        },
      },
    };

    setProfiles(profiles.map((p) => (p.id === currentProfile.id ? updatedProfile : p)));
  };

  const handleSaveProfile = async () => {
    if (!currentProfile) return;
    setSaving(true);
    setSaveSuccess(false);

    try {
      await apiClient.post('/settings/profiles', currentProfile);
      await refreshSettings();
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to save profile permissions:', err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-sky-400" />
            Profiles & Permissions Matrix (All {MODULE_LIST.length} Modules)
          </h2>
          <p className="text-xs text-slate-400">
            Enforce live module CRUD rights and field-level security (Read/Write, Read-Only, Hidden) across standard and custom fields.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {saveSuccess && (
            <span className="text-xs text-emerald-400 flex items-center gap-1 font-semibold">
              <CheckCircle2 className="w-4 h-4" /> Matrix Applied!
            </span>
          )}
          <button
            type="button"
            onClick={handleCreateProfile}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sky-300 text-xs font-bold flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> New Profile
          </button>
          <button
            onClick={handleSaveProfile}
            disabled={saving || !currentProfile}
            className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-all shadow-lg shadow-sky-600/20 flex items-center gap-2"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>{saving ? 'Saving Matrix...' : 'Save Profile Matrix'}</span>
          </button>
        </div>
      </div>

      {/* Profile Selector Toolbar & Tabs */}
      <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <span className="text-xs font-bold text-slate-300">Active Profile:</span>
          <select
            value={selectedProfileId}
            onChange={(e) => setSelectedProfileId(e.target.value)}
            className="px-3.5 py-1.5 text-xs font-semibold bg-slate-800 border border-slate-700 rounded-xl text-white focus:outline-none focus:border-sky-500 font-sans"
          >
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800 gap-1">
          <button
            onClick={() => setActiveTab('module_crud')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${activeTab === 'module_crud'
                ? 'bg-sky-600 text-white shadow-md shadow-sky-600/20'
                : 'text-slate-400 hover:text-white'
              }`}
          >
            Module CRUD Privileges
          </button>
          <button
            onClick={() => setActiveTab('field_security')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${activeTab === 'field_security'
                ? 'bg-sky-600 text-white shadow-md shadow-sky-600/20'
                : 'text-slate-400 hover:text-white'
              }`}
          >
            Field-Level Security
          </button>
        </div>
      </div>

      {activeTab === 'module_crud' && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden backdrop-blur-md">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-800/80 text-slate-400 uppercase font-mono text-[10px] border-b border-slate-800">
              <tr>
                <th className="px-5 py-3.5">Module Name</th>
                <th className="px-5 py-3.5">Category</th>
                <th className="px-5 py-3.5 text-center">View (Read)</th>
                <th className="px-5 py-3.5 text-center">Create (Insert)</th>
                <th className="px-5 py-3.5 text-center">Edit (Update)</th>
                <th className="px-5 py-3.5 text-center">Delete (Destroy)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {MODULE_LIST.map((m) => {
                const perms = currentProfile?.modulePermissions?.[m.id] || {
                  view: true,
                  create: true,
                  edit: true,
                  delete: false,
                };
                return (
                  <tr key={m.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="px-5 py-3.5 font-semibold text-white">
                      <div className="flex items-center gap-2">
                        <Layers className="w-4 h-4 text-sky-400" />
                        <span>{getModuleMeta(m.id).label}</span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-[11px] text-slate-400">{m.category}</td>
                    {(['view', 'create', 'edit', 'delete'] as const).map((permKey) => (
                      <td key={permKey} className="px-5 py-3.5 text-center">
                        <input
                          type="checkbox"
                          checked={Boolean(perms[permKey])}
                          onChange={() => handleToggleModulePerm(m.id, permKey)}
                          className="w-4 h-4 rounded bg-slate-800 border-slate-700 text-sky-500 focus:ring-sky-500 cursor-pointer"
                        />
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'field_security' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-400">Target Module:</span>
            <select
              value={selectedFieldModule}
              onChange={(e) => setSelectedFieldModule(e.target.value as SupportedModule)}
              className="px-3 py-1.5 text-xs bg-slate-800 border border-slate-700 rounded-xl text-white font-sans font-semibold"
            >
              {MODULE_LIST.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden backdrop-blur-md">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-800/80 text-slate-400 uppercase font-mono text-[10px] border-b border-slate-800">
                <tr>
                  <th className="px-5 py-3.5">Field Label & Key</th>
                  <th className="px-5 py-3.5 text-center">Read / Write</th>
                  <th className="px-5 py-3.5 text-center">Read Only</th>
                  <th className="px-5 py-3.5 text-center">Hidden (No Access)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {moduleFieldsList.map((field) => {
                  const currentLevel: FieldPermissionLevel =
                    currentProfile?.fieldPermissions?.[selectedFieldModule]?.[field.key] || 'read_write';

                  return (
                    <tr key={field.key} className="hover:bg-slate-800/40 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-white text-xs">{field.label}</div>
                        <div className="font-mono text-[10px] text-slate-400">{field.key}</div>
                      </td>
                      {(['read_write', 'read_only', 'hidden'] as const).map((lvl) => (
                        <td key={lvl} className="px-5 py-3.5 text-center">
                          <input
                            type="radio"
                            name={`field_${selectedFieldModule}_${field.key}`}
                            checked={currentLevel === lvl}
                            onChange={() => handleSetFieldPerm(selectedFieldModule, field.key, lvl)}
                            className="w-4 h-4 text-sky-500 bg-slate-800 border-slate-700 cursor-pointer"
                          />
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProfileMatrixTable;
