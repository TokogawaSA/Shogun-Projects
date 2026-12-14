function escapeHtml(value: string | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatZar(amount: number): string {
  return `R ${amount.toLocaleString('en-ZA', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Dedicated SARS VAT Act 89 of 1991 HTML document generator (extracted from paymentRoutes.ts).
 */
export function renderSarsTaxInvoiceHtml(inv: any, tenantRecord: any): string {
  const company = ((tenantRecord?.systemConfig?.companyDetails as Record<string, any>) || {});
  const supplierName = company.name || tenantRecord?.name || 'Shogun Projects (Pty) Ltd';
  const supplierVat = company.vatNumber || company.vatRegistrationNumber || '4000000000';
  const supplierCipc = company.cipcNumber || company.cipcRegistrationNumber || '2024/000000/07';
  const supplierAddress = company.address || 'South Africa';

  const subtotal = Number(inv.subtotalExclVat);
  const vat = Number(inv.vatAmount);
  const total = Number(inv.totalInclVat);
  const paid = Number(inv.amountPaid);
  const balanceDue = Math.max(0, total - paid);

  const lineItems = inv.quote?.lineItems || [];
  const rowsHtml =
    lineItems.length > 0
      ? lineItems
          .map(
            (item: any) => `
          <tr>
            <td style="padding:10px;border-bottom:1px solid #e2e8f0;">
              <strong>${escapeHtml(item.productName)}</strong>
              ${item.notes ? `<div style="font-size:12px;color:#64748b;">${escapeHtml(item.notes)}</div>` : ''}
            </td>
            <td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:right;">${Number(item.quantity)}</td>
            <td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:right;">${formatZar(Number(item.unitPrice))}</td>
            <td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:right;">${Number(item.taxRatePercent || 15)}%</td>
            <td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:right;">${formatZar(Number(item.totalPrice))}</td>
          </tr>`
          )
          .join('')
      : `
          <tr>
            <td style="padding:10px;border-bottom:1px solid #e2e8f0;">
              <strong>${escapeHtml(inv.project?.title || 'Professional Services & Project Delivery')}</strong>
              <div style="font-size:12px;color:#64748b;">Tax Invoice ${escapeHtml(inv.invoiceNumber)}</div>
            </td>
            <td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:right;">1</td>
            <td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:right;">${formatZar(subtotal)}</td>
            <td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:right;">15%</td>
            <td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:right;">${formatZar(subtotal)}</td>
          </tr>`;

  return `<!DOCTYPE html>
<html lang="en-ZA">
<head>
  <meta charset="UTF-8" />
  <title>TAX INVOICE ${escapeHtml(inv.invoiceNumber)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; margin: 0; padding: 32px; background: #ffffff; }
    .container { max-width: 820px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; padding: 32px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 20px; margin-bottom: 24px; }
    .badge { display: inline-block; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 700; background: #f1f5f9; color: #0f172a; }
    table { width: 100%; border-collapse: collapse; margin-top: 20px; }
    th { text-align: left; font-size: 12px; text-transform: uppercase; color: #475569; border-bottom: 2px solid #cbd5e1; padding: 10px; }
    .totals { width: 320px; margin-left: auto; margin-top: 24px; }
    .totals tr td { padding: 6px 10px; }
    @media print { body { padding: 0; } .container { border: none; } }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div>
        <h1 style="margin:0;font-size:24px;letter-spacing:0.04em;">TAX INVOICE</h1>
        <p style="margin:4px 0 0;color:#475569;font-size:13px;">SARS VAT Act 89 of 1991 Compliant Document</p>
        <p style="margin:8px 0 0;font-size:13px;"><strong>Invoice No:</strong> ${escapeHtml(inv.invoiceNumber)}</p>
        <p style="margin:2px 0 0;font-size:13px;"><strong>Issued:</strong> ${new Date(inv.createdAt).toLocaleDateString('en-ZA')}</p>
        <p style="margin:2px 0 0;font-size:13px;"><strong>Due Date:</strong> ${new Date(inv.dueDate).toLocaleDateString('en-ZA')}</p>
      </div>
      <div style="text-align:right;">
        <h2 style="margin:0;font-size:18px;">${escapeHtml(supplierName)}</h2>
        <p style="margin:4px 0 0;font-size:12px;color:#475569;">VAT Reg: ${escapeHtml(supplierVat)}</p>
        <p style="margin:2px 0 0;font-size:12px;color:#475569;">CIPC Reg: ${escapeHtml(supplierCipc)}</p>
        <p style="margin:2px 0 0;font-size:12px;color:#475569;">${escapeHtml(supplierAddress)}</p>
        <div style="margin-top:8px;"><span class="badge">${escapeHtml(inv.status)}</span></div>
      </div>
    </div>
    <div style="display:flex;justify-content:space-between;margin-bottom:20px;font-size:13px;">
      <div>
        <div style="font-size:11px;text-transform:uppercase;color:#64748b;font-weight:700;">Billed To</div>
        <div style="font-weight:700;font-size:15px;margin-top:4px;">${escapeHtml(inv.account?.accountName || 'Client Account')}</div>
        ${inv.account?.vatRegistrationNumber ? `<div>Client VAT Reg: ${escapeHtml(inv.account.vatRegistrationNumber)}</div>` : ''}
        ${inv.account?.cipcRegistrationNumber ? `<div>Client CIPC Reg: ${escapeHtml(inv.account.cipcRegistrationNumber)}</div>` : ''}
        ${inv.account?.billingStreet ? `<div>${escapeHtml(inv.account.billingStreet)}, ${escapeHtml(inv.account.billingCity || '')} ${escapeHtml(inv.account.billingPostalCode || '')}</div>` : ''}
      </div>
      <div style="text-align:right;">
        <div style="font-size:11px;text-transform:uppercase;color:#64748b;font-weight:700;">Project Reference</div>
        <div style="font-weight:600;margin-top:4px;">${escapeHtml(inv.project?.title || 'General Account')}</div>
        ${inv.project?.code ? `<div style="color:#64748b;">Code: ${escapeHtml(inv.project.code)}</div>` : ''}
      </div>
    </div>
    <table>
      <thead>
        <tr>
          <th>Description</th>
          <th style="text-align:right;">Qty</th>
          <th style="text-align:right;">Unit Price (Excl. VAT)</th>
          <th style="text-align:right;">VAT %</th>
          <th style="text-align:right;">Line Total</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
    <table class="totals">
      <tr><td>Subtotal (Excl. VAT)</td><td style="text-align:right;">${formatZar(subtotal)}</td></tr>
      <tr><td>SARS VAT (15%)</td><td style="text-align:right;">${formatZar(vat)}</td></tr>
      <tr style="font-weight:700;border-top:2px solid #0f172a;"><td>Total (Incl. VAT)</td><td style="text-align:right;">${formatZar(total)}</td></tr>
      <tr><td>Amount Paid</td><td style="text-align:right;color:#15803d;">- ${formatZar(paid)}</td></tr>
      <tr style="font-weight:700;background:#f8fafc;"><td>Balance Due (${escapeHtml(inv.currency)})</td><td style="text-align:right;">${formatZar(balanceDue)}</td></tr>
    </table>
  </div>
</body>
</html>`;
}
