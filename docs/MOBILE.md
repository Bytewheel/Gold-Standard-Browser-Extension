# Gold Standard on mobile

There are three ways to use Gold Standard on a phone or tablet. All of them use the same
parsing, conversion and formatting code as the extension.

| Method | Mobile Chrome | Mobile Firefox | Page annotation | Notes |
|---|---|---|---|---|
| Standalone web app (PWA) | Yes | Yes | Converter only (paste/share) | Best for one-off conversions; installable, works offline |
| Bookmarklet | Yes | Yes | Yes | No extension needed; settings/market baked into the link |
| Userscript | With a userscript browser | Yes (Tampermonkey/Violentmonkey) | Yes | Settings stored per site |
| MV3 extension | No (Chrome mobile has no extension support) | Yes (Firefox for Android) | Yes | Use the options page; toolbar popup/context menu may be unavailable |

## 1. Web app (PWA)

`build.js` writes the complete static site to `dist/web/`. Serve that folder over HTTPS
(e.g. GitHub Pages, Netlify, or any static host), then open `app.html` on the device.

- Android Chrome: **⋮ → Add to Home screen**
- Firefox for Android: **⋮ → Install app** (or **Add to Home Screen**)
- The app registers `sw.js`, so the shell works offline after the first load.
- It is a Web Share Target: share text from another app to Gold Standard and it is
  converted automatically.
- Use **Settings** to set currency, salary and display mode, then **Refresh price**.
- Use **Generate bookmarklet** to create a link containing those settings plus the
  current market snapshot.

The app fetches gold/FX data directly from the configured keyless APIs. If a network
source is blocked, use the manual gold-price field; everything else still works.

## 2. Bookmarklet (annotates pages in mobile Chrome and Firefox)

1. Open the web app and configure it.
2. Tap **Generate bookmarklet**, then **Copy link**.
3. On the phone, bookmark the app page, edit that bookmark, and paste the copied
   `javascript:` link as its address. On desktop, drag the link to the bookmarks bar.
4. Open any shopping page and tap the bookmark. Prices receive inline badges.
5. A floating **GS** button in the page lets you pause/resume annotations or refresh
   the gold price. **Full settings** opens the web app when `webAppUrl` was embedded.

Notes:

- The link is long (~95 KB) because it contains the whole runtime and your config.
  Syncing bookmarks from a desktop browser is the easiest way to get it onto a phone.
- Market data is embedded in the link, so annotations work even on pages where
  cross-origin `fetch()` is blocked by CORS. Refresh uses `fetch()` and falls back to
  the embedded snapshot with a `stale` marker if the request is blocked.
- Settings from the link are applied on each run. Pausing via the GS button is stored
  in that site's `localStorage` until the bookmarklet runs again.
- Choose **Inline suffix**, **Click-to-reveal chip** or **Floating panel** for touch.
  **Tap to reveal tooltip** works with a tap instead of hover on touch screens.

A generic bookmarklet with default settings is also available at
`dist/mobile/bookmarklet.txt`.

## 3. Userscript

Install `dist/mobile/gold-standard.user.js` in Tampermonkey or Violentmonkey. It uses
`@grant none`, so it runs in the page context and stores settings in the current site's
`localStorage`. Change the `@match` line if you only want certain sites annotated.

## 4. Firefox for Android extension

`dist/gold-standard-<version>-firefox.xpi` declares `browser_specific_settings.gecko_android`
and works as a Firefox for Android add-on. Sideloading a temporary add-on requires a
developer build of Firefox for Android; release builds can only install signed add-ons
from addons.mozilla.org.

On Android, prefer the **Full settings** tab over the toolbar popup. Context-menu
conversion and toolbar badges are cosmetic/desktop-only; the background fetch, alarms,
local storage and content-script annotation are supported.
