# Multi-currency converter (PWA): implementation spec

- Spec version: 1.1 (2026-11-28)
- App name: **Cross Rate** (repository `cross-rate`). Keep the name in one constant (`APP_NAME`) so it can be changed in one place. Internal identifiers (storage key prefix, cache name prefix) use a separate constant `STORAGE_PREFIX = 'kurs'` that never changes with the display name, so a rename does not wipe user data.
- Audience of this file: the developer (human or model) who implements the app.
- This file lives in a public repository. Do not add personal data, names, emails or private URLs to it or to any file in the repo.

---

## 1. Summary

A single-screen web app (installable PWA) that shows a list of currencies. The user types an amount in any row and every other row updates immediately. Think of the old xe.com "multi-currency" page, rebuilt as a phone-first app.

It is built for a small group of friends (tens of people, not thousands) who live across several countries and think in several currencies at once. It is a static site: no backend, no accounts, no database, no analytics. It is hosted on GitHub Pages and installed to the home screen.

Core ideas:

1. **Type in any row**, all other rows convert instantly.
2. **Works offline** with cached rates. The app contacts the rates API only while it is being used, at most once an hour (cache TTL 1 hour), and always shows the date of the rates in use.
3. **Calculator inside the input**: `120+45*2` works, results convert live.
4. **Share the result as text** ("dinner 1 200 CZK = 49 EUR = 24 800 KZT") and **share your currency list as a link**.
5. **Learning layer**: for each currency show its name in Russian, English and the local language(s), and how prices are written in the countries that use it.

Maintenance model: the owner is not a programmer. The app must need no server upkeep, no build step to deploy, and no secrets.

## 2. Goals and non-goals

### Goals (v1)

- Features F1 to F7 in section 7, all of them.
- Runs well on iPhone Safari and as an installed home-screen app. Works on Android Chrome and desktop browsers too.
- Zero runtime dependencies, small payload (target under 100 KB excluding `currencies.json`).
- Readable, plain, non-"AI-looking" visual design (section 8.4).

### Non-goals (v1)

- Accounts, cloud sync between devices (lists travel only via link).
- Charts, historical rates.
- Rate alerts and push notifications (need a server that polls rates; out of proportion for this project).
- Home-screen widgets (impossible in a web app; needs a native app).
- Crypto, precious metals.
- Money transfer, fees comparison.
- Per-currency bank markup (planned for v2, see section 15).
- Ads, analytics, telemetry, third-party scripts or fonts.
- App Store distribution.

## 3. Users and context

- Primary user is the owner. Friends are similar: multi-country lives, a mix of iPhone and probably Android.
- UI language: Russian by default, English as the alternative (auto-detect from the browser, user can override).
- Rates are mid-market reference rates, not what a bank or cash exchange gives. The app must say so (section 7, F7 and section 8.5).

## 4. Decisions

| Decision | Status | Notes |
|---|---|---|
| Static PWA, no backend | Confirmed | |
| Host on GitHub Pages | Confirmed | Public repo, project site under `/<repo>/` |
| Rates fetched on demand only, cache TTL 1 hour, no scheduled requests | Confirmed | Section 6.5 |
| Features F1 to F7 in v1 | Confirmed | Section 7 |
| Learning layer (names, price notation) | Confirmed | F7 |
| No country flags | Confirmed | Flags are unreliable on Windows and ambiguous for EUR/USD |
| Own on-screen keypad instead of the OS keyboard | **Proposed, not explicitly confirmed** | Needed because iOS numeric keyboard has no `+ - * /`. Flag to the owner after the first working build |
| Keypad includes `(` and `)` keys | Confirmed | Section 8.2 |
| Every row (active one included) uses the currency's own country notation, code first | Confirmed | F6, section 8.1 |
| Every currency the API returns can be added | Confirmed | Section 9. Adding a currency never triggers a network request |
| Shared text keeps minor units exactly as on screen | Confirmed | F3 |
| Typed amount restored if the app is reopened within 30 minutes | Confirmed | Section 6.4 |
| Paste: 1 or 2 digits after a lone separator are decimals, 3 or more mean thousands | Confirmed | F2 |
| Vanilla JS, no framework | Proposed | Section 5 |
| Rates source open.er-api.com | Proposed | Verify terms, CORS and response format first (section 14) |
| Accent color dark green | Proposed | Section 8.4 |
| UI languages ru and en only | Proposed | |
| "Show all names in the list" off by default | Proposed | Toggle in settings |
| Default list CZK, EUR, USD, pinned CZK | Proposed | Owner will pick her own after first run |

## 5. Tech stack

| Layer | Choice | Why |
|---|---|---|
| Language | Plain JavaScript, ES2020 modules (`<script type="module">`) | No build step, deploys by uploading files, easy for a non-programmer to inspect |
| Markup and styles | One `index.html`, plain CSS with custom properties | Same reason; theming (light/dark) via custom properties |
| State | Tiny hand-written store (subscribe/dispatch), one state object | The app has one screen and about 15 state fields |
| Rendering | Direct DOM updates, keyed rows (reuse nodes by currency code) | Keeps scroll position, focus and drag state stable; no virtual DOM needed |
| Number and text formatting | Built-in `Intl.NumberFormat`, `Intl.DisplayNames`, `Intl.DateTimeFormat` | Gives per-country price notation and currency names with no data files to maintain |
| Offline | Service worker + `manifest.webmanifest` | PWA install and offline app shell |
| Persistence | `localStorage` behind a safe wrapper | Small data, synchronous, works in service-worker-free pages |
| Tests | `node --test` (Node 20+), pure modules only. A minimal `package.json` containing only `{ "type": "module", "private": true }` so Node treats `.js` files as ES modules (no dependencies, no scripts needed) | No test framework dependency |
| Hosting | GitHub Pages, deploy from `main` branch root, `.nojekyll` file present | Free, HTTPS automatic |
| Rates API | `https://open.er-api.com/v6/latest/USD` (primary, to be verified) | Free, no key, ~160 currencies |

Rules for the implementer:

- No frameworks, no bundlers, no npm runtime dependencies. If drag-and-drop proves too costly to hand-write, vendoring a single MIT-licensed file (for example SortableJS) is allowed, with its license text in `vendor/`, and must be noted in the README.
- No inline `<script>` or `<style>` and no inline `style=""` in HTML (needed for the CSP in section 11). Set dynamic styles through the CSSOM (`element.style.setProperty`).
- All URLs are relative (`./js/main.js`, not `/js/main.js`). The site is served from a sub-path (`https://<user>.github.io/<repo>/`) and absolute paths break there.
- Browser targets: iOS and iPadOS Safari 16.4+, current Chrome, Edge, Firefox, Safari on desktop. `<dialog>` and `Intl.DisplayNames` are required features.
- Code style: Prettier defaults, 2-space indent, semicolons. Comments only where the reason is not obvious.

## 6. Architecture

### 6.1 Repository layout

