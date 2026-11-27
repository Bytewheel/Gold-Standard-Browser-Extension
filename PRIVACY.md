# Privacy Policy — Gold Standard

Gold Standard helps you understand displayed prices by converting them into gold ounces and work-time equivalents.

## Data we handle

- **Page content:** Detected price strings are processed locally in your browser to calculate conversions. Page text, URLs, and browsing history are **not sent to us or to any third party**.
- **Settings:** Your currency, salary figures, display preferences, and site denylist are stored locally with the browser's `storage.local` API. They are not transmitted anywhere.
- **Network requests:** To display current rates, the extension makes read-only requests to the gold and FX endpoints you enable in settings (by default `api.gold-api.com`, `api.frankfurter.dev`, `open.er-api.com`, and `cdn.jsdelivr.net`). These services receive ordinary request metadata such as your IP address, subject to their own policies. No page content or personal settings are included in those requests.
- **Offline mode:** You can disable all live sources and enter a gold price manually; the extension then makes no network requests.

## Permissions

- `<all_urls>` host access is used only to inject the content script that reads displayed prices.
- `storage` stores your local settings and cached market data.
- `alarms` refreshes cached rates periodically.
- `contextMenus` provides the optional right-click conversion action.

## Contact

burningserenity@novo-ordo.com
