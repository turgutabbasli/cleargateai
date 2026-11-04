// Renders a synthetic shipment into three document images (A4 @150dpi) with
// <canvas>. The output is a normal PNG File, processed exactly like an upload.

const W = 1240;
const H = 1754;
const FONT = 'Arial, Helvetica, sans-serif';
const INK = '#16181d';
const MUTED = '#5b6270';

const n = (v, d = 0) => Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });

function page() {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  return { c, ctx };
}

function t(ctx, s, x, y, { size = 22, bold = false, color = INK, align = 'left' } = {}) {
  ctx.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(String(s), x, y);
}

function rect(ctx, x, y, w, h, { fill, stroke = '#9aa1ad', lw = 1.5 } = {}) {
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
  }
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.strokeRect(x, y, w, h);
}

function line(ctx, x1, y1, x2, y2, color = '#9aa1ad', lw = 1.5) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function header(ctx, s, title, accent) {
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, W, 14);
  ctx.font = `bold 40px ${FONT}`;
  const room = W - 160 - ctx.measureText(title).width - 40;
  let size = 34;
  ctx.font = `bold ${size}px ${FONT}`;
  while (size > 18 && ctx.measureText(s.seller.name).width > room) {
    size -= 1;
    ctx.font = `bold ${size}px ${FONT}`;
  }
  t(ctx, s.seller.name, 80, 110, { size, bold: true });
  s.seller.lines.forEach((l, i) => t(ctx, l, 80, 148 + i * 30, { size: 22, color: MUTED }));
  t(ctx, title, W - 80, 112, { size: 40, bold: true, align: 'right', color: accent });
}

function signature(ctx, x, y, seed = 1) {
  ctx.save();
  ctx.strokeStyle = '#1e3a8a';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  const k = seed % 7;
  ctx.bezierCurveTo(x + 30, y - 60 - k * 3, x + 55, y + 30, x + 80, y - 20);
  ctx.bezierCurveTo(x + 100, y - 55, x + 120, y + 25, x + 150, y - 10);
  ctx.bezierCurveTo(x + 170, y - 30 - k * 2, x + 185, y + 10, x + 230, y - 15);
  ctx.moveTo(x + 40, y + 12);
  ctx.bezierCurveTo(x + 110, y + 4, x + 170, y + 18, x + 250, y + 2);
  ctx.stroke();
  ctx.restore();
}

function stamp(ctx, cx, cy, ringText, centre, date) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.18);
  ctx.globalAlpha = 0.78;
  ctx.strokeStyle = '#b91c1c';
  ctx.fillStyle = '#b91c1c';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 110, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = `bold 19px ${FONT}`;
  ctx.textAlign = 'center';
  const chars = ringText.toUpperCase().split('');
  const step = (Math.PI * 1.8) / chars.length;
  chars.forEach((ch, i) => {
    ctx.save();
    ctx.rotate(-Math.PI * 0.9 + i * step);
    ctx.fillText(ch, 0, -88);
    ctx.restore();
  });
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText(centre, 0, -4);
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillText(date, 0, 26);
  ctx.restore();
}

function partyBox(ctx, x, y, w, label, party) {
  rect(ctx, x, y, w, 150);
  t(ctx, label, x + 18, y + 32, { size: 18, bold: true, color: MUTED });
  t(ctx, party.name, x + 18, y + 70, { size: 24, bold: true });
  party.lines.forEach((l, i) => t(ctx, l, x + 18, y + 102 + i * 28, { size: 21 }));
}

function table(ctx, x, y, cols, rows) {
  const total = cols.reduce((s, c) => s + c.w, 0);
  rect(ctx, x, y, total, 54, { fill: '#eef1f6' });
  let cx = x;
  cols.forEach((c) => {
    t(ctx, c.h, c.align === 'right' ? cx + c.w - 14 : cx + 14, y + 35, { size: 19, bold: true, align: c.align || 'left' });
    cx += c.w;
  });
  rows.forEach((r, ri) => {
    const ry = y + 54 + ri * 64;
    rect(ctx, x, ry, total, 64);
    let rx = x;
    cols.forEach((c, ci) => {
      if (ci > 0) line(ctx, rx, ry, rx, ry + 64);
      t(ctx, r[ci], c.align === 'right' ? rx + c.w - 14 : rx + 14, ry + 40, { size: 21, align: c.align || 'left', bold: r.bold });
      rx += c.w;
    });
  });
  return y + 54 + rows.length * 64;
}