```
/
├── index.html
├── manifest.webmanifest
├── sw.js
├── .nojekyll
├── package.json                 only { "type": "module", "private": true }, for node --test
├── README.md                    developer README (English)
├── SPEC.md                      this file
├── docs/
│   └── OWNER-GUIDE.ru.md        plain-language guide for the owner (Russian): how to publish, update, what to do if it breaks
├── css/
│   └── app.css
├── js/
│   ├── main.js                  bootstrap, wiring
│   ├── version.js               export const APP_VERSION
│   ├── store.js                 state container
│   ├── actions.js               all state transitions
│   ├── expr.js                  expression normalizer, tokenizer, parser, evaluator (pure)
│   ├── money.js                 convert(), fraction digits rules, formatMoney() (pure)
│   ├── typed.js                 formatting of the expression text while typing (pure)
│   ├── edit.js                  keypad editing rules: applyKey(active, key) -> active (pure)
│   ├── rates.js                 rates service: cache, freshness, fetch, validation
│   ├── storage.js               safe localStorage wrapper with in-memory fallback
│   ├── list-url.js              parse/build the ?c=...&p=... link (pure)
│   ├── share.js                 build share text, call Web Share / clipboard
│   ├── currencies.js            loads data/currencies.json, names and locales via Intl, search
│   ├── i18n.js                  UI strings (ru, en), locale helpers
│   ├── ui/
│   │   ├── rows.js              main list rendering
│   │   ├── keypad.js            on-screen keypad and hardware keyboard events (calls edit.js)
│   │   ├── sheet-manage.js      add / reorder / pin / remove sheet
│   │   ├── sheet-info.js        currency info sheet (learning layer)
│   │   ├── sheet-settings.js    settings sheet
│   │   ├── sheet-share.js       share-text sheet and shared-list sheet
│   │   ├── sheet-help.js        "How to use" sheet
│   │   ├── drag.js              pointer-events reorder logic
│   │   ├── dom.js               element helpers (textContent only), icons, dialog setup
│   │   └── toast.js
│   └── pwa.js                   service worker registration, update prompt, install hint
├── data/
│   └── currencies.json
├── icons/
│   ├── icon-192.png
│   ├── icon-512.png
│   ├── icon-maskable-512.png
│   ├── apple-touch-icon-180.png
│   └── icon.svg                 source
├── tools/
│   ├── serve.js                 local static server for testing (not runtime)
│   └── make-icons.js            renders the PNG icons (not runtime)
└── tests/
    ├── expr.test.js
    ├── money.test.js
    ├── typed.test.js
    ├── edit.test.js
    ├── rates.test.js
    ├── list-url.test.js
    ├── currencies.test.js
    ├── share.test.js
    └── release.test.js          checks versions match and precache list is complete
```

### 6.2 Data flow

```
 user input (keypad / hardware keyboard / paste)
        │
        ▼
   actions.js ──► store (state)
        │              │
        │              ▼
        │       render (rows, header, sheets)
        │              ▲
   rates.js ───────────┘   (rates arrive asynchronously, state.rates updates, rows re-render)
        ▲
        │ fetch on demand, only when the cache is older than 1 hour
   open.er-api.com
```

Pure modules (`expr`, `money`, `typed`, `edit`, `list-url`) take plain values and return plain values. `rates.js` receives `fetch`, `now` and `storage` as parameters so it can be tested without a browser.

### 6.3 State model

```js
state = {
  list: { codes: ['CZK', 'EUR', 'USD'], pinned: 'CZK' },   // pinned is null or one of codes
  active: {
    code: 'CZK',          // the row being typed in
    expr: '1',            // canonical expression text, '.' as decimal separator, no grouping
    fresh: true,          // true right after a row switch or "=": next digit replaces expr
    lastValue: 1          // exact value of the last valid expr; other rows use it while expr is invalid
  },
  rates: null | {
    base: 'USD',
    table: { USD: 1, EUR: 0.92, ... },
    providerUpdatedAt: 1731400000000,  // ms (provider gives seconds; convert once when parsing)
    fetchedAt: 1731403000000           // ms, when this app last fetched successfully
  },
  ratesStatus: 'idle' | 'loading' | 'error',
  settings: {
    uiLang: 'auto' | 'ru' | 'en',
    alwaysShowMinor: false,
    learnMode: false,               // show all names under the code in main rows
    shareStyle: 'codes' | 'local',  // codes: "1 200 CZK", local: "1 200 Kč"
    includeRateDate: false
  },
  ui: {
    keypadVisible: true,
    sheet: null | 'manage' | 'info' | 'settings' | 'share' | 'sharedList',
    infoCode: null,
    pendingSharedList: null | { codes, pinned }   // parsed link waiting for the user's choice
  },
  flags: { seenHint: false, installHintDismissed: false },
  storageAvailable: true            // false when localStorage is blocked (section 10)
}
```

All timestamps in state and storage are milliseconds.

Single source of truth: the exact numeric value of the active row comes from evaluating `active.expr`. Other rows are always computed from that exact value, never from the rounded text shown in another row.

### 6.4 Storage

Keys (all values JSON, each wrapped in `{ v: 1, data: ... }`):

| Key | Content |
|---|---|
| `kurs.list.v1` | `{ codes, pinned }` |
| `kurs.settings.v1` | settings object |
| `kurs.rates.v1` | rates object from 6.3 |
| `kurs.flags.v1` | `{ seenHint, installHintDismissed }` |
| `kurs.session.v1` | `{ code, expr, savedAt }`, the last typed amount (see below) |

The `kurs` prefix is `STORAGE_PREFIX`, not `APP_NAME`.

Rules:

- Every read goes through `storage.js`: `try/catch`, JSON parse, schema validation, fall back to defaults on any problem. Never throw to the caller.
- If `localStorage` is unavailable (private mode, blocked), use an in-memory object and keep working.
- A stored `v` higher than the app understands is ignored (defaults used), never overwritten blindly on read.
- The amount survives short interruptions only. iOS often kills a home-screen app in the background, so on every change save `{ code, expr, savedAt }` to `kurs.session.v1` (debounced, about 300 ms). On launch, if `savedAt` is less than 30 minutes ago and `code` is still in the list and in the rates table, restore it (`fresh: true`).
- Otherwise on launch: the active row is the pinned currency, or the first listed currency that has a rate, with expression `1`. This shows raw rates immediately.

### 6.5 Rates service (`rates.js`)

Source: `GET https://open.er-api.com/v6/latest/USD`. All rates are relative to USD. Conversion formula:

```
value_to = value_from * (table[to] / table[from])
```

Expected response fields (verify against the live API before coding, section 14): `result` ("success"), `time_last_update_unix`, `time_next_update_unix`, `base_code`, `rates`.

Rates are fetched only on demand, never on a schedule. There are no timers, no periodic polling and no background requests. The cache has a 1-hour TTL (`RATES_TTL_MS = 60 * 60 * 1000`, one constant).

The app needs rates at these moments:

- The app starts or comes back to the foreground (`visibilitychange` to `visible`).
- The user interacts with the main screen: a key press, a paste, a row switch, adding a currency. This covers an app left open for hours. Check at most once a minute.
- The user presses refresh in the header or the Retry button.

At each of these moments (except the explicit refresh, see below):

1. No cache: fetch.
2. Cache `fetchedAt` older than `RATES_TTL_MS`: fetch in the background while still showing the cached rates.
3. Otherwise do nothing.

The provider's `time_next_update_unix` is not used. The free provider updates about once a day, so most hourly fetches return the same data. That is expected; the header shows the provider's date, not the fetch time.

Fetch rules:

- 8 second timeout with `AbortController`.
- Validate before saving: `result === 'success'`, `rates` is a plain object, `rates.USD === 1`. Entries whose value is not a finite number greater than 0 are dropped, not fatal. If fewer than 30 valid entries remain or any of the other checks fail, keep the old cache and treat it as an error.
- After a failed attempt wait at least 30 minutes before the next automatic attempt (doubling up to 6 hours). Store the backoff state in memory only.
- Manual refresh button in the header: fetches even within the TTL, but at most once every 10 minutes. If pressed sooner while rates are fresh, show the toast "Rates are up to date" and do not call the API. When the cache is stale, missing, or the last attempt failed, manual refresh (and the Retry button) always tries, ignoring both the 10-minute limit and the backoff.
- Never block rendering on the network. Render from cache first, update when the fetch resolves.

What the header shows:

