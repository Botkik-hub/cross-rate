// Currency metadata: data file entries plus Intl-derived names, symbols and locales.
import { isoDigits, symbolOf } from './money.js';

const DATA_URL = './data/currencies.json';

let byCode = new Map();

/** Load data/currencies.json; never throws (falls back to Intl-only data). */
export async function loadCurrencies(fetchFn = globalThis.fetch) {
  try {
    const res = await fetchFn(DATA_URL);
    const list = await res.json();
    setCurrencyData(list);
  } catch {
    setCurrencyData([]);
  }
}

export function setCurrencyData(list) {
  byCode = new Map();
  if (!Array.isArray(list)) return;
  for (const e of list) {
    if (e && typeof e.code === 'string' && /^[A-Z]{3}$/.test(e.code)) byCode.set(e.code, e);
  }
}

export function knownCodes() {
  return [...byCode.keys()];
}

/**
 * True when the engine really has number data for `locale`. Some engines list a locale as
 * supported but only carry stub data and format it like English ("KZT 1,234.50" for kk-KZ).
 * A non-English locale whose output equals the English output is treated as unsupported;
 * when that is a false alarm the fallback produces the same text anyway.
 */
function hasNumberData(locale, code) {
  try {
    if (Intl.NumberFormat.supportedLocalesOf([locale]).length === 0) return false;
    if (locale.split('-')[0] === 'en') return true;
    const opts = { style: 'currency', currency: code, numberingSystem: 'latn' };
    return new Intl.NumberFormat(locale, opts).format(1234567.5) !== new Intl.NumberFormat('en', opts).format(1234567.5);
  } catch {
    return false;
  }
}

// Currencies whose code does not start with a country code, or whose likely language is not
// the one used for money: a representative locale.
const LOCALE_OVERRIDES = {
  XOF: 'fr-SN',
  XAF: 'fr-CM',
  XCD: 'en-AG',
  XPF: 'fr-PF',
  XCG: 'nl-CW',
  ANG: 'nl-CW',
  CNH: 'zh-CN',
};

/**
 * For a currency not in the data file: guess its country from the first two letters of the code
 * (MDL -> MD) and the country's main language from CLDR likely subtags (MD -> ro).
 * Returns [{ region, locale, lang }] or [] when no sensible guess exists.
 */
