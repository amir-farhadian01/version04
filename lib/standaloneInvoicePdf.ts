import PDFDocument from 'pdfkit';

// ---------------------------------------------------------------------------
// Standalone invoice PDF generator (for invoices without an order)
// ---------------------------------------------------------------------------

export async function generateStandaloneInvoicePdf(invoice: Record<string, unknown>): Promise<Buffer> {
  const doc = new PDFDocument({ margin: 50, size: 'A4' });
  const chunks: Buffer[] = [];
  const finished = new Promise<Buffer>((resolve, reject) => {
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  const margin = 50;
  let y = 50;

  // Header
  doc.font('Helvetica-Bold').fontSize(20).fillColor('#1a365d');
  doc.text('INVOICE', margin, y);
  y += 30;

  doc.font('Helvetica').fontSize(10).fillColor('#718096');
  doc.text(`Invoice #: ${String(invoice.id ?? '').substring(0, 8) || 'N/A'}`, margin, y);
  y += 14;
  doc.text(`Date: ${(invoice.createdAt as Date)?.toISOString().split('T')[0] ?? 'N/A'}`, margin, y);
  y += 14;
  doc.text(`Status: ${invoice.status}`, margin, y);
  y += 14;
  if (invoice.dueDate) {
    doc.text(`Due Date: ${(invoice.dueDate as Date).toISOString().split('T')[0]}`, margin, y);
    y += 14;
  }
  y += 20;

  // From / To
  const ws = invoice.workspace as Record<string, unknown> | undefined;
  const cust = invoice.customer as Record<string, unknown> | undefined;

  if (ws) {
    doc.font('Helvetica-Bold').fontSize(11).fillColor('#1a202c');
    doc.text('From:', margin, y);
    doc.font('Helvetica').fontSize(10);
    doc.text(`${ws.name ?? ''}`, margin + 10, y + 14);
    if (ws.address) doc.text(`${ws.address}`, margin + 10, y + 28);
    if (ws.phone) doc.text(`Phone: ${ws.phone}`, margin + 10, y + 42);
    y += 60;
  }

  if (cust) {
    doc.font('Helvetica-Bold').fontSize(11);
    doc.text('To:', margin, y);
    doc.font('Helvetica').fontSize(10);
    doc.text(`${cust.displayName ?? ''}`, margin + 10, y + 14);
    if (cust.email) doc.text(`${cust.email}`, margin + 10, y + 28);
    if (cust.address) doc.text(`${cust.address}`, margin + 10, y + 42);
    y += 60;
  }

  y += 10;

  // Line items table
  const tableTop = y;
  doc.font('Helvetica-Bold').fontSize(10).fillColor('#ffffff');
  doc.rect(margin, tableTop, 500, 20).fill('#1a365d');

  doc.fillColor('#ffffff');
  doc.text('Description', margin + 5, tableTop + 4, { width: 240 });
  doc.text('Qty', margin + 250, tableTop + 4, { width: 50, align: 'right' });
  doc.text('Unit Price', margin + 310, tableTop + 4, { width: 80, align: 'right' });
  doc.text('Amount', margin + 400, tableTop + 4, { width: 100, align: 'right' });

  y = tableTop + 22;
  const lineItems = invoice.lineItems as Array<{ description: string; quantity: number; unitPrice: number }>;

  doc.font('Helvetica').fontSize(10).fillColor('#1a202c');
  for (const item of lineItems) {
    const amount = item.quantity * item.unitPrice;
    doc.text(item.description, margin + 5, y, { width: 240 });
    doc.text(String(item.quantity), margin + 250, y, { width: 50, align: 'right' });
    doc.text(`$${(item.unitPrice / 100).toFixed(2)}`, margin + 310, y, { width: 80, align: 'right' });
    doc.text(`$${(amount / 100).toFixed(2)}`, margin + 400, y, { width: 100, align: 'right' });
    y += 20;
  }

  y += 10;

  // Totals
  doc.rect(margin + 300, y, 200, 60).stroke('#e2e8f0');
  doc.font('Helvetica').fontSize(10);
  doc.text('Subtotal:', margin + 310, y + 8, { width: 80 });
  doc.text(`$${((invoice.subtotal as number || 0) / 100).toFixed(2)}`, margin + 400, y + 8, { width: 100, align: 'right' });
  doc.text('Tax:', margin + 310, y + 24, { width: 80 });
  doc.text(`$${((invoice.tax as number || 0) / 100).toFixed(2)}`, margin + 400, y + 24, { width: 100, align: 'right' });

  doc.font('Helvetica-Bold');
  doc.text('Total:', margin + 310, y + 40, { width: 80 });
  doc.text(`$${((invoice.total as number || 0) / 100).toFixed(2)}`, margin + 400, y + 40, { width: 100, align: 'right' });

  y += 75;

  // Notes
  if (invoice.notes) {
    doc.font('Helvetica').fontSize(9).fillColor('#718096');
    doc.text(`Notes: ${invoice.notes}`, margin, y);
  }

  // Footer
  y = doc.page.height - 75; // Above the bottom margin, or pdfkit starts a second page.
  doc.rect(margin, y - 10, 495, 0.5).fill('#e2e8f0');
  doc.font('Helvetica').fontSize(9).fillColor('#718096');
  doc.text('Thank you for your business!', margin, y, { width: 495, align: 'center' });

  doc.end();
  return finished;
}