- Rates date: `providerUpdatedAt` formatted in the user's local time zone, for example "Rates as of 12 Nov 2026, 09:00".
- Normal state: neutral secondary color.
- Stale state: `providerUpdatedAt` older than 72 hours (based on the provider's date, not `fetchedAt`, so a provider that stops updating is still detected). Show the date in the warning color and add "(not updated)".
- No cache and no network: empty state in place of the list (section 8.1).

Attribution: show the rates source with a link in Settings (about section). Check the provider's terms for the exact required wording (section 14).

Optional fallback source (implementer decides after verifying it works): a second free API used only if the primary fails. If added, its host must be in the CSP `connect-src`.

### 6.6 Service worker (`sw.js`)

- `const VERSION = '2026.11.28-1'` (same value as `APP_VERSION` in `js/version.js`; `tests/release.test.js` fails if they differ).
- Cache name: `kurs-shell-<VERSION>`. A hand-written `PRECACHE` array lists every file the app needs offline (html, css, js, json, icons, manifest). The test checks that every file in `PRECACHE` exists, and that every file referenced from `index.html`, imported by a module, loaded with `fetch` (`data/currencies.json`) or listed in `manifest.webmanifest` is in the list.
- `install`: precache the shell, requesting each file with `new Request(url, { cache: 'reload' })` so files are not taken from a stale HTTP cache. `activate`: delete only caches whose name starts with `kurs-shell-` and is not the current one (other apps may share the origin), then `clients.claim()`.
- `fetch`: for same-origin GET requests, cache-first with network fallback. For navigations, fall back to the cached `index.html`, matched with `ignoreSearch: true` so links with `?c=...` work offline. Cross-origin requests (the rates API) are not touched by the service worker; `rates.js` and `localStorage` handle that cache.
- Do not call `skipWaiting()` automatically. When a new worker is waiting, `pwa.js` shows a toast "Update available" with a "Reload" action that posts `SKIP_WAITING` to the worker and reloads on the following `controllerchange`. Reload only if the user pressed "Reload" (a first install also fires `controllerchange` because of `clients.claim()`, and must not reload the page).
- Resuming an installed app is not a navigation, so the browser does not check for a new worker. `pwa.js` calls `registration.update()` on `visibilitychange` to `visible` (at most once an hour).
- Register with `navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' })`. GitHub Pages serves files with a short cache lifetime; `updateViaCache: 'none'` makes sure `sw.js` itself is revalidated.

### 6.7 Hosting, deploy, release

- Repository public, Pages enabled from `main` branch, root folder. File `.nojekyll` in the root.
- Deploy = commit to `main`. The site updates in 1 to 2 minutes at `https://<user>.github.io/<repo>/`.
- Release checklist (put it in `docs/OWNER-GUIDE.ru.md` and README):
  1. Change `VERSION` in `sw.js` and `APP_VERSION` in `js/version.js` to the same new value.
  2. Run `node --test` (if the owner cannot, a developer does it before merging).
  3. Commit to `main`, wait for Pages to finish, open the site, confirm the version in Settings.
- Installed apps pick up a new version after the next launch plus the update toast (6.6).

### 6.8 PWA metadata

`manifest.webmanifest`:

```json
{
  "name": "Kurs",
  "short_name": "Kurs",
  "start_url": "./",
  "scope": "./",
  "display": "standalone",
  "background_color": "#F6F4EF",
  "theme_color": "#F6F4EF",
  "icons": [
    { "src": "icons/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png" },
    { "src": "icons/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
```

In `index.html` `<head>`:

- `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`
- `<link rel="manifest" href="manifest.webmanifest">`
- `<link rel="apple-touch-icon" href="icons/apple-touch-icon-180.png">` (iOS ignores manifest icons for the home screen; the 180 px PNG must have no transparency)
- `<meta name="apple-mobile-web-app-capable" content="yes">` and `<meta name="mobile-web-app-capable" content="yes">`
- `<meta name="apple-mobile-web-app-status-bar-style" content="default">`
- `<meta name="theme-color">` twice with `media="(prefers-color-scheme: light|dark)"`
- `<meta name="robots" content="noindex">` (asks search engines not to list it; not a guarantee)
- `<meta name="referrer" content="no-referrer">`
- CSP meta tag (section 11)

Icon: simple geometric mark (for example two overlapping circles or a bare "K"), one accent color on a light background. No coins, no dollar signs, no gradients. Generate PNGs once from `icons/icon.svg` with any tool; the generator script is not part of runtime and may live in `tools/`.

## 7. Features

### F1. Offline use with rates date, on-demand refresh

Behavior as in 6.5 and 6.6.

Acceptance criteria:

- First visit online: rates load, list works. Switch to airplane mode, force-quit the app, reopen: app opens, list works, header shows the date of the cached rates.
- Opening and using the app many times within an hour causes at most one request to the rates API. An app that is not opened makes no requests at all (check in DevTools Network).
- Fetch failure with a cache present: list keeps working, toast "Could not update rates", no empty state.
- First launch with no network and no cache: empty state "No rates yet. Connect to the internet once." with a Retry button.
- A malformed API response never overwrites a good cache (unit-tested).

### F2. Calculator in the input

The active row holds an expression, not just a number. Examples: `120+45*2` = 210, `(1+2)*3` = 9, `1 200,50+0,5` = 1201.

Parser (`expr.js`), no `eval`, no `Function`:

```
expr    := term (('+' | '-') term)*
term    := unary (('*' | '/') unary)*
unary   := ('+' | '-') unary | primary
primary := NUMBER | '(' expr ')'
```

The keypad and hardware keys write canonical text directly (through `edit.js`). The normalizer below is for pasted text:

- Operators: `×`, `·` map to `*`; `x`, `X`, `х`, `Х` (Cyrillic) map to `*` only when there is a digit or `)` before them and a digit, `(` or `-` after them (ignoring spaces). Otherwise they are letters and are removed with the others (so "MXN 100" becomes `100`, not `*100`). `÷`, `:` map to `/`; `−` (U+2212), `–`, `—` map to `-`.
- Remove all whitespace, including U+00A0 and U+202F. Whitespace between digits is a thousands separator, so `1 200` is 1200 and `2 3` is 23.
- Remove currency symbols and remaining letters (a pasted "1 200 Kč" becomes `1200`).
- Decimal and thousands separators inside one number:
  - Only `,` or only `.` appearing once: the decision depends on the minor-unit digits of the active row's currency (`base` from F6: 2 for CZK/EUR/USD, 0 for JPY, 3 for KWD). The normalizer takes `decimals` as a parameter.
    - At most `decimals` digits after it (including none): decimal separator. CZK: `1,5` = 1.5, `1,50` = 1.5, `12,` = 12. KWD: `1.250` = 1.25.
    - More than `decimals` digits after it: not a decimal separator; it is removed. CZK: `1,234` = 1234, `1.200` = 1200. JPY: `1,5` = 15, `1.234` = 1234. KWD: `1.2345` = 12345.
    - Exception: when the part before it is exactly `0`, it is always a decimal separator (`0.125` = 0.125, `0,0062` = 0.0062), because a leading `0` cannot start a thousands group.
    - Typing on the keypad is not affected (it writes canonical text directly).
  - The same separator appearing more than once: thousands separators (`1.234.567` = 1234567).
  - Both appear: the last one is decimal, the other is thousands (`1.234,56` = 1234.56 and `1,234.56` = 1234.56).
- The canonical stored form uses `.` for decimals and has no grouping.
- If nothing is left after normalization, the paste is ignored.

Leniency while typing:

- Trailing operators and trailing empty `(` are ignored (`12+` and `12+(` evaluate to 12).
- Unclosed `(` are closed automatically.
- An empty expression evaluates to 0.
- Other errors (double operators like `2**3`, empty parentheses in the middle, two numbers without an operator that are not whitespace-separated digits) produce `{ ok: false }`. The UI then keeps `active.lastValue` for the other rows, dimmed, and shows a small error mark in the active row. It does not show an error dialog.

Limits:

- Expression length at most 48 characters, at most 15 digits per number, absolute result at most 1e15. Beyond that: keypad ignores further input, paste is truncated or rejected, overflow shows an error mark.
- A converted row whose absolute value exceeds 1e15 shows `—` with the error mark instead of a number (a large VND or IDR value can exceed the input limit).
- Division by zero: error mark (`DIV_ZERO`), never `Infinity` or `NaN` on screen.
- Clean floating-point noise: `Number(result.toPrecision(15))` (12 would cut legitimate 15-digit inputs).
- Percent is not supported in v1.

Keypad semantics (section 8.2): the Enter key (`↵`, internally `=`) replaces the expression with its computed value (rounded to display digits of the active currency), sets `fresh: true` and closes the keypad. If the expression is invalid, it does nothing and the keypad stays open.

`fresh` rule: after a row switch or `=`, the next digit key starts a new expression; the next operator key continues from the current value.

Acceptance: the test vectors in section 12.

### F3. Share the result as text

Settings and share actions:

- A share button in the header opens a small sheet: optional note field (placeholder "Note, e.g. dinner"), preview of the text, buttons "Share" (uses `navigator.share` when available) and "Copy" (`navigator.clipboard.writeText`, with a fallback to a temporary textarea and `execCommand('copy')` if the Clipboard API is unavailable).
- A copy button in the header (left of share) copies the whole result line in one tap, without opening the sheet: the same text as below with no note, for example `1 CZK = 3,98 RUB = 20,36 KZT`, then shows the toast "Copied: {text}".
- Output format, one line:

```
dinner: 1,200.00 CZK = 48.98 EUR = 25,940 KZT
```

- All rows in the current list order, each as amount plus code, joined by ` = `. The note, if present, goes first followed by `: `. The active row contributes its computed value, not the expression text. Rows without a rate are left out.
- `shareStyle: 'codes'` (default) uses `1 200 CZK`: the number is formatted with the UI language locale (so the whole line uses one set of separators), with the same fraction digits as the screen (F6 rules), then U+00A0 and the code.
- `'local'` uses each row's exact on-screen text (`1 200,00 Kč`, `48,98 €`).
- Replace U+202F with U+00A0 in the output.
- If `includeRateDate` is on, append a second line: `Rates as of 12 Nov 2026`.
- Example in `codes` style with the ru UI: `ужин: 1 200,00 CZK = 48,98 EUR = 25 940 KZT` (KZT drops minor units per F6 rule 1).

Acceptance: shared text has the same amounts and fraction digits as the screen; works from the installed app on iOS (share sheet opens) and on desktop (clipboard).

### F4. Share the currency list as a link

Link format: `<app URL>?c=CZK,EUR,KZT,USD&p=CZK`, where the app URL is `location.origin + location.pathname` (works on localhost and under any sub-path). Commas are written literally (build the string by hand; `URLSearchParams.toString()` would encode them as `%2C`). The parser accepts both forms.

- `c`: comma-separated, ordered ISO codes. `p`: optional pinned code.
- Parsing (`list-url.js`, pure and unit-tested): uppercase, keep only codes matching `^[A-Z]{3}$` that are in the allowed set, drop duplicates, cap at 20, ignore everything else. If nothing valid remains, ignore the link entirely. The allowed set is passed in by the caller: codes in `currencies.json`, plus `Intl.supportedValuesOf('currency')`, plus the keys of the cached rates table. It does not require a rate (rates may not be loaded yet); a code without a rate behaves as in section 10.
- `p` is kept only if it is in `c`; the parser moves it to the front (the pinned currency is always first).
- The URL is untrusted input. Never put any part of it into `innerHTML`. Only whitelisted codes survive parsing.
- Opening a link never changes the user's list silently. Show a sheet: "Shared list: CZK, EUR, KZT, USD" with buttons "Replace my list", "Add missing to my list", "Cancel". After the choice, remove the parameters from the address bar with `history.replaceState`.
  - Replace: the list and the pin become the link's.
  - Add missing: append codes not already in the list, in link order, until the 20 limit; the user's own pin is kept and the link's pin is ignored. If some codes did not fit, say so in a toast.
- Create a link: Settings → "Share my list" (`navigator.share` with the URL, fallback copy).
- **iOS storage separation (important):** on iOS, an installed home-screen web app has its own storage, separate from Safari. A friend who taps your link opens it in Safari, not in their installed app, so the list would be applied in the wrong place. Therefore also provide Settings → "Open a shared list": a text field where the user pastes the link (or just the part after `?`), parsed by the same function and applied inside the installed app. Mention this in the on-screen hint next to "Share my list". Test this on a real iPhone (section 14). The same applies to links opened inside messenger in-app browsers (Telegram, WhatsApp, Instagram), whose storage is separate and may be temporary.

Acceptance: link round-trip (build, parse) is unit-tested; applying a link follows the sheet flow; malformed links do nothing.

### F5. Reorder and pin the base currency

- In the manage sheet each list row has a drag handle, a pin button and a remove button.
- **Pin**: at most one pinned currency. The pinned currency is always first in the list, shows a pin icon, and is the active row at app launch. Pinning another currency moves the pin. Unpinning leaves the row where it is.
- **Reorder**: drag the handle (Pointer Events, `touch-action: none` on the handle only, so the sheet still scrolls). Dragging is limited to non-pinned rows. Also keyboard support: focus the handle, `ArrowUp`/`ArrowDown` move the row. The reordered list is saved on drop.
- **Remove**: `-` button removes the row. The last remaining row cannot be removed (button disabled).
- List size limit: 20 currencies. At the limit, "add" is disabled with a hint.
- The main screen has no swipe gestures and no editing controls; everything editable lives in the manage sheet.

Acceptance: order and pin persist after reload; drag works with a finger on iPhone and with the mouse on desktop; arrow keys move rows.

### F6. Decimals and number formatting

Each non-active row shows its value formatted for the country of the currency (section 9 gives each currency a `locales` list; the first supported one is used):

```js
new Intl.NumberFormat(locale, { style: 'currency', currency: code,
  minimumFractionDigits: d, maximumFractionDigits: dMax }).format(value)
```

Fraction digit rules (`money.js`, pure and unit-tested). Let `base` be the currency's `decimals` from the data file if present, otherwise the ISO default from `new Intl.NumberFormat('en', { style: 'currency', currency: code }).resolvedOptions().maximumFractionDigits` (2 for most; 0 for JPY, KRW, VND, CLP, ISK, UGX, PYG; 3 for KWD, BHD, OMR, JOD, TND). The data file only sets `decimals` where practice differs from ISO (for example IDR 0).

1. If `alwaysShowMinor` is off and the currency has `dropMinorFrom` (for example KZT, RUB, UZS, HUF, AMD, value 1000) and `abs(value) >= dropMinorFrom`: show 0 fraction digits.
2. Else if `value != 0` and `abs(value) < 1`: `min = base`, `max = max(min, min(6, ceil(-log10(abs(value))) + 1))` so tiny values keep two significant digits (0.0062, not 0.01). The outer `max` matters: `Intl.NumberFormat` throws `RangeError` when min > max (KWD 0.5 would give min 3, max 2).
3. Else: `min = max = base`.

Symbol: taken from `formatToParts` of the currency's primary locale with `currencyDisplay: 'narrowSymbol'` (the `currency` part). If it equals the code, the row shows no separate symbol.

Other rules:

- Thousands separators always on (grouping comes from the locale; INR uses lakh grouping via `en-IN`).
- Negative values show a minus sign.
- Zero shows `0` formatted normally.
- Row layout: the currency code comes first (left part of the row), then the amount in the full country notation of the currency's primary locale, including its symbol and its position (`67,80 €`, `$67.80`, `33 100 ₸`).
- The active row uses the same country notation: its big line shows the typed expression with the decimal separator and grouping of the currency's primary locale (`typed.js` takes the locale as a parameter), so switching rows never changes how a number looks. When the expression contains an operator and is valid, a small second line shows `= <result formatted in the currency's locale>`.
- When the user switches the active row, the new expression is the current converted value rounded to that currency's display digits, as a plain canonical number (for example `33100`). This avoids long tails like `33100.000001`; the small rounding drift is acceptable.

Acceptance: test vectors in section 12 (JPY has no decimals, KZT 1 234 567 has none, 0.0062 EUR keeps four decimals, 1234.5 CZK shows `1 234,50 Kč` with U+00A0 or similar grouping from the locale).

### F7. Learning layer: names and price notation

Purpose: the owner and friends want to learn how each currency is called in Russian, English and the local language(s), and how prices are written there.

Names come from the browser, not from a hand-typed table:

```js
new Intl.DisplayNames(['ru'], { type: 'currency' }).of('CZK')   // Russian name
new Intl.DisplayNames(['en'], { type: 'currency' }).of('CZK')   // English name
new Intl.DisplayNames(['cs'], { type: 'currency' }).of('CZK')   // local name
```

- Create the formatters with `fallback: 'none'` so missing data returns `undefined` instead of the code. Missing name: use `nameOverrides[lang]` from `currencies.json` if present, otherwise hide that line in the info sheet (in the main list, fall back to the English name). Test the less common ones on a real iPhone: KZT, GEL, BYN, AMD, UZS, KGS, AZN.
- `data/currencies.json` carries a native name in `nameOverrides` for every local language of every listed currency, so the original-language name always appears even when the device has no data for that language (Chrome has none for Kazakh, for example). The device name is preferred when it exists. A unit test fails if any local language lacks an override. Language labels have the same kind of built-in fallback (`LANG_SELF` in `currencies.js`). Georgian labels are not capitalized, because Georgian script has no capitals in normal text. Currencies that are not in the data file have no known local language and show only Russian and English.
- Language labels in the "Names" block are each written in their own language, as in the mockup: `new Intl.DisplayNames([lang], { type: 'language' }).of(lang)`, first letter capitalized ("Русский", "English", "Čeština"). Country names use `Intl.DisplayNames(uiLang, { type: 'region' })`.

Main list: every row shows the code, the symbol and the name in the UI language. With `learnMode` on, a third line shows `English name · local name`.

Info sheet (opens on tap of the left part of a row):

```
CZK  Kč
─────────────────────────────
Names
  Русский        чешская крона
  English        Czech koruna
  Čeština        česká koruna
Used in
  Czechia
How prices are written
  1 234 567,89 Kč
  (also shown: other countries for EUR/USD, one line each with the country name)
Rate
  1 CZK = 0.0413 EUR        (relative to the pinned currency, or USD if none)
Mid-market reference rate. Banks and exchange offices differ.
```

- "How prices are written": one line per locale in `locales`, each formatted with sample amount `1234567.89` (zero-decimal currencies show `1234568`). This sample ignores `dropMinorFrom`, so the decimal separator is visible. When there is more than one line, label each with the country name; if two lines share a country (KZT: kk-KZ and ru-KZ), label them with the language name instead. Skip lines whose formatted output is identical to an earlier line.
- Languages in the "Names" block: Russian, English, then each distinct local language from `locales` (skip duplicates of ru/en).
- Search in the manage sheet matches code, symbol, names in ru, en and all local languages, and country names (ru and en). Normalize: lowercase and strip diacritics (`NFD` then remove combining marks), so `ceska` finds `česká koruna`.

Acceptance: info sheet content correct for CZK, EUR (multiple countries), JPY (no decimals), KZT (Names: Russian, English, Kazakh or hidden if no data; prices: Kazakh and Russian notation labelled by language); search for "казахстан", "tenge", "koruna", "ceska" works.

## 8. UI specification

### 8.1 Screens

One main screen and three bottom sheets (plus two small action sheets: share-text and apply-shared-list). There is no navigation bar and no tabs.

Main screen:

```
┌──────────────────────────────────┐
│ Cross Rate       ↻  ⧉  ⤴  ?  ⋯ │  header: title, refresh, copy, share, help, settings
│ Rates as of 12 Nov, 09:00        │  rates date, warning color when stale
├──────────────────────────────────┤
│ CZK  Kč  Czech koruna          📌 │  left part: opens info sheet
│                  1 200+450       │  active row: expression, big
│                  = 1 650,00 Kč   │  small second line when expression has an operator
├──────────────────────────────────┤
│ EUR  €   Euro                    │
│                       67,80 €    │  right part: tap to make active
├──────────────────────────────────┤
│ KZT  ₸   Kazakhstani tenge       │
│                      33 100 ₸    │
├──────────────────────────────────┤
│ USD  $   US dollar               │
│                       $72.10     │  each row in its own country notation
├──────────────────────────────────┤
│ + Add or reorder currencies      │  opens manage sheet
├──────────────────────────────────┤
│  C    (    )    ÷                │
│  7    8    9    ×                │  keypad (collapsible)
│  4    5    6    −                │
│  1    2    3    +                │
│  ⌫    0    ,    ↵                │
└──────────────────────────────────┘
```

- The list scrolls; header and keypad are fixed. The keypad works like focus on a field: it is hidden at launch and appears when the user taps a row's amount (that row becomes active). Tapping the active row's amount again, tapping empty space in the list, or the chevron button above the keypad hides it. The active row stays active (it is the base of the conversion) while the keypad is hidden; a hardware keyboard keeps typing into it. The state lives in `ui.keypadVisible` for the session only (not persisted). The active amount button has `aria-expanded` reflecting the keypad.
- Row layout: the left part (code, symbol, name) and the right part (amount) are two separate buttons. Left opens the info sheet, right makes the row active.
- The active row has an accent-colored left bar (3 px) and slightly different background; no shadows.
- Landscape (`max-height: 500px`): two columns, list on the left, keypad on the right.
- Centered column with `max-width: 520px` on wide screens (iPad, desktop).
- Empty state (no rates): the list area shows the message and a Retry button; the keypad is hidden.

Manage sheet ("Currencies"):

1. Search field at the top.
2. "Your list": rows with drag handle, pin, remove.
3. "Add currency": every other currency in the cached rates table (about 160), alphabetical by code; filtered by search. Tap adds to the end of the list using the rates already cached; adding never makes a network request. Currencies missing from the current rates table are not shown.

Info sheet: section F7.

Help sheet ("How to use", opened by the `?` button in the header): a short bulleted list, ru and en, covering typing and switching rows, the calculator and the Enter key, long-press copy and the copy and share buttons, the info sheet, managing the list, how rates update and work offline, and what is in Settings. It ends with the reference-rate disclaimer.

Settings sheet:

- Language: Auto / Русский / English
- Show cents/minor units always (`alwaysShowMinor`)
- Show all names in the list (`learnMode`)
- Share format: codes / local notation
- Include rate date in shared text
- Share my list (link)
- Open a shared list (paste field)
- About: app version, rates source with link, "Rates are reference rates and can differ from your bank", "No data leaves your device except requests for rates while you use the app (at most once an hour)."

Install hint (iOS Safari only, not standalone): a one-line dismissible banner "Install: Share → Add to Home Screen. Installed apps keep your list and rates longer." Detect with `navigator.standalone === true || matchMedia('(display-mode: standalone)').matches` for installed state. Detect iOS from the user agent, plus `navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1` for iPadOS, which reports itself as a Mac. Show once, remember dismissal.

First-run hint: one line under the header, dismissible: "Tap an amount to type in that currency. Tap a name to learn more." Shown once.

### 8.2 Keypad

- Grid of 4 columns by 5 rows, no spanning keys (20 keys exactly):

  ```
  C  (  )  ÷
  7  8  9  ×
  4  5  6  −
  1  2  3  +
  ⌫  0  ,  ↵
  ```

- Keys: digits, decimal separator (shown as `,` or `.` per the active currency's primary locale), `( )`, `+ − × ÷`, `=`, `⌫`, `C`.
- Operators typed on the keypad are stored canonically as `+ - * /`; the display uses `+ − × ÷`.
- Behavior (implemented in pure `edit.js`, unit-tested):
  - Digit: if `fresh`, starts a new expression. Otherwise appended to the current number. Typing `0` when the current number is `0` is ignored; a digit after a lone `0` replaces it.
  - Decimal key: if `fresh`, starts a new expression `0.`. Ignored if the current number already has one; at the start of a number it inserts `0.`.
  - Operator: if `fresh`, continue from the current value. If the last character is an operator, replace it, except that `−` after `×` or `÷` is appended as a unary minus (`2*-3`). `−` on an expression that is exactly `0` replaces it with `-` (to type a negative number).
  - `⌫`: removes the last character and clears `fresh`; if the expression becomes empty it shows `0`. Long press or `C`: clear to `0`.
  - `↵` (Enter): collapse to the computed value (F2) and close the keypad; no-op when invalid (keypad stays open). Hardware `Enter` and `=` do the same.
  - `(`: if `fresh`, starts a new expression `(`. After a digit or `)`, inserts `*(` (implicit multiplication, `2(3)` is `2*(3)`). Ignored if it would exceed the length limit.
  - `)`: ignored when there is no unclosed `(`, or when the last character is `(` or an operator.
- Key size at least 48 px high, at least 44 px wide hit area. `touch-action: manipulation`, `user-select: none`, `-webkit-touch-callout: none` (otherwise a long press on `⌫` opens the iOS callout). No haptics (not available in iOS Safari).
- Hardware keyboard (desktop): digits, `. ,`, `+ - * /`, `( )`, `Enter` (equals), `Backspace`, `Escape` (clear). Paste (`Ctrl/Cmd+V`) goes through the normalizer (F2) into the active row.
- The global key and paste handlers do nothing when focus is in an `<input>`/`<textarea>` or any `<dialog>` is open, and `Enter` is ignored when focus is on a button (the button's own action runs instead).
- The OS on-screen keyboard is never summoned. The displayed amount is not an `<input>`; it is a plain element updated from state (so iOS does not zoom or show its keyboard).

### 8.3 Interactions and states

- Typing updates all rows on every key press, synchronously (the math is trivial).
- Switching the active row: see F6.
- Errors: small mark in the active row, other rows dimmed at 50 % opacity and keep the last valid numbers.
- Long press (500 ms) on a row's amount copies that amount to the clipboard exactly as shown (active row: its computed value, not the expression; bidi control marks removed), then shows the toast "Copied: {value}". The row highlights once the hold is long enough; the copy runs on finger lift because iOS only allows clipboard writes inside a user gesture. Moving more than 10 px cancels (so the list scrolls), and the tap that ends a long press does not activate the row. On desktop, Ctrl/Cmd+C with nothing selected copies the active row's amount.
- Toasts (bottom, above the keypad, 2.5 s, `aria-live="polite"`): copied, could not update rates, rates are up to date, update available (with action, no auto-dismiss).
- Sheets are `<dialog>` elements opened with `showModal()`: free focus trap, `Esc` closes on desktop, backdrop tap closes. They slide up from the bottom, 200 ms, respecting `prefers-reduced-motion`.
- Use `100dvh`, not `100vh`, and `env(safe-area-inset-*)` paddings (with `viewport-fit=cover`).

### 8.4 Visual design

Principles: calm, typographic, dense enough to show 4 to 5 rows above the keypad on a 6.1" phone. It must look plain and intentional, not like a template.

- **No** purple or blue gradients, glassmorphism or blur, big drop shadows, pill-shaped chips everywhere, emoji in UI text, decorative illustrations, bouncing animations, country flags.
- Separators are 1 px hairlines. Rows have no card background. Corner radius only on keypad keys and sheets (8 px and 16 px).
- Typography: system font stack `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, system-ui, sans-serif`. No web fonts. Amounts use `font-variant-numeric: tabular-nums` so digits line up. Sizes in `rem`: code 1.0625rem semibold, name 0.8125rem secondary, amount 1.75rem medium, active amount 2rem, small result line 0.9375rem secondary. Respect Dynamic Type: set `font: -apple-system-body` on `html` (then the system font stack as `font-family`) so iOS text-size settings scale the `rem` base; `-webkit-text-size-adjust: 100%` only stops Safari's automatic landscape inflation. The layout must survive 150 % text without clipping.
- Spacing on a 4 px grid, row minimum height 72 px.

Starting palette (tune by eye, then check contrast with a checker: text at least 4.5:1, UI controls at least 3:1; the ratios below were estimated by hand and are not verified):

| Token | Light | Dark |
|---|---|---|
| `--bg` | `#F6F4EF` | `#121311` |
| `--surface` (sheets, keys) | `#FFFFFF` | `#1A1B19` |
| `--text` | `#1B1B18` | `#ECEAE3` |
| `--text-2` (secondary) | `#6B685F` | `#9A978D` |
| `--line` | `#E3DFD6` | `#2A2B28` |
| `--accent` | `#1F6B4F` | `#5FBF98` |
| `--on-accent` | `#FFFFFF` | `#0B0C0A` |
| `--warn` | `#9A5B00` | `#E0A94A` |
| `--error` | `#B3261E` | `#F2867F` |

- Dark mode follows `prefers-color-scheme`; there is no manual theme toggle in v1. Define tokens on `:root`, override in `@media (prefers-color-scheme: dark)`.
- Accent color is used only for: the active row bar, the `=` key, links and primary buttons in sheets.
- Motion: only the sheet slide and a 120 ms background transition on key press. Disable both under `prefers-reduced-motion`.

### 8.5 Copy and i18n

- `i18n.js` holds a dictionary `{ ru: {...}, en: {...} }` with all UI strings; no string literals in other modules (except currency data).
- UI language: `settings.uiLang`, with `auto` using `navigator.languages` (first `ru*` gives `ru`, anything else `en`). Set `<html lang>` accordingly.
- Dates and numbers in the UI use `Intl` with the UI language locale: `ru-RU` for ru, `en-GB` for en (gives "12 Nov 2026, 09:00", 24-hour time).
- Tone: short, neutral, no exclamation marks, no emoji. Required wording: "Rates as of {date}", "Mid-market reference rate. Banks and exchange offices differ.", "Not updated" for stale.
- Keypad `aria-label`s are localized ("Backspace", "Clear", "Divide", "Multiply", "Minus", "Plus", "Enter", "Decimal separator", "Open parenthesis", "Close parenthesis").

### 8.6 Accessibility

- All actions reachable with the keyboard and a screen reader (VoiceOver): rows are list items containing two buttons, with labels like "Czech koruna, amount 1 200" and "Czech koruna, details".
- The active row has `aria-current="true"`.
- Result changes are not announced on every key press (too chatty). The active row's result gets `aria-live="off"`; the share sheet preview is a normal readable text.
- Touch targets at least 44 px. Focus ring visible (2 px accent outline, offset 2 px).
- Color is never the only signal: stale rates add text, errors add a mark, pinned adds an icon.

## 9. Currency data (`data/currencies.json`)

Schema (array of objects):

```json
[
  {
    "code": "CZK",
    "decimals": 2,
    "dropMinorFrom": null,
    "locales": [{ "region": "CZ", "locale": "cs-CZ", "lang": "cs" }]
  },
  {
    "code": "EUR",
    "decimals": 2,
    "dropMinorFrom": null,
    "locales": [
      { "region": "DE", "locale": "de-DE", "lang": "de" },
      { "region": "FR", "locale": "fr-FR", "lang": "fr" },
      { "region": "ES", "locale": "es-ES", "lang": "es" },
      { "region": "IT", "locale": "it-IT", "lang": "it" },
      { "region": "IE", "locale": "en-IE", "lang": "en" },
      { "region": "FI", "locale": "fi-FI", "lang": "fi" }
    ]
  },
  {
    "code": "KZT",
    "decimals": 2,
    "dropMinorFrom": 1000,
    "locales": [
      { "region": "KZ", "locale": "kk-KZ", "lang": "kk" },
      { "region": "KZ", "locale": "ru-KZ", "lang": "ru" }
    ]
  },
  {
    "code": "JPY",
    "decimals": 0,
    "dropMinorFrom": null,
    "locales": [{ "region": "JP", "locale": "ja-JP", "lang": "ja" }]
  }
]
```

- `locales[0]` is the primary notation for the main list. At runtime pick the first entry whose locale passes `Intl.NumberFormat.supportedLocalesOf([locale]).length > 0` and really has data; otherwise fall back to the next entry, then to `en`. "Really has data": for a non-English locale, its currency output must differ from the `en` output. Chrome lists `kk-KZ` as supported but formats it as `KZT 1,234.50`, so KZT falls back to `ru-KZ`. Names are checked the same way: a language whose `Intl.DisplayNames` answer for a probe value equals the default-language answer is treated as having no data.
- Main-list amounts use Latin digits (`numberingSystem: 'latn'`) even for Arabic-script locales; the info sheet shows the native notation.
- Optional `nameOverrides: { "<lang>": "<name>" }` for languages where the device has no name data.
- Initial set with hand-checked data (about 55 codes): USD EUR GBP CHF CZK PLN HUF RON BGN SEK NOK DKK ISK UAH RUB BYN KZT KGS UZS GEL AMD AZN TRY ILS AED SAR QAR EGP MAD ZAR NGN KES INR PKR CNY JPY KRW HKD TWD SGD THB VND IDR MYR PHP AUD NZD CAD MXN BRL ARS CLP COP.
- The data file also holds an entry for every other currency the API returned on 2026-11-28 (166 in total). These entries were generated once:
  - Country and language come from `guessLocales` (below).
  - Native names come from CLDR as shipped with Node, so names show on devices without that language.
  - CLDR lacked six names, added by hand: FOK `føroysk króna`, HTG `goud ayisyen`, PGK `kina`, RWF `Ifaranga ry’u Rwanda`, VUV `vatu`, WST `tālā Sāmoa`.
  - Six more have no reliable source and stay without a built-in name (the line is hidden on devices without data): MVR (dv), PYG (gn), LSL (st), TVD (tvl), ZWG and ZWL (sn). `tests/currencies.test.js` lists them as known exceptions.
  - Language labels for all these languages are built in (`LANG_SELF`).
- Every other code in the API response is also available. It has no entry in the data file, so it uses defaults: `decimals` from ISO via `Intl` and no `dropMinorFrom`. Its country and local language are guessed (`guessLocales` in `currencies.js`):
  - The country is the first two letters of the code (MDL → MD).
  - The language comes from CLDR likely subtags (`new Intl.Locale('und-MD').maximize().language` → `ro`), giving locale `ro-MD`.
  - A short override table covers codes without a country prefix or where the likely language is wrong for money (XOF → `fr-SN`, XAF → `fr-CM`, XCD → `en-AG`, XPF → `fr-PF`, XCG and ANG → `nl-CW`, CNH → `zh-CN`). Other `X…` codes (XDR) get no guess.
  - With a guess, the currency behaves like a listed one: local name (from the device only, since there is no `nameOverrides`), "Used in", local notation, and search by country.
  - Without a guess, notation comes from `en` and names are in ru and en only. Codes that `Intl` does not know at all are shown by code only.
- Codes absent from the API response are hidden at runtime, including ones in the data file.
- `decimals` is optional (default from ISO via `Intl`, see F6); set it only where practice differs.
- `dropMinorFrom: 1000` for KZT, RUB, UZS, HUF, AMD (owner can adjust).
- Defaults when no stored list exists: `CZK, EUR, USD`, pinned `CZK`.

## 10. Edge cases

| Case | Expected behavior |
|---|---|
| Rates present but a listed code is missing from the table | Row shows `—` and a small "no rate" note; it cannot become active; the manage sheet offers removal; left out of shared text |
| Pinned currency has no rate | Still first in the list; at launch the first row with a rate becomes active |
| API returns the same `providerUpdatedAt` as the cache | Update `fetchedAt` only; no visible change (normal, the provider updates about daily) |
| Device clock is wrong | Freshness uses provider timestamps and `fetchedAt`; stale warning may be wrong, no crash |
| Two tabs open | Last write to `localStorage` wins; listen to the `storage` event and refresh state from it |
| `localStorage` blocked | App works in memory; note in settings "Settings will not be saved on this device" |
| User pastes junk | Normalizer strips it; if nothing left, ignore the paste |
| Expression result negative | Shown with minus; conversion works |
| Very large or very small numbers | See limits in F2 and the fraction rules in F6 |
| Link with unknown or duplicate codes | Unknown dropped, duplicates removed, order kept |
| Installed app opened after a long break | Cached rates shown first, stale marker if older than 72 h, background refresh |
| Service worker update while offline | New worker installs on next online visit; offline keeps the old version |

## 11. Security and privacy

- **What leaves the device:** a GET to the rates API at most once an hour, only while the app is in use (the provider sees IP and user agent), and normal HTTPS requests to GitHub Pages for the app files (GitHub may log them). Nothing else. State this honestly in Settings → About.
- No analytics, no cookies, no third-party scripts, fonts or images.
- Content Security Policy as a meta tag in `index.html`:

```
default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:;
font-src 'self'; connect-src 'self' https://open.er-api.com; manifest-src 'self';
worker-src 'self'; base-uri 'none'; form-action 'none'
```

  (Add a fallback API host to `connect-src` only if one is implemented.) A meta CSP cannot set `frame-ancestors`; GitHub Pages cannot send custom headers, so clickjacking protection is not available. The app has no sensitive actions, so this is acceptable.
- All untrusted strings (URL parameters, pasted text, `localStorage` content) are validated against whitelists. Rendering uses `textContent` and `createElement`; never `innerHTML` with dynamic data.
- Parse JSON from storage defensively (section 6.4); a corrupt value must not break startup.
- Supply chain: no npm runtime dependencies. If a file is vendored, record origin, version and license.
- Repository hygiene (owner side, go in the owner guide): GitHub account with 2FA, no real name or personal email in commits (use GitHub's private noreply address), nothing secret in the repo. Anyone who can push to `main` can change the code that friends run, so protecting the account matters.

## 12. Testing

Unit tests (`node --test`, ES modules, no browser):

`expr.test.js`:

Inputs are normalized with `decimals = 2` (as for CZK/EUR/USD) unless the row says otherwise.

| Input | Expected |
|---|---|
| `120+45*2` | 210 |
| `(1+2)*3` | 9 |
| `10/4` | 2.5 |
| `-5+3` | -2 |
| `2*-3` | -6 |
| `1 200,50+0,5` | 1201 |
| `1.234.567` | 1234567 |
| `1,5` | 1.5 |
| `1,234` and `1.234` (pasted) | 1234 |
| `1,50` and `12,` | 1.5 and 12 |
| `12.3456` | 123456 |
| `0,125` and `0.0062` | 0.125 and 0.0062 |
| `1.250` with `decimals = 3` (KWD) | 1.25 |
| `1,5` and `1.234` with `decimals = 0` (JPY) | 15 and 1234 |
| `MXN 100` (pasted) | 100 |
| `3x4` and `3 х 4` | 12 |
| `1.234,56` and `1,234.56` | 1234.56 |
| `2 3` | 23 |
| `12+` and `12+(` | 12 |
| `((2+3)` | 5 |
| empty string | 0 |
| `1/0` | error `DIV_ZERO` |
| `2**3` | error |
| `abc` | empty, treated as no input |
| `0.1+0.2` | 0.3 |
| 49 characters | rejected or truncated |

`money.test.js`: conversion through USD (A to B equals A to USD to B); `JPY` shows 0 decimals; `KZT 1234567.8` shows no decimals unless `alwaysShowMinor`; `0.0062` EUR keeps four decimals; `0.5 KWD` does not throw and shows three decimals; `1234.5 CZK` in `cs-CZ` is `1 234,50 Kč` (compare with `Intl` output, do not hardcode the space character); negative values; zero; a value above 1e15 is reported as overflow.

`typed.test.js` (locale passed in): grouping while typing (`1200` shows `1 200` in `cs-CZ` and `1,200` in `en-US`), trailing decimal separator kept (`12,` in `cs-CZ`, `12.` in `en-US`), `1.50` keeps trailing zero, operators rendered as `+ − × ÷`, parentheses kept.

`edit.test.js`: `fresh` + digit replaces; `fresh` + operator continues; `fresh` + decimal gives `0.`; `0` then `0` stays `0`; `0` then `5` gives `5`; second decimal in a number ignored; `+` then `×` gives `×`; `×` then `−` gives `×−`; `fresh` + `(` gives `(`; `2` then `(` gives `2*(`; `)` with no open `(` ignored; `(` then `)` ignored; `⌫` to empty shows `0`; `=` on invalid is a no-op; length limit 48 and 15 digits per number.

`rates.test.js` (with fake `fetch`, `now`, `storage`): no cache fetches; cache younger than 1 hour does not fetch; cache older than 1 hour fetches; interaction checks are throttled to once a minute; no fetch happens without a trigger (no timers); failure keeps the cache and backs off; malformed response keeps the cache; one invalid entry is dropped and the rest saved; manual refresh rate limit; manual refresh bypasses the limit when stale or after an error; stale is computed from `providerUpdatedAt`.

`list-url.test.js`: round trip; unknown codes dropped; duplicates removed; cap 20; pinned must be in the list and is moved first; `%2C` accepted as a comma; garbage input returns `null`; "add missing" merge respects the 20 cap and keeps the user's pin.

`release.test.js`: `VERSION` in `sw.js` equals `APP_VERSION`; every `PRECACHE` file exists; every file referenced in `index.html`, in the module import graph, loaded with `fetch`, or listed in the manifest is in `PRECACHE`.

Manual test checklist (run before telling friends):

1. iPhone Safari: load, convert, Add to Home Screen, launch from the icon (standalone, no address bar).
2. Airplane mode: cold start from the icon, rates date visible, conversion works.
3. Wait over an hour (or fake the clock), then open the app: one refresh request happens. Leave it closed: no requests.
4. Shared list link: open in Safari (sheet appears), then paste the same link into "Open a shared list" in the installed app.
5. Dark mode, text size at maximum, landscape.
6. Android Chrome: install prompt or menu "Install app", offline start.
7. Desktop Chrome and Safari: keyboard input, paste, clipboard copy.
8. Names for KZT, GEL, BYN, AMD, UZS, KGS, AZN on the iPhone (data present or fallback works).
9. VoiceOver pass over the main screen and the manage sheet.
10. Update flow: publish a new version, confirm the "Update available" toast and the version in Settings.

## 13. Milestones

| # | Milestone | Done when |
|---|---|---|
| M0 | Repo, hello-world page, `.nojekyll`, Pages enabled | Page opens at the Pages URL over HTTPS and installs to the iPhone home screen |
| M1 | Pure modules + tests: `expr`, `money`, `typed`, `edit`, `list-url`, `rates` | `node --test` green |
| M2 | Main screen: rows, keypad, rates service, formatting, states (F1, F2, F6) | Works online and from cache, correct digits for JPY and KZT |
| M3 | List management: manage sheet, add, remove, pin, reorder, persistence (F5) | Survives reload; drag works on iPhone |
| M4 | Sharing: text and link, paste-link import (F3, F4) | Flows in section F4 verified on iPhone |
| M5 | Learning layer: info sheet, names, search (F7) | Names correct for the test set |
| M6 | PWA: manifest, icons, service worker, update toast, install hint | Offline cold start works; update flow works |
| M7 | Polish and QA: accessibility, dark mode, landscape, copy, manual checklist | All items in the manual checklist pass |
| M8 | Owner guide and invitation to friends | `docs/OWNER-GUIDE.ru.md` written and tested by someone who has never used GitHub |

## 14. Open questions and things to verify

Questions for the owner (do not guess; ask):

1. Final app name (candidates: Kurs, Agio, Meridian). It affects `manifest.webmanifest`, the `<title>`, the repo name and the icon.
2. Default currency list and which one is pinned.
3. Primary locale for EUR and USD rows in the main list (proposal: `de-DE` and `en-US`).
4. Confirmation of the custom keypad after seeing it on a real iPhone.
5. Do friends use Android? (affects testing priority and the install hint).

To verify before relying on them (these were not checked when this spec was written):

1. **Rates API**: response field names, CORS headers, how often the free tier really updates, attribution wording required by the terms, and behavior for the less common currencies (RUB, KZT, GEL, BYN). If it fails any of these, pick a replacement before M2.
2. **`Intl.DisplayNames` coverage** on iOS for the less common locales (`kk`, `ka`, `hy`, `uz`, `ky`, `az`, `be`). Fallback rules are in F7.
3. **iOS storage separation** between Safari and an installed home-screen app, and whether Safari's 7-day script-writable storage cap applies to non-installed use. The design assumes both are true (hence the install hint and the paste-link import). Confirm on a real device.
4. `Intl.NumberFormat.supportedLocalesOf` results for `kk-KZT`-style locales on iOS (fallback chain in section 9).
5. Contrast ratios of the palette with an actual checker.
6. `navigator.share` and clipboard behavior inside the installed iOS app.

## 15. Possible later versions (out of v1)

- Per-currency "bank markup" percent (for example +2 %) applied to converted values, to approximate what a card or exchange office gives.
- History chart (needs a source with history for the needed currencies; ECB-based sources do not cover every currency used here).
- Saved lists (profiles such as "Home" and "Trip").
- Percent operator in the calculator.
- A second rates source with automatic fallback.
- Quiz mode for the learning layer.

## 16. Definition of done for v1

- All features F1 to F7 implemented and meeting their acceptance criteria.
- `node --test` passes.
- The manual checklist in section 12 passes on a real iPhone and on Android Chrome.
- The site is live on GitHub Pages and installable.
- README (developer) and `docs/OWNER-GUIDE.ru.md` (owner) are written.
- No external runtime requests other than the rates API; CSP active; no console errors.
