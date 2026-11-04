export const fmtSec = (ms) => (typeof ms === 'number' ? `${(ms / 1000).toFixed(1)} s` : '—');

export const fmtDate = (iso) =>
  iso ? new Date(iso).toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

export function fmtVal(v, field, currency) {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'boolean') return v ? 'Present' : 'Missing';
  if (typeof v === 'number') {
    const s = v.toLocaleString('en-US', { maximumFractionDigits: 2 });
    if (field === 'value' && currency) return `${s} ${currency}`;
    return s;
  }
  return String(v);
}
