/**
 * Catalog CSV Parser, Validator, Template Generator & Error Exporter
 * Supports RFC 4180 CSV, dynamic tenant custom fields, and duplicate SKU detection.
 */

import { BillingFrequency, ProductOrServiceType } from '../../../types';
import { CustomField } from '../../../types/settings';

export type DuplicateStrategy = 'skip' | 'update';

export interface CatalogCsvImportPayloadItem {
  rowNumber: number;
  type: ProductOrServiceType;
  sku?: string;
  name: string;
  description: string;
  category: string;
  unitPrice: number;
  costPrice: number;
  taxRatePercent: number;
  inventoryQty?: number;
  reorderLevel?: number;
  billingFrequency: BillingFrequency;
  isActive: boolean;
  customFields: Record<string, any>;
}

export interface ParsedCsvRow {
  rowNumber: number;
  raw: Record<string, string>;
  item: CatalogCsvImportPayloadItem | null;
  errors: string[];
  isDuplicateSku: boolean;
  isDuplicateInFile: boolean;
}

export interface CatalogCsvParseResult {
  headers: string[];
  rows: ParsedCsvRow[];
  validRows: ParsedCsvRow[];
  invalidRows: ParsedCsvRow[];
  newCategories: string[];
  fileError?: string;
}

export const STANDARD_CSV_HEADERS = [
  'type',
  'sku',
  'name',
  'description',
  'category',
  'unitPrice',
  'costPrice',
  'taxRatePercent',
  'inventoryQty',
  'reorderLevel',
  'billingFrequency',
  'isActive',
] as const;

const STANDARD_HEADER_SET = new Set<string>(
  STANDARD_CSV_HEADERS.map((h) => h.toLowerCase())
);

const HEADER_ALIASES: Record<string, (typeof STANDARD_CSV_HEADERS)[number]> = {
  type: 'type',
  itemtype: 'type',
  item_type: 'type',
  classification: 'type',
  sku: 'sku',
  skucode: 'sku',
  sku_code: 'sku',
  code: 'sku',
  name: 'name',
  itemname: 'name',
  item_name: 'name',
  productname: 'name',
  product_name: 'name',
  title: 'name',
  description: 'description',
  desc: 'description',
  specifications: 'description',
  category: 'category',
  cat: 'category',
  unitprice: 'unitPrice',
  unit_price: 'unitPrice',
  price: 'unitPrice',
  sellprice: 'unitPrice',
  sell_price: 'unitPrice',
  costprice: 'costPrice',
  cost_price: 'costPrice',
  cost: 'costPrice',
  supplyprice: 'costPrice',
  supply_price: 'costPrice',
  taxratepercent: 'taxRatePercent',
  tax_rate_percent: 'taxRatePercent',
  taxrate: 'taxRatePercent',
  tax_rate: 'taxRatePercent',
  tax: 'taxRatePercent',
  vat: 'taxRatePercent',
  inventoryqty: 'inventoryQty',
  inventory_qty: 'inventoryQty',
  inventory: 'inventoryQty',
  stock: 'inventoryQty',
  stockqty: 'inventoryQty',
  stock_qty: 'inventoryQty',
  qty: 'inventoryQty',
  quantity: 'inventoryQty',
  reorderlevel: 'reorderLevel',
  reorder_level: 'reorderLevel',
  reorder: 'reorderLevel',
  minqty: 'reorderLevel',
  min_qty: 'reorderLevel',
  billingfrequency: 'billingFrequency',
  billing_frequency: 'billingFrequency',
  frequency: 'billingFrequency',
  billing: 'billingFrequency',
  isactive: 'isActive',
  is_active: 'isActive',
  active: 'isActive',
  status: 'isActive',
};

const VALID_BILLING_FREQUENCIES: BillingFrequency[] = [
  'one_time',
  'monthly',
  'quarterly',
  'annual',
];

function normalizeHeaderKey(header: string): string {
  return header.trim().toLowerCase().replace(/[\s-]+/g, '_');
}

/**
 * RFC 4180 compliant CSV parser supporting quoted fields, embedded commas,
 * escaped quotes (""), newlines inside quotes, and UTF-8 BOM stripping.
 */
export function parseCsvMatrix(csvText: string): string[][] {
  const text = csvText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          currentField += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField);
      currentField = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') {
        i++;
      }
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else if (ch === '\n') {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  // Filter out completely blank rows
  return rows.filter((row) => row.some((cell) => cell.trim() !== ''));
}

