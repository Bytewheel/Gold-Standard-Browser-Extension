# [Gold Standard](https://buymeacoffee.com/burningserenity)

A browser extension for **Chrome** and **Firefox** (Manifest V3, one codebase) that detects prices displayed on web pages and annotates them with:

- **Decimal gold ounces** (troy oz, with optional grams)
- **Work time** derived from your configured hourly rate
- **Paycheck equivalents** and/or **percentage of yearly salary**

All settings and cached market data are stored locally in your browser. Only the gold/FX endpoints you enable are contacted.

---

## Install / load (unpacked, no build step)

### Chrome
1. Open `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked** and select this folder (`gold-standard/`)

### Firefox
1. Open `about:debugging#/runtime/this-firefox`
2. Click **Load Temporary Add-on…**
3. Select `manifest.json` in this folder

Firefox 140+ is required (the manifest declares `data_collection_permissions`). Chrome 121+ is required for the dual background declaration.

For persistent Firefox development use `web-ext run` (from this folder):

```sh
web-ext run --firefox /usr/bin/firefox
```

Validate the manifest with:

```sh
web-ext lint
```

`web-ext lint` reports one expected warning: `BACKGROUND_SERVICE_WORKER_IGNORED`. That is intentional — Chrome uses `background.service_worker`, Firefox uses `background.scripts`, and both keys coexist in one manifest.

Run the unit tests:

```sh
node --test tests/core.test.js
```

---

## Quick start

1. Load the extension, then click its toolbar icon.
2. Set **Your currency** and confirm the gold price shown in the popup.
3. Open **Full settings → Salary model** and enter your hourly rate, paycheck, and/or yearly salary. Leave unknown fields blank; they are derived.
4. Pick a display mode (see below). The default is **Inline suffix** with gold + work time enabled.

Example page output:

> Wireless headphones **$240** `0.0658 oz · 8h`

---

## Display modes — options, pros and cons

| Mode | What the user sees | Pros | Cons |
|---|---|---|---|
| **Inline suffix** (default) | `$240 · 0.0658 oz · 8h` right after each price | Always visible; zero interaction; best for quick scanning; works on touch | Visually busiest; can clutter dense tables; small text may collide with page layout |
| **Hover tooltip** | Underlined price; full breakdown on hover/focus | Keeps pages clean; richest detail (`Gold`, `Work time`, `Paychecks`, `Yearly`); keyboard accessible | Not visible at a glance; unusable on touch without long-press; can be clipped near viewport edges |
| **Click-to-reveal chip** | Tiny `i` chip; click expands the conversion | Good compromise; touch-friendly; page stays tidy | One click per price; chip still alters layout; can be tedious on long lists |
| **Floating panel** | One panel listing every price found on the page with conversions | Excellent for comparison shopping; no per-price clutter; dismissible | Detached from original prices; panel can cover content; long pages produce long lists |
| **Selection / right-click only** | No automatic changes; select text or right-click → *Convert amount with Gold Standard* | Maximum precision; zero page mutation; best for sensitive sites; lowest performance cost | No ambient awareness; manual effort for each price |

Additional UX choices in settings:

- Toggle each conversion independently: gold oz, grams, work time, paychecks, % of yearly salary.
- Time format: **Smart** (h/m or days), **Hours + minutes**, **Decimal hours**, **Work days**.
- Ignore prices below a threshold; cap annotations per page.
- Optionally detect bare numbers after `price:`, `cost:`, `total:`.
- Per-host denylist (exact host + subdomains) for banking/medical/other sensitive pages.
- Dark-mode-aware styling; keyboard `Esc` dismisses panels/chips.

---

## Gold price sources — options for querying per your currency

Gold is quoted per **troy ounce in USD** by the keyless sources below, then multiplied by the cached USD→your-currency FX rate. Implemented sources (in fallback order, each toggleable):