function invoiceDoc(s) {
  const { c, ctx } = page();
  const accent = '#1d4ed8';
  const inv = s.invoice;
  header(ctx, s, 'COMMERCIAL INVOICE', accent);
  [['Invoice No.', s.docNo], ['Date', s.date], ['Terms', 'CIF ' + s.pod.split(',')[0]], ['Currency', s.currency]].forEach(([k, v], i) => {
    t(ctx, k, W - 380, 170 + i * 32, { size: 20, color: MUTED });
    t(ctx, v, W - 80, 170 + i * 32, { size: 20, bold: true, align: 'right' });
  });
  partyBox(ctx, 80, 320, 520, 'BILL TO / CONSIGNEE', s.buyer);
  rect(ctx, 640, 320, 520, 150);
  t(ctx, 'SHIPMENT', 658, 352, { size: 18, bold: true, color: MUTED });
  t(ctx, `Port of loading: ${s.pol}`, 658, 390, { size: 21 });
  t(ctx, `Port of discharge: ${s.pod}`, 658, 420, { size: 21 });
  t(ctx, `Packages: ${n(s.cartons)} cartons`, 658, 450, { size: 21 });

  const unit = inv.value / inv.qty;
  const end = table(ctx, 80, 530, [
    { h: 'Description of goods', w: 450 },
    { h: 'HS code', w: 140 },
    { h: 'Qty (units)', w: 150, align: 'right' },
    { h: `Unit price`, w: 160, align: 'right' },
    { h: `Amount (${s.currency})`, w: 180, align: 'right' },
  ], [[s.item, s.hs, n(inv.qty), n(unit, 2), n(inv.value, 2)]]);

  [['Subtotal', n(inv.value, 2)], ['Freight & insurance', 'Included']].forEach(([k, v], i) => {
    t(ctx, k, 900, end + 50 + i * 34, { size: 21, color: MUTED, align: 'right' });
    t(ctx, v, 1160, end + 50 + i * 34, { size: 21, align: 'right' });
  });
  rect(ctx, 700, end + 100, 460, 60, { fill: '#eef1f6' });
  t(ctx, `TOTAL ${s.currency}`, 720, end + 140, { size: 24, bold: true });
  t(ctx, n(inv.value, 2), 1140, end + 140, { size: 26, bold: true, align: 'right' });

  const dy = end + 230;
  t(ctx, 'SHIPPING DETAILS', 80, dy, { size: 18, bold: true, color: MUTED });
  [
    ['Total gross weight', `${n(inv.weight)} kg`],
    ['Total net weight', `${n(Math.round(inv.weight * 0.92))} kg`],
    ['Total quantity', `${n(inv.qty)} units`],
    ['Country of origin', inv.origin],
  ].forEach(([k, v], i) => {
    t(ctx, k, 80, dy + 42 + i * 36, { size: 22, color: MUTED });
    t(ctx, v, 420, dy + 42 + i * 36, { size: 22, bold: true });
  });

  t(ctx, 'We certify that this invoice is true and correct.', 80, H - 300, { size: 20, color: MUTED });
  signature(ctx, 90, H - 200, s.docNo.length);
  line(ctx, 80, H - 170, 460, H - 170);
  t(ctx, 'Authorised signature — Export Manager', 80, H - 140, { size: 19, color: MUTED });
  t(ctx, `${s.seller.name} · ${s.docNo}`, W / 2, H - 60, { size: 16, color: MUTED, align: 'center' });
  return c;
}

function packingDoc(s) {
  const { c, ctx } = page();
  const accent = '#0f766e';
  const pl = s.packing;
  header(ctx, s, 'PACKING LIST', accent);
  [['Packing list No.', `PL-${s.docNo}`], ['Invoice ref.', s.docNo], ['Date', s.date]].forEach(([k, v], i) => {
    t(ctx, k, W - 420, 170 + i * 32, { size: 20, color: MUTED });
    t(ctx, v, W - 80, 170 + i * 32, { size: 20, bold: true, align: 'right' });
  });
  partyBox(ctx, 80, 320, 520, 'CONSIGNEE', s.buyer);
  rect(ctx, 640, 320, 520, 150);
  t(ctx, 'TRANSPORT', 658, 352, { size: 18, bold: true, color: MUTED });
  t(ctx, `From: ${s.pol}`, 658, 390, { size: 21 });
  t(ctx, `To: ${s.pod}`, 658, 420, { size: 21 });
  t(ctx, `Marks: ${s.buyer.name.split(' ')[0].toUpperCase()}/${s.docNo.slice(-4)}`, 658, 450, { size: 21 });

  const net = Math.round(pl.weight * 0.92);
  const end = table(ctx, 80, 530, [
    { h: 'Description', w: 400 },
    { h: 'Cartons', w: 120, align: 'right' },
    { h: 'Qty (units)', w: 150, align: 'right' },
    { h: 'Net wt (kg)', w: 175, align: 'right' },
    { h: 'Gross wt (kg)', w: 235, align: 'right' },
  ], [
    [s.item, n(s.cartons), n(pl.qty), n(net), n(pl.weight)],
    Object.assign(['TOTAL', n(s.cartons), n(pl.qty), n(net), n(pl.weight)], { bold: true }),
  ]);

  const dy = end + 80;
  t(ctx, 'SUMMARY', 80, dy, { size: 18, bold: true, color: MUTED });
  [
    ['Total packages', `${n(s.cartons)} cartons`],
    ['Total quantity', `${n(pl.qty)} units`],
    ['Total gross weight', `${n(pl.weight)} kg`],
    ['Country of origin', s.invoice.origin],
  ].forEach(([k, v], i) => {
    t(ctx, k, 80, dy + 42 + i * 36, { size: 22, color: MUTED });
    t(ctx, v, 420, dy + 42 + i * 36, { size: 22, bold: true });
  });

  signature(ctx, 90, H - 200, s.docNo.length + 3);
  line(ctx, 80, H - 170, 460, H - 170);
  t(ctx, 'Checked and packed by — Warehouse Supervisor', 80, H - 140, { size: 19, color: MUTED });
  t(ctx, `${s.seller.name} · PL-${s.docNo}`, W / 2, H - 60, { size: 16, color: MUTED, align: 'center' });
  return c;
}

