import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiClient } from '../services/api';
import { useAuth } from './AuthContext';
import {
  CustomField,
  FieldPermissionLevel,
  LayoutBlock,
  ModuleCrudPermissions,
  ModuleName,
  ModuleSchema,
  Profile,
  StandardFieldOverride,
  SupportedModule,
  SystemConfig,
} from '../types/settings';
import {
  ALL_SUPPORTED_MODULES,
  buildDefaultActiveModules,
  buildDefaultAutoNumbering,
  buildDefaultCronJobs,
  buildDefaultNotifications,
  buildDefaultSharingRules,
  buildDefaultSystemPicklists,
  buildDefaultWebhooks,
  EffectiveStandardFieldMeta,
  MODULE_REGISTRY,
  ModuleRegistryDefinition,
} from '../config/moduleRegistry';

export interface SettingsContextValue {
  loading: boolean;
  systemConfig: SystemConfig;
  schemasByModule: Record<string, ModuleSchema>;
  schemas: Record<string, ModuleSchema>;
  profiles: Profile[];
  isModuleActive: (module: SupportedModule) => boolean;
  getModuleMeta: (module: SupportedModule) => ModuleRegistryDefinition;
  getModuleSchema: (module: SupportedModule) => ModuleSchema;
  getModuleCustomFields: (module: SupportedModule) => CustomField[];
  getStandardFieldOverrides: (module: SupportedModule) => Record<string, StandardFieldOverride>;
  getStandardFields: (module: SupportedModule) => EffectiveStandardFieldMeta[];
  getStandardField: (module: SupportedModule, fieldName: string) => EffectiveStandardFieldMeta | undefined;
  getPicklistValues: (module: SupportedModule, fieldName: string) => string[];
  getNextFormattedId: (module: SupportedModule) => string;
  canPerformModuleAction: (
    module: SupportedModule,
    action: keyof ModuleCrudPermissions
  ) => boolean;
  getFieldPermission: (module: SupportedModule, fieldName: string) => FieldPermissionLevel;
  refreshSettings: () => Promise<void>;
  saveSystemConfigPatch: (patch: Partial<SystemConfig>) => Promise<SystemConfig>;
  saveModuleSchema: (
    module: SupportedModule,
    schema: {
      moduleName?: ModuleName;
      blocks: LayoutBlock[];
      fields: CustomField[];
      standardFieldOverrides?: Record<string, StandardFieldOverride>;
    }
  ) => Promise<ModuleSchema>;
}

const DEFAULT_SYSTEM_CONFIG: SystemConfig = {
  companyDetails: {
    name: 'NU-SUITE',
    domain: 'nu-suite.app',
    logoUrl: '/nu-suite-logo.png',
    timezone: 'UTC+02:00 (Africa/Johannesburg - SAST)',
    currency: 'ZAR (R)',
    fiscalYearStart: 'March',
  },
  activeModules: buildDefaultActiveModules(),
  autoNumbering: buildDefaultAutoNumbering(),
  sharingRules: buildDefaultSharingRules(),
  notifications: buildDefaultNotifications(),
  cronJobs: buildDefaultCronJobs(),
  webhooks: buildDefaultWebhooks(),
  systemPicklists: buildDefaultSystemPicklists(),
  standardFieldOverrides: {},
  moduleOverrides: {},
  socialPlatforms: [],
  appearance: {
    themeMode: 'dark',
  },
};