| Source | Endpoint | Requires key | Pros | Cons |
|---|---|---|---|---|
| **gold-api.com** | `https://api.gold-api.com/price/XAU` | No | Dedicated spot gold feed; includes `updatedAt`; simple JSON; fast | Free endpoint terms can change; USD only; occasional downtime |
| **currency-api (jsDelivr)** | `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json` | No | Broad currency table; `usd.xau` gives an implied gold price (1 / rate); doubles as FX fallback | Indirect gold source (cross-rate, may lag spot); `@latest` can change shape |
| **Manual USD fallback** | You enter e.g. `3650` | No | Works fully offline; deterministic; useful when APIs are blocked | Stale until updated manually; no automatic refresh |

Other viable options if you want to extend the provider list:

| Option | Notes |
|---|---|
| **metals.dev** (`https://api.metals.dev/v1/latest`) | Reliable, supports many currencies directly, but requires a free API key — good for a "user-provided key" mode. |
| **goldprice.org** (`https://data-asg.goldprice.org/dbXRates/USD`) | Returns prices in many currencies directly, but currently returns HTTP 403 for anonymous requests; not enabled by default. |
| **Your own proxy** | Avoids third-party rate limits and CORS/permission issues; requires hosting. |
| **Local/extension-packaged snapshot** | Instant and offline, but stale — only acceptable as a last-resort fallback. |

FX providers implemented (merged; first successful value per currency wins):

| Source | Endpoint | Pros | Cons |
|---|---|---|---|
| **frankfurter.dev** | `https://api.frankfurter.dev/v1/latest?base=USD` | ECB-based, trustworthy, simple | ~30 major currencies only; daily updates |
| **open.er-api.com** | `https://open.er-api.com/v6/latest/USD` | Very broad coverage, keyless | Free tier terms; daily-ish updates |
| **currency-api (jsDelivr)** | same JSON as above | Broad coverage, includes metals/crypto cross-rates | Community-maintained; `@latest` mutability |

Failure behavior: if a live source fails, the last successful price is kept and marked **stale/fallback**; the toolbar icon shows `!` and the popup shows the error details on hover.

Refresh happens every 30 minutes by default (configurable, minimum 5) via `chrome.alarms`, plus a manual **Refresh price** button.

---

## Salary model

Enter any of:

- **Hourly rate** (used for work-time conversion)
- **Paycheck amount + frequency** (weekly → yearly)
- **Yearly salary**

Blank fields are derived:

- `hourly = yearly / hoursPerYear` (default 2080), falling back to `paycheck × paychecksPerYear / hoursPerYear`
- `paycheck = yearly / paychecksPerYear`, falling back to `hourly × hoursPerYear / paychecksPerYear`
- `yearly = hourly × hoursPerYear`, falling back to `paycheck × paychecksPerYear`

Explicitly entered values are never overwritten. Foreign-currency prices are first converted to your currency using cached FX rates, then divided by your hourly/paycheck/yearly figures.

---

## How it works

- `manifest.json` — MV3 manifest. Uses both `background.scripts` (Firefox) and `background.service_worker` (Chrome) in one file; browsers pick the one they support.
- `lib/core.js` — parsing, FX/salary math, formatting. Shared by background, content script, popup, options, and tests.
- `lib/api.js` — promise wrapper over the callback-based `chrome.*` API.
- `background.js` — market fetching with fallback chain, caching, alarms, context menu, message handling.
- `content.js` — `TreeWalker`-based text-node scanning, DOM annotation, mutation observer, panel/toast UI.
- `content.css`, `ui.css` — injected page styles and extension-page styles.
- `popup.html/js`, `options.html/js` — quick controls and full settings.
- `tests/core.test.js` — Node test suite for parsing/math/formatting.

Detection supports `$`, `US$`, `CA$`, `A$`, `R$`, `€`, `£`, `¥`, `₹`, ISO codes (`USD`, `EUR`, …), amounts before or after the symbol, US/EU decimal conventions, and thousands separators. It deliberately skips percentages, `3 × $5` style products, code blocks, form fields, contenteditable areas, and already-annotated prices.

---

## Privacy & limitations

- No page content is transmitted anywhere; the background only fetches market data.
- Detection is heuristic: unusual currency formats, prices inside canvas/images, or numbers without symbols are not detected (unless bare-label mode is on).
- Gold/FX prices are informational, not financial advice.
- If a page uses shadow DOM heavily, annotations inside closed shadow roots are out of scope.
