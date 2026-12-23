import { describe, it, expect } from 'vitest';
import {
  generateCatalogCsvTemplate,
  generateFailedRowsCsv,
  parseCatalogCsv,
} from './catalogCsv';
import { CustomField } from '../../../types/settings';

const sampleCustomFields: CustomField[] = [
  {
    fieldId: 'warranty_months',
    label: 'Warranty Months',
    type: 'number',
    isRequired: false,
    isUnique: false,
    blockId: 'default',
    sortOrder: 1,
  },
  {
    fieldId: 'sla_tier',
    label: 'SLA Tier',
    type: 'picklist',
    picklistValues: ['Standard', 'Gold', 'Platinum'],
    isRequired: false,
    isUnique: false,
    blockId: 'default',
    sortOrder: 2,
  },
];

describe('catalogCsv', () => {
  it('generates a downloadable template with standard columns, custom fields, and product/service examples', () => {
    const csv = generateCatalogCsvTemplate(sampleCustomFields, ['Hardware', 'Consulting']);
    const lines = csv.split('\r\n');
    expect(lines.length).toBe(3);
    expect(lines[0]).toContain('type,sku,name,description,category,unitPrice');
    expect(lines[0]).toContain('Warranty Months');
    expect(lines[0]).toContain('SLA Tier');
    expect(lines[1]).toContain('product,HW-SRV-001');
    expect(lines[2]).toContain('service,SVC-SLA-001');
  });

  it('parses valid rows, detects duplicates, discovers new categories, and validates errors', () => {
    const csv = [
      'type,sku,name,description,category,unitPrice,costPrice,taxRatePercent,inventoryQty,reorderLevel,billingFrequency,isActive,Warranty Months,SLA Tier',
      'product,SKU-100,"Server, Pro ""X""",High spec,Networking,15000,10000,15,20,5,one_time,true,36,Gold',
      'service,,Cloud Advisory,Monthly retainer,Consulting,5000,2000,15,,,monthly,yes,,Platinum',
      'product,EXISTING-1,Existing Item,,Hardware,100,50,15,10,2,one_time,true,,',
      'invalid_type,BAD-1,,Missing name,Hardware,-50,10,150,abc,2,weekly,maybe,notnum,InvalidTier',
    ].join('\n');

    const result = parseCatalogCsv(csv, {
      existingSkus: new Set(['existing-1']),
      existingCategories: ['Hardware', 'Consulting'],
      customFields: sampleCustomFields,
    });

    expect(result.fileError).toBeUndefined();
    expect(result.validRows.length).toBe(3);
    expect(result.invalidRows.length).toBe(1);
    expect(result.newCategories).toEqual(['Networking']);

    // Check quoted comma & escaped quotes
    expect(result.validRows[0].item?.name).toBe('Server, Pro "X"');
    expect(result.validRows[0].item?.customFields).toEqual({
      warranty_months: 36,
      sla_tier: 'Gold',
    });

    // Check blank SKU service
    expect(result.validRows[1].item?.sku).toBeUndefined();
    expect(result.validRows[1].item?.type).toBe('service');
    expect(result.validRows[1].item?.billingFrequency).toBe('monthly');

    // Check duplicate SKU detection
    expect(result.validRows[2].isDuplicateSku).toBe(true);

    // Check invalid row errors
    expect(result.invalidRows[0].errors.length).toBeGreaterThanOrEqual(5);
  });

  it('exports failed rows CSV with row_number and error_reason', () => {
    const failedCsv = generateFailedRowsCsv(
      [
        {
          rowNumber: 5,
          raw: { type: 'product', sku: 'BAD-1', name: '' },
          errors: ['Name is required', 'unitPrice must be at least 0'],
        },
      ],
      ['type', 'sku', 'name']
    );

    const lines = failedCsv.split('\r\n');
    expect(lines[0]).toBe('row_number,type,sku,name,error_reason');
    expect(lines[1]).toBe('5,product,BAD-1,,Name is required | unitPrice must be at least 0');
  });

  it('neutralizes spreadsheet formula injection prefixes on CSV export', () => {
    const failedCsv = generateFailedRowsCsv(
      [
        {
          rowNumber: 2,
          raw: { type: '=CMD|calc', sku: '+1+1', name: '@SUM(A1)' },
          errors: ['-injected error'],
        },
      ],
      ['type', 'sku', 'name']
    );

    const lines = failedCsv.split('\r\n');
    expect(lines[1]).toBe("2,'=CMD|calc,'+1+1,'@SUM(A1),'-injected error");
  });
});
