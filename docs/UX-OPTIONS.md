# Display UX options and trade-offs

All five modes are implemented and selectable in **Settings → 1. How prices appear** (and in the popup). The default is **Inline suffix**.

| Mode | Pros | Cons | Best for |
|---|---|---|---|
| **Inline suffix** | Always visible; no clicks; highest coverage; touch-friendly | Busiest page; can clutter dense tables; tiny text may clash with page styles | Everyday browsing, quick price comparison |
| **Hover tooltip** | Clean pages; full labelled breakdown; keyboard-focusable | Hidden at a glance; awkward on touch; can be clipped near edges | Reading-focused sites, desktop power users |
| **Click-to-reveal chip** | Small visual footprint; touch-friendly; user-controlled disclosure | One click per price; still modifies layout | Mixed-density pages, mobile |
| **Floating panel** | One tidy list per page; easy comparison; dismissible | Detached from source prices; can cover content; long lists on big pages | Shopping/catalogue pages |
| **Selection / right-click only** | Zero automatic page mutation; precise; lowest perf/privacy footprint | Manual effort; no ambient awareness | Sensitive sites (banking/medical), minimalists |

## Supporting choices

- **Conversion toggles** — show gold oz, grams, work time, paychecks, % of yearly salary independently.
  - More toggles = more information but wider badges. Start with gold + time.
- **Time format**
  - `smart`: compact and human-readable, but mixed units.
  - `hms`: predictable `3h 15m`, but long for multi-day spans.
  - `decimal`: best for maths/spreadsheets, less intuitive.
  - `workdays`: great budgeting context, assumes `hoursPerDay`.
- **Price threshold** — hides tiny amounts (e.g. `$0.99`); reduces noise but may hide relevant micro-prices.
- **Bare-label detection** — catches `Price: 42` but risks false positives.
- **Denylist** — suppresses annotation on sensitive hosts; safety over coverage.

Keyboard: `Esc` closes a chip expansion or the floating panel.