function mergeStandardFields(
  module: SupportedModule,
  overrides?: Record<string, StandardFieldOverride>
): EffectiveStandardFieldMeta[] {
  const baseFields = MODULE_REGISTRY[module]?.standardFields || [];
  const modOverrides = overrides || {};

  return baseFields
    .map((sf, idx) => {
      const ov = modOverrides[sf.key] || modOverrides[sf.name] || {};
      const hasOverride = Object.keys(ov).some(
        (k) => (ov as Record<string, any>)[k] !== undefined
      );
      return {
        ...sf,
        defaultLabel: sf.label,
        defaultIsRequired: Boolean(sf.isRequired),
        defaultIsReadOnly: Boolean(sf.isReadOnly),
        label: ov.label !== undefined && ov.label.trim() !== '' ? ov.label : sf.label,
        isRequired: ov.isRequired !== undefined ? ov.isRequired : Boolean(sf.isRequired),
        isReadOnly: ov.isReadOnly !== undefined ? ov.isReadOnly : Boolean(sf.isReadOnly),
        isHidden: Boolean(ov.isHidden),
        placeholder: ov.placeholder !== undefined ? ov.placeholder : sf.placeholder,
        tooltip: ov.tooltip !== undefined ? ov.tooltip : sf.tooltip,
        defaultValue: ov.defaultValue !== undefined ? ov.defaultValue : sf.defaultValue,
        sortOrder: ov.sortOrder !== undefined ? ov.sortOrder : idx + 1,
        isCustomized: hasOverride,
      };
    })
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

function normalizeSystemPicklists(raw: any): Record<string, string[]> {
  const result: Record<string, string[]> = {
    ...buildDefaultSystemPicklists(),
  };
  if (!raw || typeof raw !== 'object') return result;

  for (const [key, val] of Object.entries(raw)) {
    if (Array.isArray(val)) {
      result[key] = val.map((v) => String(v));
    } else if (val && typeof val === 'object') {
      const entries = Object.entries(val as Record<string, any>);
      if (key.includes('.') && entries.length > 0 && entries.every(([k]) => /^\d+$/.test(k))) {
        result[key] = entries
          .sort((a, b) => Number(a[0]) - Number(b[0]))
          .map(([, v]) => String(v));
      } else {
        for (const [subKey, subVal] of entries) {
          if (Array.isArray(subVal)) {
            result[`${key}.${subKey}`] = subVal.map((v) => String(v));
          }
        }
      }
    }
  }
  return result;
}

const SettingsContext = createContext<SettingsContextValue | undefined>(undefined);

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, token } = useAuth();
  const [loading, setLoading] = useState<boolean>(false);
  const [systemConfig, setSystemConfig] = useState<SystemConfig>(DEFAULT_SYSTEM_CONFIG);
  const [schemasByModule, setSchemasByModule] = useState<Record<string, ModuleSchema>>({});
  const [profiles, setProfiles] = useState<Profile[]>([]);

  const hydrateSystemConfig = useCallback((raw: any): SystemConfig => {
    if (!raw) return DEFAULT_SYSTEM_CONFIG;
    const companyRaw = raw.companyDetails || {};
    return {
      tenantId: raw.tenantId,
      companyDetails: {
        ...DEFAULT_SYSTEM_CONFIG.companyDetails,
        ...companyRaw,
      },
      activeModules: {
        ...buildDefaultActiveModules(),
        ...(raw.activeModules || {}),
      },
      autoNumbering: {
        ...buildDefaultAutoNumbering(),
        ...(raw.autoNumbering || {}),
      },
      sharingRules: {
        ...buildDefaultSharingRules(),
        ...(raw.sharingRules || companyRaw._sharingRules || {}),
      },
      notifications:
        raw.notifications ||
        companyRaw._notifications ||
        buildDefaultNotifications(),
      cronJobs:
        raw.cronJobs ||
        companyRaw._cronJobs ||
        buildDefaultCronJobs(),
      webhooks:
        raw.webhooks ||
        companyRaw._webhooks ||
        buildDefaultWebhooks(),
      systemPicklists: normalizeSystemPicklists(
        raw.systemPicklists || companyRaw._systemPicklists
      ),
      standardFieldOverrides:
        raw.standardFieldOverrides || companyRaw._standardFieldOverrides || {},
      moduleOverrides:
        raw.moduleOverrides || companyRaw._moduleOverrides || {},
      socialPlatforms:
        raw.socialPlatforms || companyRaw._socialPlatforms || [],
      appearance: {
        themeMode:
          raw.appearance?.themeMode === 'light' ||
          raw.appearance?.themeMode === 'dark' ||
          raw.appearance?.themeMode === 'system'
            ? raw.appearance.themeMode
            : companyRaw._appearance?.themeMode === 'light' ||
              companyRaw._appearance?.themeMode === 'dark' ||
              companyRaw._appearance?.themeMode === 'system'
              ? companyRaw._appearance.themeMode
              : 'dark',
      },
      updatedAt: raw.updatedAt,
      updatedBy: raw.updatedBy,
    };
  }, []);

  const hasSession = Boolean(token || user?.uid);
  const activeTenantId = user?.tenantId || null;

  const refreshSettings = useCallback(async () => {
    if (!hasSession) return;
    setLoading(true);
    try {
      const [sysRes, schemasRes, profilesRes] = await Promise.all([
        apiClient.get<any>('/settings/system').catch(() => null),
        apiClient.get<ModuleSchema[]>('/settings/schemas').catch(() => []),
        apiClient.get<Profile[]>('/settings/profiles').catch(() => []),
      ]);

      if (sysRes) {
        const hydrated = hydrateSystemConfig(sysRes);
        setSystemConfig(hydrated);
        if (hydrated.companyDetails?.currency || hydrated.companyDetails?.fiscalYearStart) {
          if (hydrated.companyDetails.currency) {
            localStorage.setItem('shogun_system_currency', hydrated.companyDetails.currency);
          }
          if (hydrated.companyDetails.fiscalYearStart) {
            localStorage.setItem(
              'shogun_system_fiscal_start',
              hydrated.companyDetails.fiscalYearStart
            );
          }
          window.dispatchEvent(
            new CustomEvent('shogun-currency-updated', {
              detail: {
                currency: hydrated.companyDetails.currency,
                fiscalYearStart: hydrated.companyDetails.fiscalYearStart,
              },
            })
          );
        }
        if (hydrated.appearance?.themeMode) {
          window.dispatchEvent(
            new CustomEvent('nu-suite-theme-updated', {
              detail: { themeMode: hydrated.appearance.themeMode },
            })
          );
        }
      }

      if (Array.isArray(schemasRes)) {
        const map: Record<string, ModuleSchema> = {};
        for (const s of schemasRes) {
          if (s?.moduleName) {
            map[s.moduleName] = {
              ...s,
              blocks: Array.isArray(s.blocks)
                ? [...s.blocks].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
                : [],
              fields: Array.isArray(s.fields)
                ? [...s.fields].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
                : [],
            };
          }
        }
        setSchemasByModule(map);
      }

      if (Array.isArray(profilesRes)) {
        setProfiles(profilesRes);
      }
    } finally {
      setLoading(false);
    }
  }, [hasSession, activeTenantId, hydrateSystemConfig]);

  useEffect(() => {
    if (hasSession) {
      void refreshSettings();
    }
  }, [hasSession, activeTenantId, refreshSettings]);

  const isModuleActive = useCallback(
    (module: SupportedModule): boolean => {
      return systemConfig.activeModules?.[module] !== false;
    },
    [systemConfig.activeModules]
  );

  const getModuleMeta = useCallback(
    (module: SupportedModule): ModuleRegistryDefinition => {
      const base = MODULE_REGISTRY[module];
      const ov = systemConfig.moduleOverrides?.[module];
      if (!ov) return base;
      return {
        ...base,
        label: ov.label?.trim() || base.label,
        singularLabel: ov.singularLabel?.trim() || base.singularLabel,
        shortLabel: ov.shortLabel?.trim() || base.shortLabel,
        description: ov.description?.trim() || base.description,
      };
    },
    [systemConfig.moduleOverrides]
  );

  const getModuleSchema = useCallback(
    (module: SupportedModule): ModuleSchema => {
      const base = schemasByModule[module] || {
        moduleName: module,
        blocks: [],
        fields: [],
      };
      return {
        ...base,
        standardFieldOverrides:
          systemConfig.standardFieldOverrides?.[module] ||
          base.standardFieldOverrides ||
          {},
      };
    },
    [schemasByModule, systemConfig.standardFieldOverrides]
  );

  const getModuleCustomFields = useCallback(
    (module: SupportedModule): CustomField[] => {
      return schemasByModule[module]?.fields || [];
    },
    [schemasByModule]
  );

  const getStandardFieldOverrides = useCallback(
    (module: SupportedModule): Record<string, StandardFieldOverride> => {
      return (
        systemConfig.standardFieldOverrides?.[module] ||
        schemasByModule[module]?.standardFieldOverrides ||
        {}
      );
    },
    [systemConfig.standardFieldOverrides, schemasByModule]
  );

  const getStandardFields = useCallback(
    (module: SupportedModule): EffectiveStandardFieldMeta[] => {
      return mergeStandardFields(module, getStandardFieldOverrides(module));
    },
    [getStandardFieldOverrides]
  );

  const getStandardField = useCallback(
    (module: SupportedModule, fieldName: string): EffectiveStandardFieldMeta | undefined => {
      const clean = fieldName.replace(/^customFields\./, '');
      return getStandardFields(module).find((f) => f.key === clean || f.name === clean);
    },
    [getStandardFields]
  );

  const getPicklistValues = useCallback(
    (module: SupportedModule, fieldName: string): string[] => {
      const compositeKey = `${module}.${fieldName}`;
      const configured = systemConfig.systemPicklists?.[compositeKey];
      if (Array.isArray(configured) && configured.length > 0) {
        return configured;
      }

      // Check if the standard field references a shared picklistKey (e.g. deals.leadSource -> leads.leadSource)
      const stdMeta = MODULE_REGISTRY[module]?.standardFields.find(
        (f) => f.key === fieldName || f.name === fieldName
      );
      if (stdMeta?.picklistKey && stdMeta.picklistKey !== compositeKey) {
        const sharedConfigured = systemConfig.systemPicklists?.[stdMeta.picklistKey];
        if (Array.isArray(sharedConfigured) && sharedConfigured.length > 0) {
          return sharedConfigured;
        }
      }

      // Check if it's a custom picklist field in ModuleSchema
      const customField = (schemasByModule[module]?.fields || []).find(
        (f) => f.fieldId === fieldName || `customFields.${f.fieldId}` === fieldName
      );
      if (customField?.picklistValues && customField.picklistValues.length > 0) {
        return customField.picklistValues;
      }

      const regDef = MODULE_REGISTRY[module]?.systemPicklists.find(
        (p) => p.field === fieldName || p.key === compositeKey
      );
      if (regDef) return regDef.defaultValues;

      if (stdMeta?.picklistKey) {
        const [refMod, refField] = stdMeta.picklistKey.split('.');
        const refDef = MODULE_REGISTRY[refMod as SupportedModule]?.systemPicklists.find(
          (p) => p.field === refField || p.key === stdMeta.picklistKey
        );
        if (refDef) return refDef.defaultValues;
      }

      return [];
    },
    [systemConfig.systemPicklists, schemasByModule]
  );

  const getNextFormattedId = useCallback(
    (module: SupportedModule): string => {
      const rule =
        systemConfig.autoNumbering?.[module] ||
        MODULE_REGISTRY[module]?.defaultAutoNumbering || {
          prefix: `${module.slice(0, 3).toUpperCase()}-`,
          nextNumber: 1001,
          padZeroes: 4,
        };
      return `${rule.prefix || ''}${String(rule.nextNumber || 1).padStart(
        rule.padZeroes || 4,
        '0'
      )}`;
    },
    [systemConfig.autoNumbering]
  );

  const activeUserProfile = useMemo(() => {
    if (!user?.profileId) return null;
    return profiles.find((p) => p.id === user.profileId) || null;
  }, [profiles, user?.profileId]);

  const canPerformModuleAction = useCallback(
    (module: SupportedModule, action: keyof ModuleCrudPermissions): boolean => {
      if (!user || user.isTenantAdmin || user.role === 'admin') {
        return true;
      }
      if (!activeUserProfile) {
        return action !== 'delete' || user.role === 'project_manager';
      }
      const modPerms = activeUserProfile.modulePermissions?.[module];
      if (!modPerms) return true;
      return modPerms[action] !== false;
    },
    [user, activeUserProfile]
  );

  const getFieldPermission = useCallback(
    (module: SupportedModule, fieldName: string): FieldPermissionLevel => {
      if (!user || user.isTenantAdmin || user.role === 'admin') {
        return 'read_write';
      }
      if (!activeUserProfile) return 'read_write';
      const cleanName = fieldName.replace(/^customFields\./, '');
      return (
        activeUserProfile.fieldPermissions?.[module]?.[fieldName] ||
        activeUserProfile.fieldPermissions?.[module]?.[cleanName] ||
        'read_write'
      );
    },
    [user, activeUserProfile]
  );

  const saveSystemConfigPatch = useCallback(
    async (patch: Partial<SystemConfig>): Promise<SystemConfig> => {
      const res = await apiClient.post<any>('/settings/system', {
        ...patch,
        updatedBy: user?.uid || 'system',
      });
      const hydrated = hydrateSystemConfig(res);
      setSystemConfig(hydrated);
      return hydrated;
    },
    [user?.uid, hydrateSystemConfig]
  );

  const saveModuleSchema = useCallback(
    async (
      module: SupportedModule,
      schema: {
        moduleName?: ModuleName;
        blocks: LayoutBlock[];
        fields: CustomField[];
        standardFieldOverrides?: Record<string, StandardFieldOverride>;
      }
    ): Promise<ModuleSchema> => {
      const payload: ModuleSchema = {
        ...schema,
        moduleName: module,
      };
      const saved = await apiClient.post<ModuleSchema>(
        `/settings/schemas/${module}`,
        payload
      );
      const savedOverrides =
        saved?.standardFieldOverrides ?? schema.standardFieldOverrides ?? {};
      const normalized: ModuleSchema = {
        ...saved,
        moduleName: module,
        blocks: Array.isArray(saved?.blocks) ? saved.blocks : schema.blocks,
        fields: Array.isArray(saved?.fields) ? saved.fields : schema.fields,
        standardFieldOverrides: savedOverrides,
      };
      setSchemasByModule((prev) => ({ ...prev, [module]: normalized }));
      if (schema.standardFieldOverrides !== undefined) {
        setSystemConfig((prev) => ({
          ...prev,
          standardFieldOverrides: {
            ...(prev.standardFieldOverrides || {}),
            [module]: savedOverrides,
          },
        }));
      }
      return normalized;
    },
    []
  );

  const value = useMemo<SettingsContextValue>(
    () => ({
      loading,
      systemConfig,
      schemasByModule,
      schemas: schemasByModule,
      profiles,
      isModuleActive,
      getModuleMeta,
      getModuleSchema,
      getModuleCustomFields,
      getStandardFieldOverrides,
      getStandardFields,
      getStandardField,
      getPicklistValues,
      getNextFormattedId,
      canPerformModuleAction,
      getFieldPermission,
      refreshSettings,
      saveSystemConfigPatch,
      saveModuleSchema,
    }),
    [
      loading,
      systemConfig,
      schemasByModule,
      profiles,
      isModuleActive,
      getModuleMeta,
      getModuleSchema,
      getModuleCustomFields,
      getStandardFieldOverrides,
      getStandardFields,
      getStandardField,
      getPicklistValues,
      getNextFormattedId,
      canPerformModuleAction,
      getFieldPermission,
      refreshSettings,
      saveSystemConfigPatch,
      saveModuleSchema,
    ]
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
};

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    // Graceful fallback if rendered in isolated unit test outside SettingsProvider
    return {
      loading: false,
      systemConfig: DEFAULT_SYSTEM_CONFIG,
      schemasByModule: {},
      schemas: {},
      profiles: [],
      isModuleActive: () => true,
      getModuleMeta: (module) => MODULE_REGISTRY[module],
      getModuleSchema: (module) => ({
        moduleName: module,
        blocks: [],
        fields: [],
        standardFieldOverrides: {},
      }),
      getModuleCustomFields: () => [],
      getStandardFieldOverrides: () => ({}),
      getStandardFields: (module) => mergeStandardFields(module),
      getStandardField: (module, fieldName) =>
        mergeStandardFields(module).find((f) => f.key === fieldName || f.name === fieldName),
      getPicklistValues: (module, field) => {
        const reg = MODULE_REGISTRY[module]?.systemPicklists.find((p) => p.field === field);
        return reg ? reg.defaultValues : [];
      },
      getNextFormattedId: (module) => {
        const r = MODULE_REGISTRY[module]?.defaultAutoNumbering || {
          prefix: `${module.toUpperCase()}-`,
          nextNumber: 1001,
          padZeroes: 4,
        };
        return `${r.prefix}${String(r.nextNumber).padStart(r.padZeroes, '0')}`;
      },
      canPerformModuleAction: () => true,
      getFieldPermission: () => 'read_write',
      refreshSettings: async () => {},
      saveSystemConfigPatch: async () => DEFAULT_SYSTEM_CONFIG,
      saveModuleSchema: async (module, schema) => ({ ...schema, moduleName: module }),
    };
  }
  return ctx;
}

export { ALL_SUPPORTED_MODULES };