export function escapeCsvCell(value: unknown): string {
  let str = value === null || value === undefined ? '' : String(value);
  // Neutralize spreadsheet formula injection (OWASP CSV Injection defense)
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function getCustomFieldCsvHeader(field: CustomField): string {
  const normalizedLabel = normalizeHeaderKey(field.label);
  if (
    !field.label.trim() ||
    STANDARD_HEADER_SET.has(normalizedLabel) ||
    HEADER_ALIASES[normalizedLabel]
  ) {
    return `cf:${field.fieldId}`;
  }
  return field.label.trim();
}

function parseOptionalNumber(
  raw: string | undefined,
  fieldLabel: string,
  options: { min?: number; max?: number; integer?: boolean; defaultValue?: number } = {}
): { value: number | undefined; error?: string } {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) {
    return { value: options.defaultValue };
  }
  // Allow currency symbols or thousands commas to be stripped gracefully
  const cleaned = trimmed.replace(/[,$\s]/g, '').replace(/^R(?=\d)/i, '');
  const num = Number(cleaned);
  if (!Number.isFinite(num)) {
    return { value: undefined, error: `${fieldLabel} must be a valid number (got "${trimmed}")` };
  }
  if (options.integer && !Number.isInteger(num)) {
    return { value: undefined, error: `${fieldLabel} must be a whole number (got "${trimmed}")` };
  }
  if (options.min !== undefined && num < options.min) {
    return { value: undefined, error: `${fieldLabel} must be at least ${options.min}` };
  }
  if (options.max !== undefined && num > options.max) {
    return { value: undefined, error: `${fieldLabel} cannot exceed ${options.max}` };
  }
  return { value: num };
}

function parseBooleanValue(
  raw: string | undefined,
  defaultValue: boolean
): { value: boolean; error?: string } {
  const trimmed = (raw ?? '').trim().toLowerCase();
  if (!trimmed) return { value: defaultValue };
  if (['true', 'yes', 'y', '1', 'active', 'enabled'].includes(trimmed)) {
    return { value: true };
  }
  if (['false', 'no', 'n', '0', 'inactive', 'disabled'].includes(trimmed)) {
    return { value: false };
  }
  return { value: defaultValue, error: `Invalid boolean value "${raw}" (use true/false or yes/no)` };
}