export function guessLocales(code) {
  try {
    if (LOCALE_OVERRIDES[code]) {
      const [lang, region] = LOCALE_OVERRIDES[code].split('-');
      return [{ region, locale: LOCALE_OVERRIDES[code], lang }];
    }
    if (code.startsWith('X')) return [];
    const region = code.slice(0, 2);
    if (!new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' }).of(region)) return [];
    const lang = new Intl.Locale('und-' + region).maximize().language;
    if (!lang || lang === 'und') return [];
    return [{ region, locale: `${lang}-${region}`, lang }];
  } catch {
    return [];
  }
}

const infoCache = new Map();

/**
 * Info for any code: { code, known, base, dropMinorFrom, locales, numberLocales, primaryLocale, symbol }.
 * locales: all data-file entries (countries, languages). numberLocales: those the engine can format.
 * Codes not in the data file get defaults (section 9).
 */
export function currencyInfo(code) {
  if (infoCache.has(code)) return infoCache.get(code);
  const e = byCode.get(code);
  const locales = Array.isArray(e?.locales)
    ? e.locales.filter((l) => l && typeof l.locale === 'string')
    : guessLocales(code);
  const numberLocales = locales.filter((l) => hasNumberData(l.locale, code));
  const primaryLocale = numberLocales[0]?.locale ?? 'en';
  const info = {
    code,
    known: !!e,
    base: Number.isInteger(e?.decimals) ? e.decimals : isoDigits(code),
    dropMinorFrom: Number.isFinite(e?.dropMinorFrom) ? e.dropMinorFrom : null,
    locales,
    numberLocales,
    primaryLocale,
    nameOverrides: e?.nameOverrides && typeof e.nameOverrides === 'object' ? e.nameOverrides : {},
    symbol: symbolOf(code, primaryLocale),
  };
  infoCache.set(code, info);
  return info;
}

const dnCache = new Map();
function displayNames(lang, type) {
  const key = lang + ':' + type;
  if (!dnCache.has(key)) {
    let dn = null;
    try {
      dn = new Intl.DisplayNames([lang], { type, fallback: 'none' });
    } catch {
      dn = null;
    }
    dnCache.set(key, dn);
  }
  return dnCache.get(key);
}

const PROBE = { currency: 'USD', language: 'en', region: 'US' };
const dataCache = new Map();

/**
 * Some engines claim a language but silently answer in the default language
 * (Chrome returns Russian currency names for kk). Probe one known value: if the
 * answer equals the default-language answer, the language has no data of that type.
 */
function hasNames(lang, type) {
  const key = lang + ':' + type;
  if (dataCache.has(key)) return dataCache.get(key);
  let ok = false;
  try {
    const def = new Intl.DisplayNames(undefined, { type });
    const defLang = def.resolvedOptions().locale.split('-')[0];
    ok = defLang === lang || displayNames(lang, type)?.of(PROBE[type]) !== def.of(PROBE[type]);
  } catch {
    ok = false;
  }
  dataCache.set(key, ok);
  return ok;
}

function of(lang, type, value) {
  try {
    if (!hasNames(lang, type)) return undefined;
    const v = displayNames(lang, type)?.of(value);
    return v && v !== value ? v : undefined;
  } catch {
    return undefined;
  }
}

/** Currency name in a language, or undefined when the device has no data. */
export function currencyName(code, lang) {
  return of(lang, 'currency', code) ?? currencyInfo(code).nameOverrides[lang];
}

/** Name for the main list: UI language, then English, then the code. */
export function listName(code, uiLang) {
  return currencyName(code, uiLang) ?? currencyName(code, 'en') ?? code;
}

export function regionName(region, uiLang) {
  return of(uiLang, 'region', region) ?? region;
}

// Fallback self-names for the languages in data/currencies.json, for devices without that data.
const LANG_SELF = {
  ru: 'русский', en: 'English', de: 'Deutsch', fr: 'français', es: 'español', it: 'italiano',
  fi: 'suomi', cs: 'čeština', pl: 'polski', hu: 'magyar', ro: 'română', bg: 'български',
  sv: 'svenska', nb: 'norsk bokmål', da: 'dansk', is: 'íslenska', uk: 'українська',
  be: 'беларуская', kk: 'қазақ тілі', ky: 'кыргызча', uz: 'oʻzbekcha', ka: 'ქართული',
  hy: 'հայերեն', az: 'azərbaycan', tr: 'Türkçe', he: 'עברית', ar: 'العربية', sw: 'Kiswahili',
  hi: 'हिन्दी', ur: 'اردو', zh: '中文', ja: '日本語', ko: '한국어', th: 'ไทย', vi: 'Tiếng Việt',
  id: 'Indonesia', ms: 'Melayu', fil: 'Filipino', pt: 'português',
  fa: 'فارسی', sq: 'shqip', nl: 'Nederlands', bs: 'bosanski', bn: 'বাংলা', rn: 'Ikirundi',
  dz: 'རྫོང་ཁ', ti: 'ትግርኛ', am: 'አማርኛ', fo: 'føroyskt', ak: 'Akan', hr: 'hrvatski',
  ht: 'kreyòl ayisyen', km: 'ខ្មែរ', lo: 'ລາວ', si: 'සිංහල', st: 'Sesotho', mg: 'Malagasy',
  mk: 'македонски', my: 'မြန်မာ', mn: 'монгол', af: 'Afrikaans', ne: 'नेपाली', tpi: 'Tok Pisin',
  sr: 'српски', rw: 'Ikinyarwanda', so: 'Soomaali', tg: 'тоҷикӣ', tk: 'türkmen dili',
  to: 'lea fakatonga', bi: 'Bislama', sm: 'Gagana Sāmoa', sn: 'chiShona',
};

/** Language name written in that language, first letter capitalized ("Čeština"). */
export function languageSelfName(lang) {
  const n = of(lang, 'language', lang) ?? LANG_SELF[lang] ?? of('en', 'language', lang) ?? lang;
  // Georgian text has no capitals; uppercasing would switch it to the Mtavruli script.
  if (lang === 'ka') return n;
  return n.charAt(0).toLocaleUpperCase(lang) + n.slice(1);
}

/** Local languages of a currency, excluding ru and en, deduplicated. */
export function localLangs(code) {
  const out = [];
  for (const l of currencyInfo(code).locales) {
    if (l.lang && l.lang !== 'ru' && l.lang !== 'en' && !out.includes(l.lang)) out.push(l.lang);
  }
  return out;
}

/** Lowercase and strip diacritics ("Česká" -> "ceska"). */
export function foldText(s) {
  return String(s)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();
}

const haystackCache = new Map();
function haystack(code) {
  if (haystackCache.has(code)) return haystackCache.get(code);
  const info = currencyInfo(code);
  const parts = [code, info.symbol ?? ''];
  for (const lang of ['ru', 'en', ...localLangs(code)]) parts.push(currencyName(code, lang) ?? '');
  for (const l of info.locales) {
    if (l.region) parts.push(regionName(l.region, 'ru'), regionName(l.region, 'en'));
  }
  const h = foldText(parts.join(' | '));
  haystackCache.set(code, h);
  return h;
}

/** Filter codes by a search query (code, symbol, names, countries). */
export function searchCodes(codes, query) {
  const q = foldText(query.trim());
  if (!q) return codes;
  return codes.filter((c) => haystack(c).includes(q));
}
