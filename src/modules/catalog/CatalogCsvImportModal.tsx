/**
 * Products & Services CSV Bulk Import Modal
 * Supports template download (with tenant custom fields), drag-and-drop upload,
 * inline validation preview, duplicate SKU strategy, category auto-registration,
 * and failed-rows CSV export.
 */

import React, { useState, useRef, useMemo } from 'react';
import {
  X,
  Upload,
  Download,
  FileSpreadsheet,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Package,
  Wrench,
  Loader2,
  RefreshCw,
  Tag,
  Info,
} from 'lucide-react';
import { ProductOrService } from '../../types';
import { useCurrency } from '../../context/CurrencyContext';
import { useSettings } from '../../context/SettingsContext';
import {
  CatalogCsvImportPayloadItem,
  CatalogCsvParseResult,
  DuplicateStrategy,
  generateCatalogCsvTemplate,
  generateFailedRowsCsv,
  parseCatalogCsv,
  triggerCsvDownload,
} from './utils/catalogCsv';

export interface BulkImportResult {
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
  errorCount: number;
  created: ProductOrService[];
  updated: ProductOrService[];
  skipped: Array<{ rowNumber?: number; sku: string; name: string; reason: string }>;
  errors: Array<{ rowNumber?: number; sku?: string; name?: string; reason: string }>;
}

interface CatalogCsvImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingItems: ProductOrService[];
  onImport: (
    items: CatalogCsvImportPayloadItem[],
    duplicateStrategy: DuplicateStrategy
  ) => Promise<BulkImportResult>;
  onCompleteSuccess?: (summaryMessage: string) => void;
}

