// Generates a realistic 3-document test shipment as real PDFs (with a text
// layer) for trying ClearGateAI by hand. Fictional companies.
// Planted error: the packing list states 1,180 bags while the invoice and
// certificate state 1,200 bags (weights match within tolerance).
//   node scripts/make-test-pdfs.mjs
import { jsPDF } from 'jspdf';
import fs from 'node:fs';
import path from 'node:path';

const OUT = path.resolve('test-documents');
fs.mkdirSync(OUT, { recursive: true });

const S = {
  docNo: 'SCB-INV-2026-0419',
  date: '2026-10-28',
  seller: { name: 'Serra Clara Cafés Ltda.', lines: ['Rodovia MG-050, km 112', 'Varginha, Minas Gerais, Brazil'] },
  buyer: { name: 'Caspian Roastery LLC', lines: ['28 Neftchilar Avenue', 'Baku, Azerbaijan'] },
  item: 'Green arabica coffee beans, 60 kg jute bags',
  hs: '0901.11',
  currency: 'USD',
  qty: 1200,
  plQty: 1180,
  weight: 72480,
  value: 403200,
  origin: 'Brazil',
  pol: 'Santos, Brazil',
  pod: 'Poti, Georgia (transit to Baku)',
};

const n = (v, d = 0) => Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const W = 210;

function base(title, rgb) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  doc.setFillColor(...rgb);
  doc.rect(0, 0, W, 3, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(20);
  doc.text(S.seller.name, 15, 20);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(90);
  S.seller.lines.forEach((l, i) => doc.text(l, 15, 26 + i * 4.5));
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(...rgb);
  doc.text(title, W - 15, 21, { align: 'right' });
  return doc;
}

function kv(doc, rows, x, y, vx) {
  rows.forEach(([k, v], i) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(90);
    doc.text(k, x, y + i * 6);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(20);
    doc.text(String(v), vx, y + i * 6, vx > x + 60 ? { align: 'right' } : undefined);
  });
}

