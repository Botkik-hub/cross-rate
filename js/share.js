// Share text building (pure part) and Web Share / clipboard helpers.
import { formatNumber, fractionDigits } from './money.js';

const NBSP = ' ';

/**
 * rows: [{ code, value, screenText, spec }] in list order (rows without a rate excluded by caller).
 * style: 'codes' | 'local'. locale: UI locale. dateLine: string or null.
 */
export function buildShareText({ rows, note, style, locale, dateLine }) {
  const parts = rows.map((r) => {
    if (style === 'local') return r.screenText;
    const { min, max } = fractionDigits(r.value, r.spec);
    return formatNumber(r.value, locale, min, max) + NBSP + r.code;
  });
  let line = parts.join(' = ');
  const n = (note || '').trim();
  if (n) line = `${n}: ${line}`;
  let text = dateLine ? `${line}\n${dateLine}` : line;
  return text.replace(/ /g, NBSP);
}

export function canShare() {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

/** Resolves true on success. A user cancelling the share sheet resolves false without error. */
export async function shareText(data) {
  try {
    await navigator.share(data);
    return true;
  } catch {
    return false;
  }
}

export async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the textarea fallback
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.className = 'offscreen';
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}