export function parseCatalogCsv(
  csvText: string,
  options: {
    existingSkus: Set<string>;
    existingCategories: string[];
    customFields: CustomField[];
  }
): CatalogCsvParseResult {
  const matrix = parseCsvMatrix(csvText);
  if (matrix.length === 0) {
    return {
      headers: [],
      rows: [],
      validRows: [],
      invalidRows: [],
      newCategories: [],
      fileError: 'The uploaded CSV file is empty.',
    };
  }

  const headers = matrix[0].map((h) => h.trim());
  const dataRows = matrix.slice(1);

  if (dataRows.length === 0) {
    return {
      headers,
      rows: [],
      validRows: [],
      invalidRows: [],
      newCategories: [],
      fileError: 'The CSV file contains headers but no data rows.',
    };
  }

  // Build column index map for standard fields and custom fields
  const standardColIndex = new Map<(typeof STANDARD_CSV_HEADERS)[number], number>();
  const customColMap: Array<{ index: number; field: CustomField }> = [];

  const customFieldByLookup = new Map<string, CustomField>();
  for (const cf of options.customFields) {
    customFieldByLookup.set(`cf:${cf.fieldId.toLowerCase()}`, cf);
    customFieldByLookup.set(cf.fieldId.toLowerCase(), cf);
    customFieldByLookup.set(normalizeHeaderKey(cf.label), cf);
  }

  headers.forEach((header, idx) => {
    const normalized = normalizeHeaderKey(header);
    const compact = normalized.replace(/_/g, '');
    const stdMatch = HEADER_ALIASES[normalized] || HEADER_ALIASES[compact];
    if (stdMatch && !standardColIndex.has(stdMatch)) {
      standardColIndex.set(stdMatch, idx);
      return;
    }

    const cfMatch =
      customFieldByLookup.get(header.trim().toLowerCase()) ||
      customFieldByLookup.get(normalized);
    if (cfMatch) {
      customColMap.push({ index: idx, field: cfMatch });
    }
  });

  if (!standardColIndex.has('name')) {
    return {
      headers,
      rows: [],
      validRows: [],
      invalidRows: [],
      newCategories: [],
      fileError: 'Missing required "name" column in CSV header. Download the template for the expected format.',
    };
  }

  const existingCatLower = new Set(
    options.existingCategories.map((c) => c.trim().toLowerCase())
  );
  const discoveredNewCategories = new Map<string, string>();
  const seenSkusInFile = new Set<string>();

  const rows: ParsedCsvRow[] = dataRows.map((cells, idx) => {
    const rowNumber = idx + 2; // 1-indexed including header row
    const raw: Record<string, string> = {};
    headers.forEach((h, colIdx) => {
      raw[h] = (cells[colIdx] ?? '').trim();
    });

    const getStd = (key: (typeof STANDARD_CSV_HEADERS)[number]): string => {
      const colIdx = standardColIndex.get(key);
      return colIdx !== undefined ? (cells[colIdx] ?? '').trim() : '';
    };

    const errors: string[] = [];

    // 1. Type
    const rawType = getStd('type').toLowerCase();
    let type: ProductOrServiceType = 'product';
    if (!rawType) {
      type = 'product';
    } else if (rawType === 'product' || rawType === 'service') {
      type = rawType;
    } else {
      errors.push(`Invalid type "${getStd('type')}" (must be "product" or "service")`);
    }

    // 2. Name (required)
    const name = getStd('name');
    if (!name) {
      errors.push('Name is required');
    }

    // 3. SKU (optional; auto-generated on server if blank)
    const sku = getStd('sku');
    const skuKey = sku.toLowerCase();
    const isDuplicateInFile = Boolean(skuKey && seenSkusInFile.has(skuKey));
    const isDuplicateSku = Boolean(skuKey && (options.existingSkus.has(skuKey) || isDuplicateInFile));
    if (skuKey) {
      seenSkusInFile.add(skuKey);
    }

    // 4. Description & Category
    const description = getStd('description');
    const category = getStd('category') || 'General';

    // 5. Numeric fields
    const unitPriceParsed = parseOptionalNumber(getStd('unitPrice'), 'unitPrice', {
      min: 0,
      defaultValue: 0,
    });
    if (unitPriceParsed.error) errors.push(unitPriceParsed.error);

    const costPriceParsed = parseOptionalNumber(getStd('costPrice'), 'costPrice', {
      min: 0,
      defaultValue: 0,
    });
    if (costPriceParsed.error) errors.push(costPriceParsed.error);

    const taxParsed = parseOptionalNumber(getStd('taxRatePercent'), 'taxRatePercent', {
      min: 0,
      max: 100,
      defaultValue: 0,
    });
    if (taxParsed.error) errors.push(taxParsed.error);

    const inventoryParsed = parseOptionalNumber(getStd('inventoryQty'), 'inventoryQty', {
      min: 0,
      integer: true,
      defaultValue: type === 'product' ? 0 : undefined,
    });
    if (type === 'product' && inventoryParsed.error) errors.push(inventoryParsed.error);

    const reorderParsed = parseOptionalNumber(getStd('reorderLevel'), 'reorderLevel', {
      min: 0,
      integer: true,
      defaultValue: type === 'product' ? 5 : undefined,
    });
    if (type === 'product' && reorderParsed.error) errors.push(reorderParsed.error);

    // 6. Billing Frequency
    const rawFreq = getStd('billingFrequency').toLowerCase().replace(/[\s-]+/g, '_');
    let billingFrequency: BillingFrequency = 'one_time';
    if (rawFreq) {
      if (VALID_BILLING_FREQUENCIES.includes(rawFreq as BillingFrequency)) {
        billingFrequency = rawFreq as BillingFrequency;
      } else {
        errors.push(
          `Invalid billingFrequency "${getStd('billingFrequency')}" (use one_time, monthly, quarterly, or annual)`
        );
      }
    }

    // 7. isActive
    const activeParsed = parseBooleanValue(getStd('isActive'), true);
    if (activeParsed.error) errors.push(`isActive: ${activeParsed.error}`);

    // 8. Custom Fields
    const customFields: Record<string, any> = {};
    for (const { index, field } of customColMap) {
      const rawCfVal = (cells[index] ?? '').trim();
      if (!rawCfVal) {
        if (field.isRequired) {
          errors.push(`Custom field "${field.label}" is required`);
        }
        continue;
      }

      if (field.type === 'number' || field.type === 'currency') {
        const cfNum = parseOptionalNumber(rawCfVal, field.label);
        if (cfNum.error) {
          errors.push(cfNum.error);
        } else if (cfNum.value !== undefined) {
          customFields[field.fieldId] = cfNum.value;
        }
      } else if (field.type === 'boolean') {
        const cfBool = parseBooleanValue(rawCfVal, false);
        if (cfBool.error) {
          errors.push(`${field.label}: ${cfBool.error}`);
        } else {
          customFields[field.fieldId] = cfBool.value;
        }
      } else if (field.type === 'picklist' && field.picklistValues && field.picklistValues.length > 0) {
        const matchedOpt = field.picklistValues.find(
          (opt) => opt.toLowerCase() === rawCfVal.toLowerCase()
        );
        if (!matchedOpt) {
          errors.push(
            `${field.label}: "${rawCfVal}" is not in allowed options (${field.picklistValues.join(', ')})`
          );
        } else {
          customFields[field.fieldId] = matchedOpt;
        }
      } else {
        customFields[field.fieldId] = rawCfVal;
      }
    }

    // Also enforce required custom fields that weren't even present as columns
    const presentCfIds = new Set(customColMap.map((c) => c.field.fieldId));
    for (const cf of options.customFields) {
      if (cf.isRequired && !presentCfIds.has(cf.fieldId)) {
        errors.push(`Missing required custom field column "${cf.label}"`);
      }
    }

    if (errors.length > 0) {
      return {
        rowNumber,
        raw,
        item: null,
        errors,
        isDuplicateSku,
        isDuplicateInFile,
      };
    }

    if (category && !existingCatLower.has(category.toLowerCase())) {
      const catKey = category.toLowerCase();
      if (!discoveredNewCategories.has(catKey)) {
        discoveredNewCategories.set(catKey, category);
      }
    }

    return {
      rowNumber,
      raw,
      item: {
        rowNumber,
        type,
        sku: sku || undefined,
        name,
        description,
        category,
        unitPrice: unitPriceParsed.value ?? 0,
        costPrice: costPriceParsed.value ?? 0,
        taxRatePercent: taxParsed.value ?? 0,
        inventoryQty: type === 'product' ? (inventoryParsed.value ?? 0) : undefined,
        reorderLevel: type === 'product' ? (reorderParsed.value ?? 5) : undefined,
        billingFrequency: type === 'service' ? billingFrequency : 'one_time',
        isActive: activeParsed.value,
        customFields,
      },
      errors: [],
      isDuplicateSku,
      isDuplicateInFile,
    };
  });

  return {
    headers,
    rows,
    validRows: rows.filter((r) => r.errors.length === 0 && r.item !== null),
    invalidRows: rows.filter((r) => r.errors.length > 0),
    newCategories: Array.from(discoveredNewCategories.values()),
  };
}

