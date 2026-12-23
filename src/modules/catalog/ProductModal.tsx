/**
 * Product & Service Creation / Edit Modal
 * Multi-Tenant Antigravity 2.0 Ecosystem
 */

import React, { useState, useEffect } from 'react';
import {
  X,
  Package,
  Wrench,
  DollarSign,
  Percent,
  Layers,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Barcode,
  Plus,
  SlidersHorizontal,
  Check,
  Loader2,
} from 'lucide-react';
import { ProductOrService, ProductOrServiceType, BillingFrequency } from '../../types';
import { useCurrency } from '../../context/CurrencyContext';
import { useSettings } from '../../context/SettingsContext';
import { MODULE_REGISTRY } from '../../config/moduleRegistry';
import { ModuleCustomFieldsSection } from '../../components/common/ModuleCustomFieldsSection';
import { PicklistEditorModal } from '../settings/customization/PicklistEditorModal';

interface ProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (item: Omit<ProductOrService, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  editingItem?: ProductOrService | null;
}

export const ProductModal: React.FC<ProductModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingItem,
}) => {
  const { currencySymbol, formatCurrency } = useCurrency();
  const {
    systemConfig,
    saveSystemConfigPatch,
    getNextFormattedId,
    getPicklistValues,
    getStandardField,
  } = useSettings();
  const baseCategories = getPicklistValues('catalog', 'category');
  const billingFreqOptions = getPicklistValues('catalog', 'billingFrequency');

  const skuField = getStandardField('catalog', 'sku');
  const nameField = getStandardField('catalog', 'name');
  const categoryField = getStandardField('catalog', 'category');
  const unitPriceField = getStandardField('catalog', 'unitPrice');
  const costPriceField = getStandardField('catalog', 'costPrice');
  const taxRateField = getStandardField('catalog', 'taxRatePercent');
  const inventoryQtyField = getStandardField('catalog', 'inventoryQty');
  const reorderLevelField = getStandardField('catalog', 'reorderLevel');
  const billingFreqField = getStandardField('catalog', 'billingFrequency');
  const isActiveField = getStandardField('catalog', 'isActive');
  const [type, setType] = useState<ProductOrServiceType>('product');
  const [sku, setSku] = useState<string>('');
  const [name, setName] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [category, setCategory] = useState<string>('General');
  const [unitPrice, setUnitPrice] = useState<number>(0);
  const [costPrice, setCostPrice] = useState<number>(0);
  const [taxRatePercent, setTaxRatePercent] = useState<number>(0);
  const [inventoryQty, setInventoryQty] = useState<number>(10);
  const [reorderLevel, setReorderLevel] = useState<number>(5);
  const [billingFrequency, setBillingFrequency] = useState<BillingFrequency>('one_time');
  const [isActive, setIsActive] = useState<boolean>(true);
  const [customFields, setCustomFields] = useState<Record<string, any>>({});
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isAddingCategory, setIsAddingCategory] = useState<boolean>(false);
  const [newCategoryName, setNewCategoryName] = useState<string>('');
  const [savingCategory, setSavingCategory] = useState<boolean>(false);
  const [isCategoryEditorOpen, setIsCategoryEditorOpen] = useState<boolean>(false);

  useEffect(() => {
    if (editingItem) {
      setType(editingItem.type);
      setSku(editingItem.sku || '');
      setName(editingItem.name || '');
      setDescription(editingItem.description || '');
      setCategory(editingItem.category || 'General');
      setUnitPrice(editingItem.unitPrice || 0);
      setCostPrice(editingItem.costPrice || 0);
      setTaxRatePercent(editingItem.taxRatePercent || 0);
      setInventoryQty(editingItem.inventoryQty ?? 10);
      setReorderLevel(editingItem.reorderLevel ?? 5);
      setBillingFrequency(editingItem.billingFrequency || 'one_time');
      setIsActive(editingItem.isActive !== false);
      setCustomFields((editingItem as any).customFields || {});
    } else {
      setType('product');
      setSku(getNextFormattedId('catalog'));
      setName('');
      setDescription('');
      setCategory(baseCategories[0] || 'General');
      setUnitPrice(0);
      setCostPrice(0);
      setTaxRatePercent(0);
      setInventoryQty(10);
      setReorderLevel(5);
      setBillingFrequency('one_time');
      setIsActive(true);
      setCustomFields({});
    }
    setIsAddingCategory(false);
    setNewCategoryName('');
    setIsCategoryEditorOpen(false);
    setErrorMsg(null);
  }, [editingItem, isOpen]);

  if (!isOpen) return null;

  const categoryOptions =
    category && !baseCategories.includes(category) ? [...baseCategories, category] : baseCategories;

  const handleSaveCategories = async (nextValues: string[]) => {
    const cleaned = nextValues.map((v) => v.trim()).filter(Boolean);
    await saveSystemConfigPatch({
      systemPicklists: {
        ...(systemConfig.systemPicklists || {}),
        'catalog.category': cleaned,
      },
    });
    if (cleaned.length > 0 && !cleaned.includes(category)) {
      setCategory(cleaned[0]);
    }
  };

  const handleQuickAddCategory = async () => {
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    const existingMatch = baseCategories.find(
      (c) => c.toLowerCase() === trimmed.toLowerCase()
    );
    if (existingMatch) {
      setCategory(existingMatch);
      setIsAddingCategory(false);
      setNewCategoryName('');
      return;
    }

    setSavingCategory(true);
    setErrorMsg(null);
    try {
      await handleSaveCategories([...baseCategories, trimmed]);
      setCategory(trimmed);
      setIsAddingCategory(false);
      setNewCategoryName('');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to add category.');
    } finally {
      setSavingCategory(false);
    }
  };

  const marginAmount = unitPrice - costPrice;
  const marginPercent = unitPrice > 0 ? ((marginAmount / unitPrice) * 100).toFixed(1) : '0.0';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('Item name is required.');
      return;
    }
    if (type === 'product' && !sku.trim()) {
      setErrorMsg('Product SKU identifier is required.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      await onSave({
        tenantId: editingItem?.tenantId || 'tenant-default',
        type,
        sku: type === 'product' ? sku.trim() : (sku.trim() || `SVC-${name.replace(/\s+/g, '-').toUpperCase()}`),
        name: name.trim(),
        description: description.trim(),
        category: category.trim() || 'General',
        unitPrice: Number(unitPrice),
        costPrice: Number(costPrice),
        taxRatePercent: Number(taxRatePercent),
        inventoryQty: type === 'product' ? Number(inventoryQty) : undefined,
        reorderLevel: type === 'product' ? Number(reorderLevel) : undefined,
        billingFrequency: type === 'service' ? billingFrequency : 'one_time',
        isActive,
        customFields,
      } as any);
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to save catalog item.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
        <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
          {/* Modal Header */}
          <div className="px-6 py-5 border-b border-slate-800 flex items-center justify-between bg-slate-900/90">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${type === 'product' ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/30' : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'}`}>
                {type === 'product' ? <Package className="w-5 h-5" /> : <Wrench className="w-5 h-5" />}
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
                  {editingItem ? 'Edit Catalog Item' : 'New Product or Service'}
                  <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                    {type}
                  </span>
                </h2>
                <p className="text-xs text-slate-400">
                  {type === 'product' ? 'Configure physical good, inventory thresholds, and supply pricing' : 'Configure billable consulting, recurring SLA subscription, or advisory service'}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-slate-200 p-2 rounded-lg hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Modal Body */}
          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
            {errorMsg && (
              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2.5">
                <AlertTriangle className="w-4 h-4 flex-shrink-0 text-rose-400" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Type Selector (Product vs Service) */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2 font-mono">
                Item Classification
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setType('product')}
                  className={`p-3.5 rounded-xl border flex items-center gap-3 transition text-left ${type === 'product' ? 'bg-indigo-500/15 border-indigo-500 text-indigo-300 shadow-sm' : 'bg-slate-800/60 border-slate-700 text-slate-400 hover:bg-slate-800'}`}
                >
                  <Package className="w-5 h-5 flex-shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-slate-100">Physical Product</div>
                    <div className="text-[11px] text-slate-400">Inventory tracked goods, hardware, SKUs</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setType('service')}
                  className={`p-3.5 rounded-xl border flex items-center gap-3 transition text-left ${type === 'service' ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300 shadow-sm' : 'bg-slate-800/60 border-slate-700 text-slate-400 hover:bg-slate-800'}`}
                >
                  <Wrench className="w-5 h-5 flex-shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-slate-100">Billable Service</div>
                    <div className="text-[11px] text-slate-400">Hourly consulting, retainers, subscriptions</div>
                  </div>
                </button>
              </div>
            </div>

            {/* General Information */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {type === 'product' && !skuField?.isHidden && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1 flex items-center gap-1.5" title={skuField?.tooltip}>
                    <Barcode className="w-3.5 h-3.5 text-slate-400" />
                    {skuField?.label || 'SKU Identifier'} {(skuField?.isRequired ?? true) && <span className="text-rose-400">*</span>}
                  </label>
                  <input
                    type="text"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    placeholder={skuField?.placeholder || 'e.g. HW-SRV-BLADE-X1'}
                    required={skuField?.isRequired ?? true}
                    readOnly={skuField?.isReadOnly}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800/90 border border-slate-700 text-slate-100 text-xs focus:ring-2 focus:ring-indigo-500 focus:border-transparent font-mono"
                  />
                </div>
              )}

              {!nameField?.isHidden && (
                <div className={type === 'product' && !skuField?.isHidden ? '' : 'md:col-span-2'}>
                  <label className="block text-xs font-medium text-slate-300 mb-1" title={nameField?.tooltip}>
                    {nameField?.isCustomized ? nameField.label : (type === 'product' ? 'Product Name' : 'Service / Deliverable Title')} {(nameField?.isRequired ?? true) && <span className="text-rose-400">*</span>}
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={nameField?.placeholder || (type === 'product' ? 'e.g. Enterprise Blade Server' : 'e.g. Cloud Architecture Advisory')}
                    required={nameField?.isRequired ?? true}
                    readOnly={nameField?.isReadOnly}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800/90 border border-slate-700 text-slate-100 text-xs focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  />
                </div>
              )}
            </div>

            {/* Description & Category */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Description & Specifications
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  placeholder="Key technical capabilities, warranty terms, or deliverables included..."
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-800/90 border border-slate-700 text-slate-100 text-xs focus:ring-2 focus:ring-indigo-500 focus:border-transparent resize-none"
                />
              </div>

              <div>
                {!categoryField?.isHidden && (
                  <>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5" title={categoryField?.tooltip}>
                        <Layers className="w-3.5 h-3.5 text-slate-400" />
                        <span>{categoryField?.label || 'Category'}</span>
                        {categoryField?.isRequired && <span className="text-rose-400">*</span>}
                      </label>
                      {!categoryField?.isReadOnly && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setIsAddingCategory((prev) => !prev);
                              setNewCategoryName('');
                            }}
                            className="px-1.5 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] font-semibold text-indigo-300 flex items-center gap-0.5 transition-colors"
                            title="Add new category"
                          >
                            <Plus className="w-2.5 h-2.5" />
                            <span>Add</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setIsCategoryEditorOpen(true)}
                            className="px-1.5 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] font-semibold text-slate-300 hover:text-white flex items-center gap-1 transition-colors"
                            title="Edit categories picklist"
                          >
                            <SlidersHorizontal className="w-2.5 h-2.5" />
                            <span>Edit</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {isAddingCategory ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          autoFocus
                          value={newCategoryName}
                          onChange={(e) => setNewCategoryName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleQuickAddCategory();
                            } else if (e.key === 'Escape') {
                              e.stopPropagation();
                              setIsAddingCategory(false);
                              setNewCategoryName('');
                            }
                          }}
                          placeholder="New category name..."
                          disabled={savingCategory}
                          className="flex-1 min-w-0 px-3 py-2.5 rounded-xl bg-slate-800/90 border border-indigo-500 text-slate-100 text-xs placeholder-slate-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleQuickAddCategory}
                          disabled={savingCategory || !newCategoryName.trim()}
                          className="p-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white transition-colors"
                          title="Save category"
                        >
                          {savingCategory ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Check className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsAddingCategory(false);
                            setNewCategoryName('');
                          }}
                          disabled={savingCategory}
                          className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 transition-colors"
                          title="Cancel"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        disabled={categoryField?.isReadOnly}
                        required={categoryField?.isRequired}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800/90 border border-slate-700 text-slate-100 text-xs focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                      >
                        {categoryOptions.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    )}
                  </>
                )}

                {type === 'service' && !billingFreqField?.isHidden && (
                  <div className="mt-3">
                    <label className="block text-xs font-medium text-slate-300 mb-1 flex items-center gap-1.5" title={billingFreqField?.tooltip}>
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      {billingFreqField?.label || 'Billing Frequency'} {billingFreqField?.isRequired && <span className="text-rose-400">*</span>}
                    </label>
                    <select
                      value={billingFrequency}
                      onChange={(e) => setBillingFrequency(e.target.value as BillingFrequency)}
                      disabled={billingFreqField?.isReadOnly}
                      required={billingFreqField?.isRequired}
                      className="w-full px-3 py-2 rounded-xl bg-slate-800/90 border border-slate-700 text-slate-100 text-xs focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                    >
                      {(billingFreqOptions.length > 0 ? billingFreqOptions : ['one_time', 'monthly', 'quarterly', 'annual']).map((opt) => (
                        <option key={opt} value={opt}>
                          {opt.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>

            {/* Pricing & Financial Matrix */}
            <div className="p-4 rounded-xl bg-slate-800/50 border border-slate-700/80 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-200 uppercase tracking-wider font-mono flex items-center gap-1.5">
                  <DollarSign className="w-4 h-4 text-emerald-400" />
                  Pricing & Margin Calculation
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400">Margin:</span>
                  <span className={`text-xs font-bold font-mono px-2 py-0.5 rounded ${Number(marginPercent) >= 30 ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : Number(marginPercent) > 0 ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'}`}>
                    {formatCurrency(marginAmount)} ({marginPercent}%)
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {!unitPriceField?.isHidden && (
                  <div>
                    <label className="block text-[11px] font-medium text-slate-300 mb-1" title={unitPriceField?.tooltip}>
                      {unitPriceField?.label || 'Unit Sell Price'} ({currencySymbol}) {(unitPriceField?.isRequired ?? true) && <span className="text-rose-400">*</span>}
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={unitPrice}
                      onChange={(e) => setUnitPrice(parseFloat(e.target.value) || 0)}
                      required={unitPriceField?.isRequired ?? true}
                      readOnly={unitPriceField?.isReadOnly}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-slate-100 text-xs font-mono focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                )}

                {!costPriceField?.isHidden && (
                  <div>
                    <label className="block text-[11px] font-medium text-slate-300 mb-1" title={costPriceField?.tooltip}>
                      {costPriceField?.label || 'Cost / Supply Price'} ({currencySymbol}) {costPriceField?.isRequired && <span className="text-rose-400">*</span>}
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={costPrice}
                      onChange={(e) => setCostPrice(parseFloat(e.target.value) || 0)}
                      required={costPriceField?.isRequired}
                      readOnly={costPriceField?.isReadOnly}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-slate-100 text-xs font-mono focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                )}

                {!taxRateField?.isHidden && (
                  <div>
                    <label className="block text-[11px] font-medium text-slate-300 mb-1 flex items-center gap-1" title={taxRateField?.tooltip}>
                      <Percent className="w-3 h-3 text-slate-400" />
                      {taxRateField?.label || 'Tax Rate (%)'} {taxRateField?.isRequired && <span className="text-rose-400">*</span>}
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.1"
                      value={taxRatePercent}
                      onChange={(e) => setTaxRatePercent(parseFloat(e.target.value) || 0)}
                      required={taxRateField?.isRequired}
                      readOnly={taxRateField?.isReadOnly}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-slate-100 text-xs font-mono focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Physical Inventory Thresholds (for Products only) */}
            {type === 'product' && (!inventoryQtyField?.isHidden || !reorderLevelField?.isHidden) && (
              <div className="p-4 rounded-xl bg-indigo-950/20 border border-indigo-900/40 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-indigo-300 uppercase tracking-wider font-mono flex items-center gap-1.5">
                    <Package className="w-4 h-4 text-indigo-400" />
                    Stock Levels & Reorder Thresholds
                  </span>
                  {inventoryQty <= reorderLevel && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" /> Low Stock Trigger Active
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {!inventoryQtyField?.isHidden && (
                    <div>
                      <label className="block text-[11px] font-medium text-slate-300 mb-1" title={inventoryQtyField?.tooltip}>
                        {inventoryQtyField?.label || 'Current Inventory Qty (Units)'}
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={inventoryQty}
                        onChange={(e) => setInventoryQty(parseInt(e.target.value, 10) || 0)}
                        readOnly={inventoryQtyField?.isReadOnly}
                        className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-slate-100 text-xs font-mono focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  )}

                  {!reorderLevelField?.isHidden && (
                    <div>
                      <label className="block text-[11px] font-medium text-slate-300 mb-1" title={reorderLevelField?.tooltip}>
                        {reorderLevelField?.label || 'Reorder Warning Level (Min Qty)'}
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={reorderLevel}
                        onChange={(e) => setReorderLevel(parseInt(e.target.value, 10) || 0)}
                        readOnly={reorderLevelField?.isReadOnly}
                        className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-slate-100 text-xs font-mono focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Dynamic Custom Fields from Settings */}
            <ModuleCustomFieldsSection
              module="catalog"
              values={customFields}
              onChange={setCustomFields}
              compact
            />

            {/* Active Status Switch */}
            {!isActiveField?.isHidden && (
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-800/40 border border-slate-700/60">
                <div>
                  <div className="text-xs font-semibold text-slate-200">{isActiveField?.label || 'Catalog Availability Status'}</div>
                  <div className="text-[11px] text-slate-400">When enabled, this item is available for quotes, deals, and project deliverable assignments.</div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    disabled={isActiveField?.isReadOnly}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                </label>
              </div>
            )}
          </form>

          {/* Modal Footer */}
          <div className="px-6 py-4 border-t border-slate-800 bg-slate-900/90 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 transition"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="px-5 py-2 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 shadow-md shadow-indigo-500/20 disabled:opacity-50 transition flex items-center gap-2"
            >
              {isSubmitting ? (
                <>Saving Item...</>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  {editingItem ? 'Update Catalog Item' : 'Create Catalog Item'}
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      <PicklistEditorModal
        isOpen={isCategoryEditorOpen}
        onClose={() => setIsCategoryEditorOpen(false)}
        mode="edit"
        fieldName={categoryField?.label || 'Catalog Category'}
        initialValues={baseCategories}
        defaultValues={MODULE_REGISTRY.catalog.defaultPicklists.category}
        initialMetadata={{
          label: categoryField?.label || 'Catalog Category',
          fieldKey: 'category',
          module: 'catalog',
        }}
        allowMetadataEdit={false}
        allowModuleSelection={false}
        onSave={handleSaveCategories}
      />
    </>
  );
};
export default ProductModal;
