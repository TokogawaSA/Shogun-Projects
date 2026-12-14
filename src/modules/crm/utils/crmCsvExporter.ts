import { escapeCsvCell } from '../../../utils/urlSecurity';

export interface CsvFieldDescriptor {
  name: string;
  label: string;
}

/**
 * Formula-injection-safe CRM CSV exporter (neutralizes leading `=`, `+`, `-`, `@`, `\t`, `\r`).
 */
export function downloadSafeCrmCsv(params: {
  moduleName: string;
  rows: Record<string, any>[];
  columns: CsvFieldDescriptor[];
  resolveValue: (row: Record<string, any>, fieldName: string) => unknown;
}): void {
  const { moduleName, rows, columns, resolveValue } = params;
  if (rows.length === 0 || columns.length === 0) return;

  const headerLine = columns.map((c) => escapeCsvCell(c.label)).join(',');
  const bodyLines = rows.map((row) =>
    columns
      .map((col) => {
        const val = resolveValue(row, col.name);
        const normalized =
          typeof val === 'object' && val !== null ? JSON.stringify(val) : val;
        return escapeCsvCell(normalized);
      })
      .join(',')
  );

  const csvContent = [headerLine, ...bodyLines].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute(
    'download',
    `${moduleName}_export_${new Date().toISOString().slice(0, 10)}.csv`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
