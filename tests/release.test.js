import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, normalize, relative } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const sw = read('sw.js');

function precacheList() {
  const m = /const PRECACHE = \[([\s\S]*?)\];/.exec(sw);
  assert.ok(m, 'PRECACHE array found');
  return [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
}

const toRel = (fromFile, spec) => relative(root, normalize(join(root, dirname(fromFile), spec))).split('\\').join('/');

function moduleGraph(entry) {
  const seen = new Set();
  const fetched = new Set();
  const stack = [entry];
  while (stack.length) {
    const file = stack.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    const src = read(file);
    for (const m of src.matchAll(/(?:import|export)\s[^'"]*?from\s+['"](\.[^'"]+)['"]/g)) stack.push(toRel(file, m[1]));
    for (const m of src.matchAll(/import\s+['"](\.[^'"]+)['"]/g)) stack.push(toRel(file, m[1]));
    for (const m of src.matchAll(/['"]\.\/(data\/[^'"]+)['"]/g)) fetched.add(m[1]);
  }
  return { modules: [...seen], fetched: [...fetched] };
}

test('sw VERSION equals APP_VERSION', () => {
  const swVersion = /const VERSION = '([^']+)'/.exec(sw)?.[1];
  const appVersion = /APP_VERSION = '([^']+)'/.exec(read('js/version.js'))?.[1];
  assert.ok(swVersion);
  assert.equal(swVersion, appVersion);
});

test('every PRECACHE file exists', () => {
  for (const p of precacheList()) {
    if (p === './') continue;
    assert.ok(existsSync(join(root, p)), `${p} missing`);
  }
});

test('every referenced file is in PRECACHE', () => {
  const list = new Set(precacheList());
  const html = read('index.html');
  const refs = [...html.matchAll(/(?:src|href)="([^"#?:]+)"/g)].map((m) => m[1].replace(/^\.\//, ''));
  const manifest = JSON.parse(read('manifest.webmanifest'));
  refs.push(...manifest.icons.map((i) => i.src));
  const { modules, fetched } = moduleGraph('js/main.js');
  refs.push(...modules, ...fetched);
  for (const r of refs) assert.ok(list.has(r), `${r} is referenced but not in PRECACHE`);
});

test('no inline scripts or styles in index.html', () => {
  const html = read('index.html');
  assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>/.test(html), 'inline <script>');
  assert.ok(!/<style/.test(html), 'inline <style>');
  assert.ok(!/\sstyle="/.test(html), 'inline style attribute');
});

test('no innerHTML in app code', () => {
  for (const f of moduleGraph('js/main.js').modules) {
    assert.ok(!/\.innerHTML\s*=|insertAdjacentHTML|outerHTML\s*=/.test(read(f)), f);
  }
});
