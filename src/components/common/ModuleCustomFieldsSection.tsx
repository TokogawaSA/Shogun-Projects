import React from 'react';
import { Link } from 'react-router-dom';
import { Layers, SlidersHorizontal } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import { useCurrency } from '../../context/CurrencyContext';
import { CustomField, SupportedModule } from '../../types/settings';

export interface ModuleCustomFieldsSectionProps {
  module: SupportedModule;
  values: Record<string, any>;
  onChange?: (nextCustomFields: Record<string, any>) => void;
  readOnly?: boolean;
  compact?: boolean;
}

/**
 * Renders tenant-configured Layout Blocks & Custom Fields for any of the 13 platform & server modules,
 * enforcing Profile field-level security (read_write | read_only | hidden).
 */
export const ModuleCustomFieldsSection: React.FC<ModuleCustomFieldsSectionProps> = ({
  module,
  values = {},
  onChange,
  readOnly = false,
  compact = false,
}) => {
  const { getModuleSchema, getFieldPermission } = useSettings();
  const { currencySymbol, formatCurrency } = useCurrency();
  const schema = getModuleSchema(module);

  const visibleFields = (schema.fields || []).filter(
    (f) => getFieldPermission(module, f.fieldId) !== 'hidden'
  );

  if (visibleFields.length === 0) {
    if (compact) return null;
    return (
      <div className="p-3 rounded-xl bg-slate-900/50 border border-dashed border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
        <span>No custom fields configured for {module} yet.</span>
        <Link
          to={`/settings/customization/layouts?module=${module}`}
          className="text-indigo-400 hover:text-indigo-300 font-semibold inline-flex items-center gap-1"
        >
          <SlidersHorizontal className="w-3 h-3" />
          <span>Customize Fields</span>
        </Link>
      </div>
    );
  }

  const blocks =
    schema.blocks && schema.blocks.length > 0
      ? schema.blocks
      : [{ blockId: '__default__', label: 'Custom Attributes', sortOrder: 1, isCollapsible: true }];

  const handleValueUpdate = (fieldId: string, nextVal: any) => {
    if (!onChange) return;
    onChange({
      ...values,
      [fieldId]: nextVal,
    });
  };

  const renderField = (field: CustomField) => {
    const perm = getFieldPermission(module, field.fieldId);
    const isFieldReadOnly = readOnly || perm === 'read_only';
    const val = values[field.fieldId] ?? field.defaultValue ?? '';

    if (isFieldReadOnly) {
      let displayVal = val;
      if (field.type === 'boolean') {
        displayVal = val ? 'Yes' : 'No';
      } else if (field.type === 'currency' && val !== '' && val !== null && val !== undefined) {
        displayVal = formatCurrency(Number(val) || 0);
      }
      return (
        <div key={field.fieldId} className="space-y-1">
          <label className="block text-[11px] font-medium text-slate-400">{field.label}</label>
          <div className="px-3 py-2 rounded-xl bg-slate-950/60 border border-slate-800 text-xs text-slate-200">
            {displayVal !== '' && displayVal !== null && displayVal !== undefined ? (
              String(displayVal)
            ) : (
              <span className="text-slate-500 italic">—</span>
            )}
          </div>
        </div>
      );
    }

    return (
      <div key={field.fieldId} className="space-y-1">
        <label className="block text-xs font-medium text-slate-300">
          {field.label}
          {field.isRequired && <span className="text-rose-400 ml-1">*</span>}
        </label>

        {field.type === 'picklist' ? (
          <select
            value={String(val)}
            required={field.isRequired}
            onChange={(e) => handleValueUpdate(field.fieldId, e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
          >
            <option value="">-- Select {field.label} --</option>
            {(field.picklistValues || []).map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        ) : field.type === 'boolean' ? (
          <label className="flex items-center gap-2 py-1.5 cursor-pointer text-xs text-slate-200">
            <input
              type="checkbox"
              checked={Boolean(val)}
              onChange={(e) => handleValueUpdate(field.fieldId, e.target.checked)}
              className="w-4 h-4 rounded bg-slate-950 border-slate-700 text-indigo-500"
            />
            <span>Enabled / Yes</span>
          </label>
        ) : field.type === 'textarea' ? (
          <textarea
            rows={2}
            value={String(val)}
            required={field.isRequired}
            placeholder={field.placeholder || `Enter ${field.label}...`}
            onChange={(e) => handleValueUpdate(field.fieldId, e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
          />
        ) : field.type === 'number' || field.type === 'currency' ? (
          <div className="relative">
            {field.type === 'currency' && (
              <span className="absolute left-3 top-2 text-xs font-mono text-slate-400">
                {currencySymbol}
              </span>
            )}
            <input
              type="number"
              step="any"
              value={val === '' ? '' : Number(val)}
              required={field.isRequired}
              onChange={(e) =>
                handleValueUpdate(
                  field.fieldId,
                  e.target.value === '' ? '' : Number(e.target.value)
                )
              }
              className={`w-full py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-indigo-500 ${
                field.type === 'currency' ? 'pl-8 pr-3' : 'px-3'
              }`}
            />
          </div>
        ) : field.type === 'date' ? (
          <input
            type="date"
            value={val ? String(val).split('T')[0] : ''}
            required={field.isRequired}
            onChange={(e) => handleValueUpdate(field.fieldId, e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-100 font-mono focus:outline-none focus:border-indigo-500"
          />
        ) : (
          <input
            type={
              field.type === 'email'
                ? 'email'
                : field.type === 'phone'
                  ? 'tel'
                  : field.type === 'url'
                    ? 'url'
                    : 'text'
            }
            value={String(val)}
            required={field.isRequired}
            placeholder={field.placeholder || `Enter ${field.label}...`}
            onChange={(e) => handleValueUpdate(field.fieldId, e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
          />
        )}
      </div>
    );
  };

  return (
    <div className="space-y-3">
      {blocks.map((blk) => {
        const blockFields =
          blk.blockId === '__default__'
            ? visibleFields
            : visibleFields.filter(
                (f) =>
                  f.blockId === blk.blockId ||
                  (!f.blockId && blk.blockId === blocks[0]?.blockId)
              );

        if (blockFields.length === 0) return null;

        return (
          <div
            key={blk.blockId}
            className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-3"
          >
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
              <div className="flex items-center gap-2">
                <Layers className="w-3.5 h-3.5 text-indigo-400" />
                <span className="text-[11px] font-bold uppercase tracking-wider font-mono text-slate-200">
                  {blk.label}
                </span>
              </div>
              <Link
                to={`/settings/customization/layouts?module=${module}`}
                className="text-[10px] font-mono text-indigo-400 hover:text-indigo-300"
              >
                Edit Schema
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {blockFields.map((field) => renderField(field))}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default ModuleCustomFieldsSection;
