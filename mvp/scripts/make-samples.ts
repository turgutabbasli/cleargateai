// Creates the sample PDFs in public/samples. All companies are invented.
//   npm run samples
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { PDFDocument, StandardFonts, degrees, rgb, type PDFFont, type PDFPage } from 'pdf-lib';

type Row = [string, string];
interface Spec {
  file: string;
  title: string;
  from: string[];
  to: string[];
  toLabel: string;
  meta: Row[];
  columns: { label: string; width: number; right?: boolean }[];
  lines: string[][];
  summary: Row[];
  closing: string;
}

const INK = rgb(0.09, 0.12, 0.2);
const MUTED = rgb(0.4, 0.44, 0.52);
const RULE = rgb(0.75, 0.78, 0.84);
const LEFT = 48;
const RIGHT = 547;

async function render(s: Spec): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`SAMPLE ${s.title}`);
  pdf.setCreationDate(new Date('2026-12-01T00:00:00Z'));
  pdf.setModificationDate(new Date('2026-12-01T00:00:00Z'));
  const page = pdf.addPage([595, 842]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const text = (p: PDFPage, t: string, x: number, y: number, size = 10, f: PDFFont = font, color = INK) => p.drawText(t, { x, y, size, font: f, color });
  const rightText = (t: string, x: number, y: number, size: number, f: PDFFont) => text(page, t, x - f.widthOfTextAtSize(t, size), y, size, f);
  const rule = (y: number) => page.drawLine({ start: { x: LEFT, y }, end: { x: RIGHT, y }, thickness: 0.8, color: RULE });

  page.drawText('SAMPLE', { x: 130, y: 250, size: 100, font: bold, color: rgb(0.93, 0.94, 0.96), rotate: degrees(35) });
  text(page, 'SAMPLE - not a real document', LEFT, 806, 9, bold, rgb(0.75, 0.2, 0.15));
  text(page, s.title, LEFT, 768, 22, bold);
  s.from.forEach((l, i) => text(page, l, LEFT, 742 - i * 14, 10, i ? font : bold));
  s.meta.forEach(([k, v], i) => { text(page, k, 330, 742 - i * 16, 10, font, MUTED); rightText(v, RIGHT, 742 - i * 16, 10, bold); });
  rule(672);
  text(page, s.toLabel, LEFT, 654, 9, font, MUTED);
  s.to.forEach((l, i) => text(page, l, LEFT, 638 - i * 14, 10, i ? font : bold));

  let y = 570;
  const cells = (row: string[], f: PDFFont) => {
    let x = LEFT;
    s.columns.forEach((c, i) => {
      if (c.right) rightText(row[i] ?? '', x + c.width - 6, y, 10, f); else text(page, row[i] ?? '', x, y, 10, f);
      x += c.width;
    });
  };
  cells(s.columns.map((c) => c.label), bold);
  rule(y - 8);
  for (const line of s.lines) { y -= 26; cells(line, font); }
  rule(y - 12);
  y -= 44;
  for (const [k, v] of s.summary) { text(page, k, 300, y, 11, font, MUTED); rightText(v, RIGHT, y, 11, bold); y -= 20; }
  text(page, s.closing, LEFT, 110, 9, font, MUTED);
  text(page, 'Invented companies. Made for testing ClearGateAI.', LEFT, 60, 8, font, MUTED);
  return pdf.save({ useObjectStreams: false });
}

const INVOICE_COLS = [
  { label: 'Description', width: 199 }, { label: 'HS code', width: 60 }, { label: 'Quantity', width: 60, right: true }, { label: 'Unit', width: 45, right: true },
  { label: 'Unit price', width: 60, right: true }, { label: 'Line total', width: 75, right: true },
];
const PACKING_COLS = [{ label: 'Description', width: 259 }, { label: 'HS code', width: 80 }, { label: 'Quantity', width: 90, right: true }, { label: 'Unit', width: 70, right: true }];
const ORIGIN_COLS = [{ label: 'Description of goods', width: 360 }, { label: 'HS code', width: 139 }];

const INVOICE_END = 'We confirm that the information in this invoice is correct.';
const PACKING_END = 'Packed and checked in our warehouse.';
const ORIGIN_END = 'The undersigned certifies that the goods listed above originate in the country shown.';

const brightvale = ['Brightvale Lighting Co., Ltd.', '18 Lantern Road, Ningbo, China'];
const xezer = ['Xezer Import MMC', '24 Sahil Street, Baku, Azerbaijan'];
const packingA = (file: string, date: string, qty: string, net: string, gross: string, hs: string): Spec => ({
  file, title: 'Packing List', from: brightvale, to: xezer, toLabel: 'Buyer',
  meta: [['Packing list no.', 'PL-0142'], ['Date', date], ['Invoice no.', 'INV-0142']],
  columns: PACKING_COLS, lines: [['LED lamp', hs, qty, 'pcs']],
  summary: [['Total quantity', `${qty} pcs`], ['Number of packages', '20 cartons'], ['Net weight', `${net} kg`], ['Gross weight', `${gross} kg`]], closing: PACKING_END,
});

const deniz = ['Denizkoy Tekstil A.S.', '7 Pamuk Caddesi, Denizli, Turkey'];
const goycha = ['Goycha Home LLC', '11 Bahar Street, Ganja, Azerbaijan'];
const orion = ['Orion Kitchenware Ltd', '52 Harbour Avenue, Istanbul, Turkey'];
const araz = ['Araz Trade MMC', '3 Narimanov Street, Sumgait, Azerbaijan'];