export const CatalogCsvImportModal: React.FC<CatalogCsvImportModalProps> = ({
  isOpen,
  onClose,
  existingItems,
  onImport,
  onCompleteSuccess,
}) => {
  const { formatCurrency } = useCurrency();
  const {
    systemConfig,
    saveSystemConfigPatch,
    getPicklistValues,
    getModuleCustomFields,
    getFieldPermission,
  } = useSettings();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [duplicateStrategy, setDuplicateStrategy] = useState<DuplicateStrategy>('skip');
  const [parseResult, setParseResult] = useState<CatalogCsvParseResult | null>(null);
  const [previewFilter, setPreviewFilter] = useState<'all' | 'valid' | 'invalid'>('all');
  const [isImporting, setIsImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSummary, setImportSummary] = useState<{
    result: BulkImportResult;
    clientInvalidCount: number;
    addedCategories: string[];
    failedRowsForExport: Array<{ rowNumber: number; raw: Record<string, string>; errors: string[] }>;
    originalHeaders: string[];
  } | null>(null);

  const baseCategories = getPicklistValues('catalog', 'category');
  const visibleCustomFields = useMemo(
    () =>
      getModuleCustomFields('catalog').filter(
        (f) => getFieldPermission('catalog', f.fieldId) !== 'hidden'
      ),
    [getModuleCustomFields, getFieldPermission]
  );

  const existingSkus = useMemo(
    () =>
      new Set(
        existingItems
          .map((item) => (item.sku || '').trim().toLowerCase())
          .filter(Boolean)
      ),
    [existingItems]
  );

  // Compute actionable counts based on duplicateStrategy
  const previewStats = useMemo(() => {
    if (!parseResult) {
      return { total: 0, toCreate: 0, toUpdate: 0, toSkip: 0, invalid: 0 };
    }
    let toCreate = 0;
    let toUpdate = 0;
    let toSkip = 0;

    for (const row of parseResult.validRows) {
      if (row.isDuplicateSku) {
        if (duplicateStrategy === 'update') {
          toUpdate++;
        } else {
          toSkip++;
        }
      } else {
        toCreate++;
      }
    }

    return {
      total: parseResult.rows.length,
      toCreate,
      toUpdate,
      toSkip,
      invalid: parseResult.invalidRows.length,
    };
  }, [parseResult, duplicateStrategy]);

  const displayedRows = useMemo(() => {
    if (!parseResult) return [];
    if (previewFilter === 'valid') return parseResult.validRows;
    if (previewFilter === 'invalid') return parseResult.invalidRows;
    return parseResult.rows;
  }, [parseResult, previewFilter]);

  if (!isOpen) return null;

  const resetState = () => {
    setFileName(null);
    setParseResult(null);
    setPreviewFilter('all');
    setImportError(null);
    setImportSummary(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleClose = () => {
    if (isImporting) return;
    resetState();
    onClose();
  };

  const handleDownloadTemplate = () => {
    const csv = generateCatalogCsvTemplate(visibleCustomFields, baseCategories);
    triggerCsvDownload(csv, 'catalog-products-services-template.csv');
  };

  const processFile = (file: File) => {
    if (!file.name.toLowerCase().endsWith('.csv') && file.type !== 'text/csv') {
      setImportError('Please select a valid .csv file.');
      return;
    }

    setImportError(null);
    setImportSummary(null);
    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = String(event.target?.result ?? '');
      const parsed = parseCatalogCsv(content, {
        existingSkus,
        existingCategories: baseCategories,
        customFields: visibleCustomFields,
      });
      setParseResult(parsed);
      setPreviewFilter(parsed.invalidRows.length > 0 && parsed.validRows.length === 0 ? 'invalid' : 'all');
    };
    reader.onerror = () => {
      setImportError('Failed to read the selected CSV file.');
    };
    reader.readAsText(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleConfirmImport = async () => {
    if (!parseResult || parseResult.validRows.length === 0) return;

    const payloadItems = parseResult.validRows
      .map((r) => r.item)
      .filter((item): item is CatalogCsvImportPayloadItem => item !== null);

    setIsImporting(true);
    setImportError(null);

    try {
      const result = await onImport(payloadItems, duplicateStrategy);

      // Auto-register any newly discovered categories into catalog.category picklist
      const importedCategories = new Set<string>();
      for (const item of [...result.created, ...result.updated]) {
        if (item.category && item.category.trim()) {
          importedCategories.add(item.category.trim());
        }
      }
      const existingCatLower = new Set(baseCategories.map((c) => c.trim().toLowerCase()));
      const categoriesToAdd = Array.from(importedCategories).filter(
        (cat) => !existingCatLower.has(cat.toLowerCase())
      );

      if (categoriesToAdd.length > 0) {
        try {
          await saveSystemConfigPatch({
            systemPicklists: {
              ...(systemConfig.systemPicklists || {}),
              'catalog.category': [...baseCategories, ...categoriesToAdd],
            },
          });
        } catch (catErr) {
          console.warn('[CatalogCsvImportModal] Failed to register new categories:', catErr);
        }
      }

      // Combine client-side invalid rows + any server-side row errors for downloadable error CSV
      const rowByNumber = new Map(parseResult.rows.map((r) => [r.rowNumber, r]));
      const failedRowsForExport: Array<{
        rowNumber: number;
        raw: Record<string, string>;
        errors: string[];
      }> = [
          ...parseResult.invalidRows.map((r) => ({
            rowNumber: r.rowNumber,
            raw: r.raw,
            errors: r.errors,
          })),
          ...result.errors.map((err) => {
            const matched = err.rowNumber ? rowByNumber.get(err.rowNumber) : undefined;
            return {
              rowNumber: err.rowNumber || 0,
              raw: matched?.raw || { sku: err.sku || '', name: err.name || '' },
              errors: [err.reason],
            };
          }),
        ];

      setImportSummary({
        result,
        clientInvalidCount: parseResult.invalidRows.length,
        addedCategories: categoriesToAdd,
        failedRowsForExport,
        originalHeaders: parseResult.headers,
      });

      const summaryParts: string[] = [];
      if (result.createdCount > 0) summaryParts.push(`${result.createdCount} created`);
      if (result.updatedCount > 0) summaryParts.push(`${result.updatedCount} updated`);
      if (result.skippedCount > 0) summaryParts.push(`${result.skippedCount} skipped`);
      if (onCompleteSuccess && summaryParts.length > 0) {
        onCompleteSuccess(`CSV Import complete: ${summaryParts.join(', ')}`);
      }
    } catch (err: any) {
      setImportError(err?.response?.data?.error || err?.message || 'Failed to import CSV items.');
    } finally {
      setIsImporting(false);
    }
  };

  const handleDownloadFailedRows = () => {
    if (!importSummary || importSummary.failedRowsForExport.length === 0) return;
    const csv = generateFailedRowsCsv(
      importSummary.failedRowsForExport,
      importSummary.originalHeaders
    );
    triggerCsvDownload(csv, 'catalog-import-failed-rows.csv');
  };

  const actionableCount = previewStats.toCreate + previewStats.toUpdate;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-4xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="px-6 py-5 border-b border-slate-800 flex items-center justify-between gap-4 bg-slate-900/95">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-100">
                Import Products & Services (CSV)
              </h2>
              <p className="text-xs text-slate-400">
                Upload a CSV file to bulk create or update catalog items with validation preview
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-indigo-300 border border-indigo-500/30 transition flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Download Template
            </button>
            <button
              type="button"
              onClick={handleClose}
              disabled={isImporting}
              className="text-slate-400 hover:text-slate-200 p-2 rounded-lg hover:bg-slate-800 transition disabled:opacity-40"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {importError && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2.5">
              <AlertTriangle className="w-4 h-4 flex-shrink-0 text-rose-400" />
              <span>{importError}</span>
            </div>
          )}

          {/* Post-Import Summary State */}
          {importSummary ? (
            <div className="space-y-4 animate-fade-in">
              <div className="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-4">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-6 h-6 text-emerald-400 flex-shrink-0" />
                  <div>
                    <h3 className="text-sm font-bold text-emerald-200">CSV Import Completed</h3>
                    <p className="text-xs text-emerald-300/80">
                      Your catalog has been updated with the valid rows from {fileName}.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
                    <div className="text-[10px] uppercase font-mono text-slate-400">Created</div>
                    <div className="text-xl font-black font-mono text-emerald-400">
                      {importSummary.result.createdCount}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
                    <div className="text-[10px] uppercase font-mono text-slate-400">Updated</div>
                    <div className="text-xl font-black font-mono text-amber-400">
                      {importSummary.result.updatedCount}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
                    <div className="text-[10px] uppercase font-mono text-slate-400">Skipped (Dup)</div>
                    <div className="text-xl font-black font-mono text-slate-300">
                      {importSummary.result.skippedCount}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
                    <div className="text-[10px] uppercase font-mono text-slate-400">Failed / Invalid</div>
                    <div className="text-xl font-black font-mono text-rose-400">
                      {importSummary.failedRowsForExport.length}
                    </div>
                  </div>
                </div>

                {importSummary.addedCategories.length > 0 && (
                  <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-xs text-indigo-200 flex items-center gap-2">
                    <Tag className="w-4 h-4 text-indigo-400 flex-shrink-0" />
                    <span>
                      Added {importSummary.addedCategories.length} new categor
                      {importSummary.addedCategories.length === 1 ? 'y' : 'ies'} to picklist:{' '}
                      <strong className="font-mono">
                        {importSummary.addedCategories.join(', ')}
                      </strong>
                    </span>
                  </div>
                )}
              </div>

              {importSummary.failedRowsForExport.length > 0 && (
                <div className="p-4 rounded-xl bg-rose-950/20 border border-rose-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 text-xs text-rose-200">
                    <XCircle className="w-4 h-4 text-rose-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold">
                        {importSummary.failedRowsForExport.length} row
                        {importSummary.failedRowsForExport.length === 1 ? '' : 's'} could not be imported
                      </div>
                      <div className="text-[11px] text-rose-300/80 mt-0.5">
                        Download the failed rows CSV to inspect exact error reasons, fix them, and re-upload.
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleDownloadFailedRows}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-500/40 transition flex items-center gap-1.5 flex-shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download Failed Rows CSV
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Duplicate SKU Strategy Selector */}
              <div className="p-4 rounded-xl bg-slate-800/50 border border-slate-700/80 space-y-2.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-xs font-bold text-slate-200 uppercase tracking-wider font-mono">
                    Duplicate SKU Handling
                  </span>
                  <span className="text-[11px] text-slate-400 flex items-center gap-1">
                    <Info className="w-3.5 h-3.5 text-indigo-400" />
                    Blank SKUs are automatically generated
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setDuplicateStrategy('skip')}
                    className={`p-3 rounded-xl border text-left transition ${duplicateStrategy === 'skip'
                        ? 'bg-indigo-500/15 border-indigo-500 text-indigo-200'
                        : 'bg-slate-900/60 border-slate-700 text-slate-400 hover:bg-slate-800'
                      }`}
                  >
                    <div className="text-xs font-bold text-slate-100">Skip duplicate SKUs (Default)</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Keep existing catalog items untouched when a matching SKU is found.
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDuplicateStrategy('update')}
                    className={`p-3 rounded-xl border text-left transition ${duplicateStrategy === 'update'
                        ? 'bg-amber-500/15 border-amber-500 text-amber-200'
                        : 'bg-slate-900/60 border-slate-700 text-slate-400 hover:bg-slate-800'
                      }`}
                  >
                    <div className="text-xs font-bold text-slate-100">Update existing items by SKU</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Overwrite price, stock, category, and fields for any matching SKU (upsert).
                    </div>
                  </button>
                </div>
              </div>

              {/* Upload Dropzone */}
              {!parseResult && (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`p-10 rounded-2xl border-2 border-dashed transition cursor-pointer text-center space-y-3 ${isDragging
                      ? 'border-indigo-400 bg-indigo-500/10'
                      : 'border-slate-700 bg-slate-950/40 hover:border-indigo-500/60 hover:bg-slate-800/40'
                    }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,text/csv"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <div className="w-12 h-12 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400 flex items-center justify-center mx-auto">
                    <Upload className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-200">
                      Drag & drop your CSV file here, or click to browse
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      Supports both Physical Products and Billable Services
                      {visibleCustomFields.length > 0
                        ? ` + ${visibleCustomFields.length} custom catalog field${visibleCustomFields.length > 1 ? 's' : ''}`
                        : ''}
                    </p>
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono">
                    Columns: type, sku, name, description, category, unitPrice, costPrice, taxRatePercent, inventoryQty, reorderLevel, billingFrequency, isActive
                  </div>
                </div>
              )}

              {/* File-level Parse Error */}
              {parseResult?.fileError && (
                <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-rose-400 flex-shrink-0" />
                    <span>{parseResult.fileError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={resetState}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold"
                  >
                    Choose Another File
                  </button>
                </div>
              )}

              {/* Preview & Validation Table */}
              {parseResult && !parseResult.fileError && (
                <div className="space-y-4">
                  {/* File bar + KPI summary */}
                  <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-800/60 border border-slate-700">
                    <div className="flex items-center gap-2.5 text-xs">
                      <FileSpreadsheet className="w-4 h-4 text-indigo-400" />
                      <span className="font-semibold text-slate-200">{fileName}</span>
                      <span className="text-slate-400 font-mono">({previewStats.total} rows)</span>
                    </div>

                    <button
                      type="button"
                      onClick={resetState}
                      className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Replace File
                    </button>
                  </div>

                  {/* Preview KPI Pills */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 rounded-xl bg-slate-800/50 border border-slate-700/80">
                      <div className="text-[10px] uppercase font-mono text-slate-400">New Items</div>
                      <div className="text-lg font-black font-mono text-emerald-400">
                        {previewStats.toCreate}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-800/50 border border-slate-700/80">
                      <div className="text-[10px] uppercase font-mono text-slate-400">Will Update</div>
                      <div className="text-lg font-black font-mono text-amber-400">
                        {previewStats.toUpdate}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-800/50 border border-slate-700/80">
                      <div className="text-[10px] uppercase font-mono text-slate-400">Will Skip (Dup)</div>
                      <div className="text-lg font-black font-mono text-slate-300">
                        {previewStats.toSkip}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-800/50 border border-slate-700/80">
                      <div className="text-[10px] uppercase font-mono text-slate-400">Invalid Rows</div>
                      <div className="text-lg font-black font-mono text-rose-400">
                        {previewStats.invalid}
                      </div>
                    </div>
                  </div>

                  {/* New Categories Notice */}
                  {parseResult.newCategories.length > 0 && (
                    <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-xs text-indigo-200 flex items-center gap-2">
                      <Tag className="w-4 h-4 text-indigo-400 flex-shrink-0" />
                      <span>
                        New categor{parseResult.newCategories.length === 1 ? 'y' : 'ies'} will be
                        auto-added to your catalog picklist:{' '}
                        <strong className="font-mono">{parseResult.newCategories.join(', ')}</strong>
                      </span>
                    </div>
                  )}

                  {/* Filter Tabs */}
                  <div className="flex items-center gap-2">
                    {[
                      { id: 'all', label: `All (${parseResult.rows.length})` },
                      { id: 'valid', label: `Valid (${parseResult.validRows.length})` },
                      { id: 'invalid', label: `Errors (${parseResult.invalidRows.length})` },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setPreviewFilter(tab.id as any)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition ${previewFilter === tab.id
                            ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40'
                            : 'bg-slate-800/60 text-slate-400 border border-slate-700/70 hover:text-slate-200'
                          }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {/* Preview Table */}
                  <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-950/40">
                    <div className="max-h-72 overflow-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="sticky top-0 bg-slate-900 border-b border-slate-800 text-[10px] font-mono uppercase text-slate-400">
                          <tr>
                            <th className="py-2.5 px-3">Row</th>
                            <th className="py-2.5 px-3">Status</th>
                            <th className="py-2.5 px-3">Type</th>
                            <th className="py-2.5 px-3">SKU</th>
                            <th className="py-2.5 px-3">Name</th>
                            <th className="py-2.5 px-3">Category</th>
                            <th className="py-2.5 px-3 text-right">Unit Price</th>
                            <th className="py-2.5 px-3">Details / Errors</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60">
                          {displayedRows.slice(0, 200).map((row) => {
                            const isInvalid = row.errors.length > 0;
                            let badgeClass = 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
                            let badgeLabel = 'New';

                            if (isInvalid) {
                              badgeClass = 'bg-rose-500/15 text-rose-300 border-rose-500/30';
                              badgeLabel = 'Invalid';
                            } else if (row.isDuplicateSku && duplicateStrategy === 'update') {
                              badgeClass = 'bg-amber-500/15 text-amber-300 border-amber-500/30';
                              badgeLabel = 'Update';
                            } else if (row.isDuplicateSku && duplicateStrategy === 'skip') {
                              badgeClass = 'bg-slate-800 text-slate-400 border-slate-700';
                              badgeLabel = 'Skip';
                            }

                            const displayType = row.item?.type || row.raw.type || 'product';
                            const displaySku = row.item?.sku || row.raw.sku || '';
                            const displayName = row.item?.name || row.raw.name || '—';
                            const displayCat = row.item?.category || row.raw.category || 'General';

                            return (
                              <tr
                                key={row.rowNumber}
                                className={isInvalid ? 'bg-rose-950/15' : 'hover:bg-slate-800/30'}
                              >
                                <td className="py-2.5 px-3 font-mono text-slate-400">
                                  #{row.rowNumber}
                                </td>
                                <td className="py-2.5 px-3">
                                  <span
                                    className={`text-[10px] font-bold uppercase font-mono px-2 py-0.5 rounded border ${badgeClass}`}
                                  >
                                    {badgeLabel}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3">
                                  <span className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-300">
                                    {displayType === 'service' ? (
                                      <Wrench className="w-3 h-3 text-emerald-400" />
                                    ) : (
                                      <Package className="w-3 h-3 text-indigo-400" />
                                    )}
                                    {displayType}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 font-mono text-slate-300">
                                  {displaySku || (
                                    <span className="text-slate-500 italic">Auto</span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3 font-semibold text-slate-200 max-w-[180px] truncate">
                                  {displayName}
                                </td>
                                <td className="py-2.5 px-3 text-slate-400 font-mono">
                                  {displayCat}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono text-slate-200">
                                  {row.item ? formatCurrency(row.item.unitPrice) : row.raw.unitPrice || '—'}
                                </td>
                                <td className="py-2.5 px-3">
                                  {isInvalid ? (
                                    <span className="text-rose-400 text-[11px]">
                                      {row.errors.join('; ')}
                                    </span>
                                  ) : row.isDuplicateSku ? (
                                    <span className="text-amber-300/90 text-[11px]">
                                      {row.isDuplicateInFile
                                        ? 'Duplicate SKU within CSV'
                                        : 'SKU exists in catalog'}
                                    </span>
                                  ) : row.item?.type === 'product' ? (
                                    <span className="text-slate-400 font-mono text-[11px]">
                                      Stock: {row.item.inventoryQty ?? 0}
                                    </span>
                                  ) : (
                                    <span className="text-slate-400 font-mono text-[11px]">
                                      {row.item?.billingFrequency.replace('_', ' ')}
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                    {displayedRows.length > 200 && (
                      <div className="px-3 py-2 bg-slate-900 border-t border-slate-800 text-[11px] text-slate-400 font-mono">
                        Showing first 200 of {displayedRows.length} rows. All valid rows will be imported.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 border-t border-slate-800 bg-slate-900/95 flex items-center justify-between gap-3">
          <div className="text-[11px] text-slate-400">
            {!importSummary && parseResult && !parseResult.fileError && previewStats.invalid > 0 && actionableCount > 0 && (
              <span>
                Invalid rows will be skipped; you can download them after import.
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            {importSummary ? (
              <>
                <button
                  type="button"
                  onClick={resetState}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 border border-slate-700 transition"
                >
                  Import Another File
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-5 py-2 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 shadow-md shadow-indigo-500/20 transition"
                >
                  Done
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={isImporting}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 transition disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmImport}
                  disabled={
                    isImporting ||
                    !parseResult ||
                    Boolean(parseResult.fileError) ||
                    actionableCount === 0
                  }
                  className="px-5 py-2 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 shadow-md shadow-indigo-500/20 disabled:opacity-40 disabled:cursor-not-allowed transition flex items-center gap-2"
                >
                  {isImporting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Importing...
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      Import {actionableCount} Item{actionableCount === 1 ? '' : 's'}
                    </>
                  )}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CatalogCsvImportModal;
