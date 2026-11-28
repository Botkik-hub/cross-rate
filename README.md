# Cross Rate

A multi-currency converter as an installable web app (PWA). Type an amount in any row and every other row converts. Works offline with cached rates. No backend, no build step, no dependencies.

The full specification is in [SPEC.md](SPEC.md).

## Run locally

Requires Node 20 or newer (only for the local server and the tests; the app itself is plain static files).

```sh
node tools/serve.js        # serves the folder on http://localhost:8080/
node --test                # runs all unit tests
```

Service workers work on `localhost`, so offline mode can be tested there. The worker serves files cache-first, so after editing a file either bump the version (see below) or, in Chrome DevTools, use Application → Service workers → "Update on reload".

## Layout

| Path | What it is |
|---|---|
| `index.html`, `css/app.css` | The single page and its styles |
| `js/main.js` | Bootstrap and wiring |
| `js/expr.js`, `money.js`, `typed.js`, `edit.js`, `list-url.js`, `share.js` | Pure logic, unit-tested |
| `js/rates.js`, `storage.js` | Rates cache and fetch, safe localStorage wrapper (tested with fakes) |
| `js/actions.js`, `store.js` | State transitions and the state container |
| `js/currencies.js`, `data/currencies.json` | Currency data, names and locales via `Intl`, search |
| `js/i18n.js` | All UI strings (ru, en) |
| `js/ui/` | Rendering: rows, keypad, sheets, drag-and-drop, toasts |
| `js/pwa.js`, `sw.js`, `manifest.webmanifest` | Service worker registration and update prompt, offline cache, install metadata |
| `icons/` | App icons; PNGs are generated from the same geometry as `icon.svg` by `node tools/make-icons.js` |
| `tools/` | Local server and icon generator (not part of the app) |
| `tests/` | `node --test` suites |

## Release checklist

1. Change `VERSION` in `sw.js` and `APP_VERSION` in `js/version.js` to the same new value.
2. If you added a file, add it to `PRECACHE` in `sw.js`.
3. Run `node --test` (the release test checks both of the above).
4. Commit, publish, open the site and confirm the version in Settings.

## Rates

Rates come from [open.er-api.com](https://www.exchangerate-api.com/docs/free) (free, no key, attribution required and shown in Settings). They are fetched only while the app is in use and the cached copy is older than one hour; the provider itself updates about once a day.

## Notes

- No runtime dependencies, no third-party requests except the rates API, strict CSP in `index.html`.
- Main-list amounts use Latin digits even for Arabic-script locales; the currency info sheet shows the native notation.