/**
 * Generates a downloadable CSV template containing standard columns,
 * any tenant-configured catalog custom fields, and two example rows (1 product, 1 service).
 */
export function generateCatalogCsvTemplate(
  customFields: CustomField[],
  categories: string[]
): string {
  const defaultProductCategory = categories[0] || 'Hardware';
  const defaultServiceCategory = categories[1] || categories[0] || 'Consulting';

  const cfHeaders = customFields.map((f) => getCustomFieldCsvHeader(f));
  const allHeaders = [...STANDARD_CSV_HEADERS, ...cfHeaders];

  const sampleCfValue = (field: CustomField): string => {
    if (field.defaultValue !== undefined && field.defaultValue !== null && field.defaultValue !== '') {
      return String(field.defaultValue);
    }
    switch (field.type) {
      case 'boolean':
        return 'true';
      case 'number':
      case 'currency':
        return '0';
      case 'date':
        return '2026-01-01';
      case 'picklist':
        return field.picklistValues?.[0] || '';
      default:
        return '';
    }
  };

  const productExample = [
    'product',
    'HW-SRV-001',
    'Enterprise Rack Server X1',
    '2U dual-socket enterprise server with 3-year hardware warranty',
    defaultProductCategory,
    '24500.00',
    '16200.00',
    '15',
    '12',
    '4',
    'one_time',
    'true',
    ...customFields.map(sampleCfValue),
  ];

  const serviceExample = [
    'service',
    'SVC-SLA-001',
    'Managed Cloud SLA Retainer',
    '24/7 infrastructure monitoring, patching, and monthly architecture review',
    defaultServiceCategory,
    '8500.00',
    '3200.00',
    '15',
    '',
    '',
    'monthly',
    'true',
    ...customFields.map(sampleCfValue),
  ];

  return [
    allHeaders.map(escapeCsvCell).join(','),
    productExample.map(escapeCsvCell).join(','),
    serviceExample.map(escapeCsvCell).join(','),
  ].join('\r\n');
}

export function generateFailedRowsCsv(
  failedRows: Array<{ rowNumber: number; raw: Record<string, string>; errors: string[] }>,
  originalHeaders: string[]
): string {
  const headers = ['row_number', ...originalHeaders, 'error_reason'];
  const lines = [headers.map(escapeCsvCell).join(',')];

  for (const row of failedRows) {
    const cells = [
      row.rowNumber,
      ...originalHeaders.map((h) => row.raw[h] ?? ''),
      row.errors.join(' | '),
    ];
    lines.push(cells.map(escapeCsvCell).join(','));
  }

  return lines.join('\r\n');
}

export function triggerCsvDownload(csvContent: string, filename: string): void {
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
