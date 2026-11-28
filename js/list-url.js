// Parse and build the shared-list link (?c=...&p=...). Pure.

export const MAX_LIST = 20;

/**
 * Parse a link, a "?c=..." query, or "c=..." text.
 * allowed: Set of accepted codes. Returns { codes, pinned } or null.
 */
export function parseListParams(input, allowed) {
  if (typeof input !== 'string') return null;
  let text = input.trim();
  const q = text.indexOf('?');
  if (q !== -1) text = text.slice(q + 1);
  const hash = text.indexOf('#');
  if (hash !== -1) text = text.slice(0, hash);
  let params;
  try {
    params = new URLSearchParams(text);
  } catch {
    return null;
  }
  const raw = params.get('c');
  if (!raw) return null;
  const codes = [];
  for (const part of raw.split(',')) {
    const code = part.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(code) || !allowed.has(code) || codes.includes(code)) continue;
    codes.push(code);
    if (codes.length >= MAX_LIST) break;
  }
  if (codes.length === 0) return null;
  let pinned = (params.get('p') || '').trim().toUpperCase();
  if (!codes.includes(pinned)) pinned = null;
  if (pinned) {
    codes.splice(codes.indexOf(pinned), 1);
    codes.unshift(pinned);
  }
  return { codes, pinned };
}

/** base: app URL without query (location.origin + location.pathname). Commas stay literal. */
export function buildListUrl(base, { codes, pinned }) {
  let url = base + '?c=' + codes.join(',');
  if (pinned && codes.includes(pinned)) url += '&p=' + pinned;
  return url;
}

/**
 * mode 'replace': take the incoming list and pin.
 * mode 'add': append missing codes until the limit, keep own pin.
 * Returns { list: { codes, pinned }, dropped: number }.
 */
export function mergeLists(current, incoming, mode) {
  if (mode === 'replace') {
    return { list: { codes: [...incoming.codes], pinned: incoming.pinned }, dropped: 0 };
  }
  const codes = [...current.codes];
  let dropped = 0;
  for (const c of incoming.codes) {
    if (codes.includes(c)) continue;
    if (codes.length >= MAX_LIST) dropped++;
    else codes.push(c);
  }
  return { list: { codes, pinned: current.pinned }, dropped };
}