function originDoc(s) {
  const { c, ctx } = page();
  const co = s.coo;
  rect(ctx, 50, 50, W - 100, H - 100, { stroke: '#7c5e10', lw: 4 });
  rect(ctx, 62, 62, W - 124, H - 124, { stroke: '#7c5e10', lw: 1.5 });
  t(ctx, 'CERTIFICATE OF ORIGIN', W / 2, 150, { size: 46, bold: true, align: 'center', color: '#7c5e10' });
  t(ctx, `Issued by the Chamber of Commerce — Certification Office · No. CO-${s.docNo}`, W / 2, 192, { size: 20, align: 'center', color: MUTED });

  const box = (num, label, x, y, w, h, lines) => {
    rect(ctx, x, y, w, h);
    t(ctx, `${num}. ${label}`, x + 16, y + 30, { size: 17, bold: true, color: MUTED });
    lines.forEach((l, i) => t(ctx, l.text ?? l, x + 16, y + 68 + i * 30, { size: l.size || 22, bold: l.bold }));
  };
  box(1, 'Exporter (name, address, country)', 100, 240, 510, 170, [{ text: s.seller.name, bold: true }, ...s.seller.lines]);
  box(2, 'Consignee (name, address, country)', 630, 240, 510, 170, [{ text: s.buyer.name, bold: true }, ...s.buyer.lines]);
  box(3, 'Country of origin', 100, 430, 510, 110, [{ text: co.origin, bold: true, size: 26 }]);
  box(4, 'Transport details', 630, 430, 510, 110, [`${s.pol} → ${s.pod}`]);
  box(5, 'Description of goods; marks; number of packages', 100, 560, 1040, 140, [
    { text: s.item, bold: true },
    `HS ${s.hs} · ${n(s.cartons)} cartons`,
  ]);
  box(6, 'Quantity', 100, 720, 330, 110, [{ text: `${n(co.qty)} units`, bold: true, size: 26 }]);
  box(7, 'Gross weight', 450, 720, 330, 110, [{ text: `${n(co.weight)} kg`, bold: true, size: 26 }]);
  box(8, 'Invoice no. and value', 800, 720, 340, 110, [{ text: `${s.docNo}`, size: 20 }, { text: `${s.currency} ${n(co.value, 2)}`, bold: true }]);

  rect(ctx, 100, 850, 1040, 620);
  t(ctx, '9. Certification', 116, 880, { size: 17, bold: true, color: MUTED });
  t(ctx, 'The undersigned authority hereby certifies that the goods described above', 116, 930, { size: 22 });
  t(ctx, `originate in ${co.origin}, according to the documents presented.`, 116, 962, { size: 22 });
  t(ctx, `Place and date: ${s.pol.split(',')[0]}, ${s.date}`, 116, 1020, { size: 22 });
  if (co.stamp) {
    stamp(ctx, 900, 1230, 'Chamber of Commerce · Certified ·', 'CERTIFIED', s.date);
    signature(ctx, 170, 1300, s.docNo.length + 5);
  }
  line(ctx, 140, 1340, 560, 1340);
  t(ctx, 'Signature and stamp of certifying authority', 140, 1372, { size: 19, color: MUTED });
  t(ctx, 'This certificate is valid only with the stamp and signature of the issuing authority.', W / 2, H - 110, { size: 17, color: MUTED, align: 'center' });
  return c;
}

const toFile = (canvas, name) =>
  new Promise((resolve) => canvas.toBlob((b) => resolve(new File([b], name, { type: 'image/png' })), 'image/png'));

/** @returns {Promise<{invoice: File, packing: File, origin: File}>} */
export async function renderShipmentDocs(s) {
  const slug = s.key.toLowerCase();
  const [invoice, packing, origin] = await Promise.all([
    toFile(invoiceDoc(s), `${slug}-commercial-invoice.png`),
    toFile(packingDoc(s), `${slug}-packing-list.png`),
    toFile(originDoc(s), `${slug}-certificate-of-origin.png`),
  ]);
  return { invoice, packing, origin };
}
