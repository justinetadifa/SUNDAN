# Continue SUNDAN in Codex

Open the extracted `sundan` folder as the project root. Read [README.md](../README.md) and get the pilot running before asking for changes. Keep `app/config.local.php` private.

## First prompt to paste

```text
Continue the existing SUNDAN PHP and MySQL project. Read README.md, docs/CODEX_HANDOFF.md, docs/TESTING.md and the current implementation first. Keep the local mobile layout, SUNDAN palette, vanilla JavaScript modules, MySQL 8 schema, PDO, MapLibre and the local 2D fallback. Leave app/config.local.php and user data alone.

Implement one improvement for a first-time visitor to San Juan. Add an expense breakdown to “My itinerary” grouped by stays, food, rides, surf and beach. Show each category subtotal for the group and each traveler's share. Include the number of private quotes and missing prices. Make each category expandable so I can see what an estimate includes. Preserve the original itinerary.

Reuse the centavo calculations in budget.js. A shared amount is the full cost of a unit, a private quote is the full group total, skipped stops are excluded and a disputed price remains unknown. Make sure the category group totals sum to the existing group total. Keep an incomplete budget clearly labeled. Do not introduce live prices, external services or a second database.

Add automated tests for a ₱5,000 room split between two guests, three guests in two rooms, a skipped stop, a private quote and a withheld price. Run the budget tests, PHP syntax checks and available browser checks at 320 and 393 px. Report the files changed, tests run, any limitations and how I can try the new feature.
```

## Where to make a change

| File | Responsibility |
| --- | --- |
| `public/index.php` | HTML, security headers and app shell |
| `public/assets/css/colors.css` and `app.css` | Palette, mobile layouts, wide-screen adaptations and map elements |
| `public/assets/js/app.js` | Hash routing, requests, modal forms, login and event handlers |
| `public/assets/js/ui.js` | Header, navigation, welcome screen, home, cards, profile, sources |
| `public/assets/js/trips.js` | Search, itinerary, planner, publishing and reviewer interface |
| `public/assets/js/budget.js` | Pure peso math using integer centavos and whole-unit capacity |
| `public/assets/js/map.js` | Local map style, markers, playback, 2D mode and SVG fallback |
| `public/api.php` | JSON actions, PHP sessions, CSRF, authentication and role checks |
| `app/database.php` and `app/validation.php` | MySQL connection, expiry and input validation |
| `app/trips.php` and `app/evidence.php` | State, plan persistence, publishing, evidence and review decisions |
| `database/sundan.sql` | Fresh installation and demonstration rows |
| `tools/build_map.py` | Optional OSM XML to GeoJSON conversion for this coast |

## Data and API notes

- `GET public/api.php?action=state` supplies places, public trips, current user, that user's bookmarks and plans, and the current session token. It never returns image bytes. Retrieve state again after login, signup or logout.
- Other writes use `POST` to `public/api.php?action=...` with the session cookie and `X-CSRF-Token`. JSON actions are `signup`, `login`, `logout`, `publish`, `bookmark`, `plan`, `removePlan` and `review`. The `proof` action accepts multipart `stop_id` and `receipt` fields. The `image` GET action requires an eligible reviewer and a `stop_id`.
- Each public trip has an author, cover, visit date, original group and ordered stops. The pilot uses the closest mapped place category when filtering. Published stories are visible to everyone who can access this server.
- One private plan per user and trip stores a start date, party size, personal target, skipped stop IDs and group quotes. Values are pesos in MySQL. Calculations use centavos in JS. Private quotes stay fixed until edited. Plans reference the original stops, so a later review can change a budget.
- Preserve the difference between a historical bill and a current offer. A future partner quote should carry the provider, covered dates, group size, inclusions, amount and expiry. Do not mark demo data as confirmed.
- Add separate numbered migrations for future schema changes and update the fresh-install file for new users. Never rerun the seed file on a working instance. Retain attribution when changing the map or photos.

## After the budget breakdown

1. Add traveler corrections and appeals without erasing the prior review history. Invalidate any review when a price or sharing basis changes.
2. Add date-limited provider quotes and a visible last-checked date. Separate hotel, transport and photography offers from traveler reports.
3. Verify local routes in person. Keep the straight visit-order lines visibly different from any future turn-by-turn directions.
4. Test a small group of travelers in Urbiztondo. Record where they misread a price or get stuck. Decide whether another destination is ready based on that feedback.
