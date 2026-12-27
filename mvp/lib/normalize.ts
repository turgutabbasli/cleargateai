// Pure text normalisation used by the Matcher.

const fold = (s: string): string =>
  s
    .replace(/[ıİ]/g, 'i').replace(/[əƏ]/g, 'e').replace(/[ßẞ]/g, 'ss').replace(/[øØ]/g, 'o').replace(/[łŁ]/g, 'l')
    .normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();

const words = (s: string): string[] => fold(s).replace(/\./g, '').replace(/&/g, ' and ').split(/[^\p{L}\p{N}]+/u).filter(Boolean);

const COMPANY_SUFFIXES = new Set([
  'llc', 'mmc', 'ltd', 'limited', 'co', 'company', 'inc', 'incorporated', 'corp', 'corporation', 'plc', 'gmbh', 'ag', 'sa', 'srl', 'spa',
  'bv', 'nv', 'as', 'asc', 'jsc', 'ojsc', 'cjsc', 'qsc', 'ooo', 'oao', 'zao', 'sti', 'sirketi', 'fze', 'fzco', 'fzc', 'pvt', 'pte', 'pty', 'sro', 'sarl', 'kg', 'oy', 'ab',
]);

export function normalizeParty(name: string): string {
  const all = words(name);
  const kept = all.filter((w) => !COMPANY_SUFFIXES.has(w));
  return (kept.length ? kept : all).join(' ');
}

const COUNTRY_ALIASES: Record<string, string> = {
  turkiye: 'turkey', tr: 'turkey', 'republic of turkey': 'turkey', 'republic of turkiye': 'turkey', 'turkiye cumhuriyeti': 'turkey',
  prc: 'china', 'pr china': 'china', 'p r china': 'china', cn: 'china', cin: 'china', 'peoples republic of china': 'china', 'people s republic of china': 'china', '中国': 'china',
  usa: 'united states', us: 'united states', 'united states of america': 'united states',
  uk: 'united kingdom', 'great britain': 'united kingdom', uae: 'united arab emirates', deutschland: 'germany', de: 'germany', italia: 'italy', it: 'italy',
  'republic of korea': 'south korea', 'korea republic of': 'south korea', 'korea south': 'south korea', az: 'azerbaijan', azerbaycan: 'azerbaijan', 'republic of azerbaijan': 'azerbaijan',
  'viet nam': 'vietnam', 'russian federation': 'russia',
};

export function normalizeCountry(name: string): string {
  const joined = words(name).join(' ').replace(/^(made in|product of|origin|country of origin) /, '').replace(/^the /, '');
  return COUNTRY_ALIASES[joined] ?? joined;
}

const UNIT_ALIASES: Record<string, string[]> = {
  pcs: ['pcs', 'pc', 'piece', 'pieces', 'ea', 'each', 'unit', 'units', 'adet', 'eded', 'nos', '件', '个', '只'],
  cartons: ['carton', 'cartons', 'ctn', 'ctns', 'box', 'boxes', 'koli', 'karton', '箱'],
  sets: ['set', 'sets', 'takim', '套'],
  pairs: ['pair', 'pairs', 'prs', 'cift'],
  pallets: ['pallet', 'pallets', 'plt', 'plts', 'palet'],
  packages: ['package', 'packages', 'pkg', 'pkgs', 'pack', 'packs', 'bag', 'bags'],
  kg: ['kg', 'kgs', 'kilogram', 'kilograms'],
  m: ['m', 'mtr', 'meter', 'meters', 'metre', 'metres'],
};

/** Standard unit for a word such as "PCS." or null when the word is not a unit we know. */
export function knownUnit(text: string): string | null {
  for (const w of words(text.replace(/\d+/g, ' '))) for (const [unit, names] of Object.entries(UNIT_ALIASES)) if (names.includes(w)) return unit;
  return null;
}

export const normalizeUnit = (text: string): string => knownUnit(text) ?? words(text).join(' ');

export const normalizeHs = (code: string): string => code.replace(/\D/g, '');

/** 9405 and 9405.42 agree: one is a longer form of the other. */
export const hsAgree = (a: string, b: string): boolean => a.startsWith(b) || b.startsWith(a);

/** 0 to 1. Shared words divided by all words. */
export function similarity(a: string, b: string): number {
  const stem = (w: string): string => (w.length > 3 ? w.replace(/(?<=(x|s|ch|sh))es$/, '').replace(/(?<=[^s])s$/, '') : w);
  const x = new Set(words(a).map(stem));
  const y = new Set(words(b).map(stem));
  if (!x.size || !y.size) return 0;
  const shared = [...x].filter((w) => y.has(w)).length;
  return shared / Math.min(x.size, y.size) >= 1 ? 1 : shared / new Set([...x, ...y]).size;
}
