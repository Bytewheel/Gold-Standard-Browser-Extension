# Gold price / FX source options

## Implemented, keyless (fallback order)

| # | Source | Endpoint | Pros | Cons |
|---|---|---|---|---|
| 1 | gold-api.com | `https://api.gold-api.com/price/XAU` | Purpose-built spot gold feed; simple JSON with timestamp; fast | USD only; free endpoint policy may change; downtime |
| 2 | currency-api via jsDelivr | `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json` | Broad FX table; `usd.xau` gives implied gold price (1/rate); doubles as FX fallback | Indirect cross-rate, may lag spot; `@latest` is mutable |
| 3 | Manual USD entry | Settings field | Fully offline; deterministic; no rate limits | Stale until edited |

Each is independently toggleable. If every live source fails, the last cached price is retained and marked stale.

## Other options you could add

| Option | Endpoint shape | Requires key | Pros | Cons |
|---|---|---|---|---|
| metals.dev | `https://api.metals.dev/v1/latest?api_key=…&base=USD&metals=XAU` | Yes (free tier) | Reliable; returns multiple currencies/metals directly; explicit timestamps | Needs user signup and key storage |
| goldprice.org | `https://data-asg.goldprice.org/dbXRates/USD` | No (currently) | Direct multi-currency spot quotes | Currently returns HTTP 403 for anonymous requests; unofficial |
| Commercial data providers | various | Yes | SLA, historical data, high accuracy | Cost, API key management, possible ToS restrictions on browser clients |
| Your own proxy | your domain | No | No third-party rate limits; can aggregate/cache; full control | Hosting and maintenance |
| Packaged static snapshot | bundled JSON | No | Instant, offline, zero network | Becomes stale immediately; only viable as last resort |

## FX providers implemented

| Source | Endpoint | Pros | Cons |
|---|---|---|---|
| frankfurter.dev | `https://api.frankfurter.dev/v1/latest?base=USD` | ECB-based, trustworthy | ~30 major currencies; daily update |
| open.er-api.com | `https://open.er-api.com/v6/latest/USD` | Very broad currency coverage, keyless | Free-tier terms; daily-ish update |
| currency-api (jsDelivr) | same JSON as above | Broad coverage, includes metals | Community-maintained; mutable `@latest` |

Rates from successful providers are merged (first success per currency wins). Gold is quoted in USD per troy ounce, then multiplied by the USD→user-currency rate. Detected prices in other currencies are normalised through USD before salary conversion.