function box(doc, x, y, w, h, label, lines) {
  doc.setDrawColor(150);
  doc.setLineWidth(0.3);
  doc.rect(x, y, w, h);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(110);
  doc.text(label, x + 3, y + 5);
  lines.forEach((l, i) => {
    doc.setFont('helvetica', i === 0 ? 'bold' : 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(20);
    doc.text(l, x + 3, y + 11 + i * 4.8);
  });
}

function table(doc, y, cols, rows) {
  let x = 15;
  doc.setFillColor(236, 240, 246);
  doc.rect(15, y, W - 30, 9, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(20);
  cols.forEach((c) => {
    doc.text(c.h, c.right ? x + c.w - 2 : x + 2, y + 6, c.right ? { align: 'right' } : undefined);
    x += c.w;
  });
  rows.forEach((r, ri) => {
    const ry = y + 9 + ri * 10;
    doc.setDrawColor(170);
    doc.rect(15, ry, W - 30, 10);
    let cx = 15;
    doc.setFont('helvetica', r.bold ? 'bold' : 'normal');
    doc.setFontSize(9);
    cols.forEach((c, ci) => {
      const t = String(r[ci]);
      doc.text(c.wrap ? doc.splitTextToSize(t, c.w - 4) : t, c.right ? cx + c.w - 2 : cx + 2, ry + 6, c.right ? { align: 'right' } : undefined);
      cx += c.w;
    });
  });
  return y + 9 + rows.length * 10;
}

function signature(doc, x, y) {
  doc.setDrawColor(30, 58, 138);
  doc.setLineWidth(0.6);
  const pts = [[0, 0], [6, -7], [10, 3], [15, -4], [19, 2], [24, -6], [28, 1], [36, -3], [44, 0]];
  for (let i = 1; i < pts.length; i++) doc.line(x + pts[i - 1][0], y + pts[i - 1][1], x + pts[i][0], y + pts[i][1]);
  doc.line(x + 5, y + 3, x + 46, y + 1.5);
}

function footerAt(doc, text) {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(130);
  doc.text(text, W / 2, 280, { align: 'center' });
}

function footer(doc, text) {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(130);
  doc.text(text, W / 2, 288, { align: 'center' });
}

// ---- Commercial invoice -------------------------------------------------------
{
  const doc = base('COMMERCIAL INVOICE', [29, 78, 216]);
  kv(doc, [['Invoice No.', S.docNo], ['Date', S.date], ['Terms', 'CFR Poti'], ['Currency', S.currency]], 120, 32, W - 15);
  box(doc, 15, 55, 88, 30, 'BILL TO / CONSIGNEE', [S.buyer.name, ...S.buyer.lines]);
  box(doc, 107, 55, 88, 30, 'SHIPMENT', [`Port of loading: ${S.pol}`, `Port of discharge: ${S.pod}`, 'Packages: 1,200 jute bags']);
  const end = table(doc, 95, [
    { h: 'Description of goods', w: 72, wrap: true },
    { h: 'HS code', w: 22 },
    { h: 'Qty (bags)', w: 26, right: true },
    { h: 'Unit price', w: 28, right: true },
    { h: `Amount (${S.currency})`, w: 32, right: true },
  ], [[S.item, S.hs, n(S.qty), n(S.value / S.qty, 2), n(S.value, 2)]]);
  doc.setFillColor(236, 240, 246);
  doc.rect(115, end + 8, 80, 11, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`TOTAL ${S.currency}`, 119, end + 15.5);
  doc.text(n(S.value, 2), W - 18, end + 15.5, { align: 'right' });
  doc.setFontSize(8);
  doc.setTextColor(110);
  doc.text('SHIPPING DETAILS', 15, end + 32);
  kv(doc, [
    ['Total gross weight', `${n(S.weight)} kg`],
    ['Total net weight', `${n(S.qty * 60)} kg`],
    ['Total quantity', `${n(S.qty)} bags`],
    ['Country of origin', S.origin],
  ], 15, end + 39, 75);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(90);
  doc.text('We certify that this invoice is true and correct.', 15, 240);
  signature(doc, 18, 258);
  doc.setDrawColor(150);
  doc.line(15, 263, 85, 263);
  doc.text('Authorised signature — Export Manager', 15, 268);
  footer(doc, `${S.seller.name} · ${S.docNo}`);
  doc.save(path.join(OUT, 'commercial-invoice.pdf'));
}

// ---- Packing list ---------------------------------------------------------------
{
  const doc = base('PACKING LIST', [15, 118, 110]);
  kv(doc, [['Packing list No.', `PL-${S.docNo}`], ['Invoice ref.', S.docNo], ['Date', S.date]], 115, 32, W - 15);
  box(doc, 15, 55, 88, 30, 'CONSIGNEE', [S.buyer.name, ...S.buyer.lines]);
  box(doc, 107, 55, 88, 30, 'TRANSPORT', [`From: ${S.pol}`, `To: ${S.pod}`, 'Container: MSKU 704 218-6 (40ft)']);
  const net = S.plQty * 60;
  const end = table(doc, 95, [
    { h: 'Description', w: 70, wrap: true },
    { h: 'Bags', w: 22, right: true },
    { h: 'Qty (bags)', w: 26, right: true },
    { h: 'Net wt (kg)', w: 30, right: true },
    { h: 'Gross wt (kg)', w: 32, right: true },
  ], [
    [S.item, n(S.plQty), n(S.plQty), n(net), n(S.weight)],
    Object.assign(['TOTAL', n(S.plQty), n(S.plQty), n(net), n(S.weight)], { bold: true }),
  ]);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(110);
  doc.text('SUMMARY', 15, end + 14);
  kv(doc, [
    ['Total packages', `${n(S.plQty)} jute bags`],
    ['Total quantity', `${n(S.plQty)} bags`],
    ['Total gross weight', `${n(S.weight)} kg`],
    ['Country of origin', S.origin],
  ], 15, end + 21, 75);
  signature(doc, 18, 258);
  doc.setDrawColor(150);
  doc.line(15, 263, 85, 263);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(90);
  doc.text('Checked and packed by — Warehouse Supervisor', 15, 268);
  footer(doc, `${S.seller.name} · PL-${S.docNo}`);
  doc.save(path.join(OUT, 'packing-list.pdf'));
}

// ---- Certificate of origin -------------------------------------------------------
{
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  doc.setDrawColor(124, 94, 16);
  doc.setLineWidth(1.2);
  doc.rect(8, 8, W - 16, 281);
  doc.setLineWidth(0.3);
  doc.rect(10, 10, W - 20, 277);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(124, 94, 16);
  doc.text('CERTIFICATE OF ORIGIN', W / 2, 26, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(90);
  doc.text(`Issued by the Chamber of Commerce — Certification Office · No. CO-${S.docNo}`, W / 2, 32, { align: 'center' });
  box(doc, 16, 40, 87, 32, '1. EXPORTER (NAME, ADDRESS, COUNTRY)', [S.seller.name, ...S.seller.lines]);
  box(doc, 107, 40, 87, 32, '2. CONSIGNEE (NAME, ADDRESS, COUNTRY)', [S.buyer.name, ...S.buyer.lines]);
  box(doc, 16, 75, 87, 20, '3. COUNTRY OF ORIGIN', [S.origin]);
  box(doc, 107, 75, 87, 20, '4. TRANSPORT DETAILS', [`${S.pol} to ${S.pod.split(' (')[0]}`]);
  box(doc, 16, 98, 178, 22, '5. DESCRIPTION OF GOODS; MARKS; NUMBER OF PACKAGES', [S.item, `HS ${S.hs} · ${n(S.qty)} jute bags`]);
  box(doc, 16, 123, 56, 20, '6. QUANTITY', [`${n(S.qty)} bags`]);
  box(doc, 76, 123, 56, 20, '7. GROSS WEIGHT', [`${n(S.weight)} kg`]);
  box(doc, 136, 123, 58, 20, '8. INVOICE NO. AND VALUE', [S.docNo, `${S.currency} ${n(S.value, 2)}`]);
  doc.setDrawColor(150);
  doc.rect(16, 146, 178, 110);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(110);
  doc.text('9. CERTIFICATION', 19, 151);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(20);
  doc.text('The undersigned authority hereby certifies that the goods described above', 19, 160);
  doc.text(`originate in ${S.origin}, according to the documents presented.`, 19, 166);
  doc.text(`Place and date: Santos, ${S.date}`, 19, 176);
  // Stamp
  doc.setDrawColor(185, 28, 28);
  doc.setTextColor(185, 28, 28);
  doc.setLineWidth(1);
  doc.circle(160, 215, 26);
  doc.setLineWidth(0.4);
  doc.circle(160, 215, 13);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.text('CHAMBER OF COMMERCE', 160, 197, { align: 'center' });
  doc.text('SANTOS · BRAZIL', 160, 235, { align: 'center' });
  doc.setFontSize(11);
  doc.text('CERTIFIED', 160, 214, { align: 'center' });
  doc.setFontSize(8);
  doc.text(S.date, 160, 220, { align: 'center' });
  signature(doc, 26, 232);
  doc.setDrawColor(150);
  doc.setLineWidth(0.3);
  doc.line(22, 240, 100, 240);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(90);
  doc.text('Signature and stamp of certifying authority', 22, 245);
  footerAt(doc, 'This certificate is valid only with the stamp and signature of the issuing authority.');
  doc.save(path.join(OUT, 'certificate-of-origin.pdf'));
}

console.log('Wrote', fs.readdirSync(OUT).map((f) => `${f} (${fs.statSync(path.join(OUT, f)).size} B)`).join(', '));
