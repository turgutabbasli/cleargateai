// PDF and JSON exports for a check.
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { DOCS } from './compare.js';
import { fmtDate, fmtSec, fmtVal } from './format.js';

const LEVEL_RGB = { GREEN: [16, 185, 129], AMBER: [245, 158, 11], RED: [239, 68, 68] };

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportJson(check) {
  const { documents, ...rest } = check;
  const data = {
    ...rest,
    documents: Object.fromEntries(Object.entries(documents).map(([k, d]) => [k, { name: d.name, size: d.size, type: d.type, pageCount: d.pageCount, pdfText: d.text || null }])),
  };
  download(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `${check.reference}-cleargate.json`);
}

export function exportPdf(check, model) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const M = 40;
  let y = M;

  const heading = (text) => {
    if (y > 740) { doc.addPage(); y = M; }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(20, 24, 33);
    doc.text(text, M, y);
    y += 8;
    doc.setDrawColor(220);
    doc.line(M, y, W - M, y);
    y += 16;
  };
  const para = (text, size = 10, color = [50, 56, 70]) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(size);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(text, W - 2 * M);
    if (y + lines.length * size * 1.35 > 800) { doc.addPage(); y = M; }
    doc.text(lines, M, y);
    y += lines.length * size * 1.35 + 6;
  };

  // Title block
  doc.setFillColor(13, 19, 34);
  doc.rect(0, 0, W, 86, 'F');
  doc.setTextColor(255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('ClearGateAI — Shipment check report', M, 40);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`${check.reference}${check.importer ? ` · ${check.importer}` : ''} · ${fmtDate(check.createdAt)} · processing ${fmtSec(check.processingMs)}`, M, 62);
  y = 120;

  // Risk
  const rgb = LEVEL_RGB[check.risk.level];
  doc.setFillColor(...rgb);
  doc.roundedRect(M, y - 16, 150, 54, 6, 6, 'F');
  doc.setTextColor(255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(26);
  doc.text(`${check.risk.score}`, M + 14, y + 20);
  doc.setFontSize(10);
  doc.text(`/100  ${check.risk.level} · ${check.risk.label}`, M + 58, y + 18);
  doc.setTextColor(20, 24, 33);
  doc.setFontSize(10);
  doc.text(`Decision: ${check.decision}`, M + 170, y + 2);
  doc.setFont('helvetica', 'normal');
  doc.text(`AI recommendation: ${check.ai?.recommend || '—'}`, M + 170, y + 18);
  y += 60;

  heading('Risk score breakdown');
  if (check.risk.breakdown.length) {
    autoTable(doc, {
      startY: y,
      margin: { left: M, right: M },
      head: [['Rule', 'Points']],
      body: [...check.risk.breakdown.map((b) => [b.label, `+${b.points}`]), ['Total (capped at 100)', `${check.risk.score}`]],
      styles: { fontSize: 9 },
      headStyles: { fillColor: [13, 19, 34] },
    });
    y = doc.lastAutoTable.finalY + 20;
  } else {
    para('No rules triggered — 0 points.');
  }

  heading('Comparison');
  autoTable(doc, {
    startY: y,
    margin: { left: M, right: M },
    head: [['Field', ...DOCS.map((d) => d.label), 'Status']],
    body: check.comparison.rows.map((r) => [
      r.label,
      ...DOCS.map((d) => fmtVal(r.values[d.key], r.field, r.currencies?.[d.key])),
      r.status === 'NA' ? 'N/A' : r.status,
    ]),
    styles: { fontSize: 8.5, cellPadding: 4 },
    headStyles: { fillColor: [13, 19, 34] },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 4) {
        const v = data.cell.raw;
        data.cell.styles.textColor = v === 'MATCH' ? [16, 150, 105] : v === 'MISMATCH' ? [220, 38, 38] : [120, 120, 120];
        data.cell.styles.fontStyle = 'bold';
      }
    },
  });
  y = doc.lastAutoTable.finalY + 20;

  heading('AI copilot');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(20, 24, 33);
  doc.text('DETECT', M, y);
  y += 14;
  if (check.ai?.detect?.length) check.ai.detect.forEach((d) => para(`• ${d.label}: ${d.summary}`));
  else para('No mismatches detected.');
  doc.setFont('helvetica', 'bold');
  doc.text('EXPLAIN', M, y);
  y += 14;
  para(check.ai?.explain || '—');
  doc.setFont('helvetica', 'bold');
  doc.text('RECOMMEND', M, y);
  y += 14;
  para(check.ai?.recommend || '—');

  heading('Extracted fields');
  autoTable(doc, {
    startY: y,
    margin: { left: M, right: M },
    head: [['Field', ...DOCS.map((d) => d.label)]],
    body: [
      ['File', ...DOCS.map((d) => check.documents[d.key]?.name || '—')],
      ['Document type (AI)', ...DOCS.map((d) => check.extracted[d.key]?.document_type || '—')],
      ['Item', ...DOCS.map((d) => check.extracted[d.key]?.item_description || '—')],
      ['Quantity (units)', ...DOCS.map((d) => fmtVal(check.extracted[d.key]?.quantity_units))],
      ['Gross weight (kg)', ...DOCS.map((d) => fmtVal(check.extracted[d.key]?.gross_weight_kg))],
      ['Total value', ...DOCS.map((d) => fmtVal(check.extracted[d.key]?.total_value, 'value', check.extracted[d.key]?.currency))],
      ['Country of origin', ...DOCS.map((d) => check.extracted[d.key]?.country_of_origin || '—')],
      ['Stamp/signature', ...DOCS.map((d) => fmtVal(check.extracted[d.key]?.has_stamp_or_signature))],
      ['AI confidence', ...DOCS.map((d) => (check.extracted[d.key]?.confidence != null ? `${Math.round(check.extracted[d.key].confidence * 100)}%` : '—'))],
    ],
    styles: { fontSize: 8.5, cellPadding: 4 },
    headStyles: { fillColor: [13, 19, 34] },
  });
  y = doc.lastAutoTable.finalY + 20;

  heading('Processing steps');
  autoTable(doc, {
    startY: y,
    margin: { left: M, right: M },
    head: [['Step', 'Time']],
    body: [...check.steps.map((s) => [s.label, fmtSec(s.ms)]), ['Total', fmtSec(check.processingMs)]],
    styles: { fontSize: 9 },
    headStyles: { fillColor: [13, 19, 34] },
  });
  y = doc.lastAutoTable.finalY + 20;

  heading('Officer decision & activity log');
  if (check.holdReason) para(`Hold reason: ${check.holdReason}`);
  if (check.fixMessage?.text) para(`Fix request sent ${fmtDate(check.fixMessage.sentAt)}:\n${check.fixMessage.text}`, 9);
  autoTable(doc, {
    startY: y,
    margin: { left: M, right: M },
    head: [['Time', 'Action', 'Note']],
    body: check.activity.map((a) => [fmtDate(a.at), a.action, a.note || '']),
    styles: { fontSize: 8.5, cellPadding: 4 },
    headStyles: { fillColor: [13, 19, 34] },
  });
  y = doc.lastAutoTable.finalY + 20;

  // Document previews, one page each
  for (const d of DOCS) {
    const page = check.documents[d.key]?.pages?.[0];
    if (!page) continue;
    doc.addPage();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(20, 24, 33);
    doc.text(`${d.label} — ${check.documents[d.key].name}`, M, M);
    const props = doc.getImageProperties(page);
    const maxW = W - 2 * M;
    const maxH = 760;
    const s = Math.min(maxW / props.width, maxH / props.height);
    doc.addImage(page, 'JPEG', M, M + 14, props.width * s, props.height * s);
  }

  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(140);
    doc.text(`ClearGateAI · decision support only — the officer decides · AI model: ${model || check.ai?.model || '—'} · page ${i}/${pages}`, M, 820);
  }
  doc.save(`${check.reference}-cleargate-report.pdf`);
}