const SPECS: Spec[] = [
  {
    file: 'a-invoice.pdf', title: 'Commercial Invoice', from: brightvale, to: xezer, toLabel: 'Buyer',
    meta: [['Invoice no.', 'INV-0142'], ['Date', '2 December 2026'], ['Incoterm', 'CIP Baku'], ['Currency', 'AZN']],
    columns: INVOICE_COLS, lines: [['LED lamp', '9405', '500', 'pcs', '40.00', '20,000.00']],
    summary: [['Total quantity', '500 pcs'], ['Number of packages', '20 cartons'], ['Gross weight', '1,200 kg'], ['Country of origin', 'China'], ['Total value', 'AZN 20,000.00']], closing: INVOICE_END,
  },
  packingA('a-packing-list.pdf', '3 December 2026', '480', '960', '1,020', ''),
  packingA('a-packing-list-corrected.pdf', '8 December 2026', '500', '1,130', '1,200', '9405'),
  {
    file: 'a-certificate-of-origin.pdf', title: 'Certificate of Origin', from: brightvale, to: xezer, toLabel: 'Consignee',
    meta: [['Certificate no.', 'CO-0142'], ['Date', '4 December 2026'], ['Invoice no.', 'INV-0142']],
    columns: ORIGIN_COLS, lines: [['LED lamp', '9405']], summary: [['Country of origin', 'China']], closing: ORIGIN_END,
  },
  {
    file: 'b-invoice.pdf', title: 'Commercial Invoice', from: deniz, to: goycha, toLabel: 'Buyer',
    meta: [['Invoice no.', 'DT-0157'], ['Date', '30.11.2026'], ['Incoterm', 'FCA Denizli'], ['Currency', 'EUR']],
    columns: INVOICE_COLS, lines: [['Cotton bath towel, 70 x 140 cm', '6302.60', '1.250', 'pcs', '3,20', '4.000,00'], ['Cotton bathrobe, adult, terry', '6208.91', '300', 'pcs', '14,50', '4.350,00']],
    summary: [['Total quantity', '1.550 pcs'], ['Number of packages', '62 cartons'], ['Net weight', '1.420,50 kg'], ['Gross weight', '1.512,00 kg'], ['Country of origin', 'Turkey'], ['Total value', 'EUR 8.350,00']], closing: INVOICE_END,
  },
  {
    file: 'b-packing-list.pdf', title: 'Packing List', from: deniz, to: goycha, toLabel: 'Buyer',
    meta: [['Packing list no.', 'DT-PL-0157'], ['Date', '30.11.2026'], ['Invoice no.', 'DT-0157']],
    columns: PACKING_COLS, lines: [['Cotton bath towel, 70 x 140 cm', '6302.60', '1.250', 'pcs'], ['Cotton bathrobe, adult, terry', '6208.91', '300', 'pcs']],
    summary: [['Total quantity', '1.550 pcs'], ['Number of packages', '62 cartons'], ['Net weight', '1.420,50 kg'], ['Gross weight', '1.512,00 kg']], closing: PACKING_END,
  },
  {
    file: 'b-certificate-of-origin.pdf', title: 'Certificate of Origin', from: deniz, to: goycha, toLabel: 'Consignee',
    meta: [['Certificate no.', 'CO-0157'], ['Date', '01.12.2026'], ['Invoice no.', 'DT-0157']],
    columns: ORIGIN_COLS, lines: [['Cotton bath towel, 70 x 140 cm', '6302.60'], ['Cotton bathrobe, adult, terry', '6208.91']], summary: [['Country of origin', 'Turkey']], closing: ORIGIN_END,
  },
  {
    file: 'c-invoice.pdf', title: 'Commercial Invoice', from: orion, to: araz, toLabel: 'Buyer',
    meta: [['Invoice no.', 'OK-0163'], ['Date', '5 December 2026'], ['Incoterm', 'CPT Baku'], ['Currency', 'USD']],
    columns: INVOICE_COLS, lines: [['Stainless steel cooking pot, 5 litre', '7323.93', '600', 'pcs', '8.50', '5,100.00']],
    summary: [['Total quantity', '600 pcs'], ['Number of packages', '50 cartons'], ['Net weight', '840 kg'], ['Gross weight', '930 kg'], ['Country of origin', 'Turkey'], ['Total value', 'USD 5,100.00']], closing: INVOICE_END,
  },
  {
    file: 'c-packing-list.pdf', title: 'Packing List', from: orion, to: araz, toLabel: 'Buyer',
    meta: [['Packing list no.', 'OK-PL-0163'], ['Date', '5 December 2026'], ['Invoice no.', 'OK-0163']],
    columns: PACKING_COLS, lines: [['Stainless steel cooking pot, 5 litre', '7323.93', '600', 'pcs']],
    summary: [['Total quantity', '600 pcs'], ['Number of packages', '50 cartons'], ['Net weight', '840 kg'], ['Gross weight', '930 kg']], closing: PACKING_END,
  },
  {
    file: 'c-certificate-of-origin.pdf', title: 'Certificate of Origin', from: orion, to: araz, toLabel: 'Consignee',
    meta: [['Certificate no.', 'CO-0163'], ['Date', '6 December 2026'], ['Invoice no.', 'OK-0163']],
    columns: ORIGIN_COLS, lines: [['Stainless steel cooking pot, 5 litre', '7323.93']], summary: [['Country of origin', 'China']], closing: ORIGIN_END,
  },
];

const out = path.join(process.cwd(), 'public', 'samples');
await mkdir(out, { recursive: true });
await Promise.all(SPECS.map(async (s) => writeFile(path.join(out, s.file), await render(s))));
console.log(`Wrote ${SPECS.length} PDFs to public/samples`);
