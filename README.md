# Calorie Tracker (热量记录)

**English** | [简体中文](README.zh-CN.md)

An offline-first calorie and macro tracker built for the phone home screen, with AI food recognition, arithmetic cross-checks on everything the model reads, and weekly calibration of the energy-balance constants against real morning-weight data.

**Live:** https://jackyyangjq.github.io/caltrk/ (add it to the iOS home screen; all data stays in the browser). The UI is in Chinese.

| Today | AI recognition | Food library |
|---|---|---|
| ![Today](docs/screenshot-today.png) | ![AI recognition](docs/screenshot-ai.png) | ![Food library](docs/screenshot-library.png) |

## What it does

- **One-tap logging, from foods you choose.** Only you know what is in the fridge, so you decide what sits in quick record: add or remove a food in the food panel or in the quick-record edit mode, where search results also get an add button (no add or delete buttons outside edit mode, so nothing changes by a stray tap). Your foods come first, newest first, all shown; when there are fewer than 8, the rest is filled, drawn faint, by recency-weighted frequency (one use in the last 7 days counts about as much as three uses a month ago), never with a food you removed. Each food has two tap targets: the usual portion (a scoop, one piece, one pack) and "last weighed N g". Every log can be undone for a few seconds.
- **AI recognition with Claude, bring your own key.** There is one photo button: a meal, a package or a nutrition label all go through it, the model decides which it is, and one tap switches the kind without a new photo. If the photo shows a barcode you have saved before, that food opens directly with no AI call. You can also type what you ate in the search box, or say it. You paste your own Anthropic API key once; the page calls the Claude API straight from the phone. ChatAnywhere (an OpenAI-compatible proxy, default model `claude-sonnet-5-5`) is a second provider: choose it on the settings page, or keep Claude and, when a Claude request fails with an HTTP error such as an exhausted monthly credit, that request is retried on ChatAnywhere automatically. Claude Sonnet 5.5 returns one JSON object (per-100 g kcal, protein, fat, carb, pack size, suggested portions). Nothing is saved until you confirm the name and grams in a review sheet.
- **Portion options, voice and a generic library.** Meal estimates (photo, text or voice) come back with 2–4 portion sizes per item (small/medium/large bowl, half/full plate) that you tap instead of typing grams. The 🎤 button listens for up to 30 s through the browser's own speech recognition (Web Speech API, Chinese), shows the words as you speak, and sends the transcript as a text estimate (the Claude API does not take audio); the review sheet shows what it heard. Search also lists a generic library of 513 everyday foods (rice, chicken, vegetables, fruit, tofu, takeaway dishes…) with USDA SR Legacy values, English names, Chinese aliases for search and typical portions.
- **Cross-checks on every label the model reads.** An Atwater check (4/4/9 kcal per gram of protein/carb/fat against the printed kcal, flagged above 30% deviation) and a whole-pack check (per-100 g × pack grams against the printed pack kcal, flagged above 12%), which catches the common failure of reading a per-serving column as per-100 g. Optionally, Claude Opus 5.5 re-reads the same photos and the app diffs the two readings (only when the label was read through Claude and no official page settled it).
- **Checked against the shop's own site.** After a package photo or a scan of a new barcode, Claude's web search looks for the same product on the supermarket's or brand's site while the result is already on screen; you can log straight away and a wrong number is corrected afterwards, with a notice. Unread numbers are filled in; numbers that contradict themselves, that match the per-serving column, or that come from the crowd-entered barcode database are replaced; a plausible label that merely differs is kept, with the shop's numbers one tap away (the pack in hand may be an older recipe). Foods saved earlier are checked with one tap in their panel, and past entries can be recalculated. Every replacement can be undone. On ChatAnywhere its search model does the search.
- **Always an estimate, never just an error.** No matching product: the numbers of a similar product, marked as estimates. Photo not recognised, no connection or no credit: the median of your own past meals at that time of day, ready to log and edit. A typed description is split using your saved foods and the generic library when the AI is unavailable.
- **Daily budget and macros.** Remaining kcal with the three macros beside it (protein target, carb and fat caps), a training log, a morning-weight anchor, and the past 7 days as bars against the target line. Tap a bar, or a row in the 14-day list, to open that day and back-fill or edit it. The kg-per-week projection only shows on days marked complete.
- **Weight trend.** Morning weigh-ins as dots under an exponentially smoothed trend line (the Hacker's Diet method, α = 0.1, gaps filled by interpolation), with daily intake bars on a separate panel below sharing the date axis (days not marked complete drawn hollow), target and maintenance reference lines, 2-week / 1-month / all ranges, tap or arrow keys to read any day, and a table view. The trend's 7- and 14-day slope is shown in kg/week against the planned 0.4–0.5.
- **Nothing leaves the phone** except the photo or text you explicitly send to the Claude API (or to ChatAnywhere, when it is selected or used as the fallback), and, when you use 🎤, your voice: the browser's own speech recognition turns it into text (on iPhone on-device when supported, otherwise on Apple's servers; in Chrome on Google's), and only that text goes to Claude. Data lives in localStorage; export is a JSON file; storage corruption is detected and the raw data is rescued into the export.

## How the AI recognition works

```
photo / text / speech-to-text
  ──▶ Claude Messages API (claude-sonnet-5-5, official JS SDK, straight from the browser)
      structured output: the reply must match a JSON schema ──▶ range checks ──▶ parse
  ──▶ arithmetic cross-checks (Atwater, whole-pack)
  ──▶ review sheet (edit name / grams) ──▶ log entry
  ──▶ packages, in the background: Open Food Facts by barcode + Claude web search of the shop's site
      same / filled in / replaced / differs (you choose) / estimated from a similar product
  ──▶ optional, when no official page was found: Claude Opus 5.5 re-reads the label, readings diffed

ChatAnywhere selected, or Claude fails with an HTTP error (e.g. no credit) and a ChatAnywhere key is set:
  ──▶ ChatAnywhere chat-completions (default claude-sonnet-5-5), one attempt, no retry
      JSON asked for in the system prompt ──▶ the same lenient parser and range checks
  ──▶ web search with gpt-4o-mini-search-preview; no Opus review
```

The model never writes to the log directly. If the request fails or times out (60 s; a Claude request is retried once automatically), the app offers an estimate from your own records (or from the food library, for a typed description), so the meal is still recorded.

## How the constants are calibrated

The maintenance-expenditure and daily-target constants are not guessed once and forgotten. In a weekly review, a least-squares trend is fitted to morning weights, the energy balance is back-solved, and the result is compared with a robust fit and a segmented fit. The constants move only when the interval is tight enough to mean something.

- Review 1 (5 morning weights): correctly concluded "not enough data"; constants unchanged.
- Review 3 (16 morning weights over 18 days): first statistically significant trend; both constants updated.

The constants ship in the build rather than in localStorage, so a deploy updates them without touching the user's records.

## Design decisions

- **No framework; plain ES modules, bundled by Vite.** Versions up to 1.17 were a single HTML file with no build step (about 3,100 lines by the end). Version 2.0 split it into modules under `src/` with no change in behaviour: pure logic in `src/lib/` (unit-tested), data the weekly review edits in `src/build.js` and `src/data/`, one module per screen in `src/views/`. Since 2.3 the official Anthropic SDK is a runtime dependency, so the source is served through Vite (`npm run dev`) rather than straight from a static server; GitHub Actions tests, builds and deploys to Pages.
- **Offline-first, localStorage only.** No accounts, no server. The first three commits were storage probes to verify that data survives a Pages redeploy and the separate storage container of an iOS home-screen app.
- **Curated seed library, overlay corrections.** The seed foods (mostly UK supermarket items) carry label-read values that passed the arithmetic cross-check. A user-added food is promoted into the seed library only after two or more uses and a passing check. Corrections and merges of foods are applied as overlays at read time, so foods stored on the phone are never rewritten. Log entries that carry a food's wrong numbers are recalculated once, with the original values kept in the entry.
- **Claude API through the official SDK, no backend.** Up to 2.2 the app called an OpenAI-compatible proxy with a selectable model; 2.3 moved everything to the Claude API. The key is the user's own and lives only in their browser, so the SDK runs in the page with `dangerouslyAllowBrowser` and no server sits in between. It is split into its own file and loaded on the first AI request, so app start-up does not pay for it and a browser that cannot load it loses only the AI features. Replies are constrained with structured outputs (a JSON schema per task) instead of hoping the model returns clean JSON; the existing range checks and arithmetic cross-checks still run on top. Thinking effort is set per task (`medium` for photos, `low` for text and web search). Web search runs as Claude's server-side tool and is the one call without a schema, because search results carry citations, which structured outputs does not allow. 2.5 brought ChatAnywhere back as a second provider (chosen in settings, or as an automatic fallback when Claude returns an HTTP error); it has no structured-output guarantee, so its replies go through the same lenient JSON parsing the app used before 2.3.

## Data sources

- **Generic food library** (`data/generic-foods.json`): nutrition values from [USDA FoodData Central, SR Legacy](https://fdc.nal.usda.gov/) (public domain), taken from the [tempo-food-db](https://www.npmjs.com/package/tempo-food-db) compilation (TempoLife, CC-BY-4.0) because the USDA site is not reachable from the build environment. English names, Chinese aliases and portions were curated per food; numbers are joined from the dataset by exact name and never typed by hand. Carbohydrate is converted to the UK label convention (fibre subtracted).
- **Barcodes**: [Open Food Facts](https://world.openfoodfacts.org/) (ODbL), queried live; nothing is redistributed.

## Development

```
npm install
npm run dev        # local server with reload
npm run lint       # catches undefined names / missing imports
npm run build:foods  # regenerate data/generic-foods.json from scripts/generic-foods/*.json + USDA values
npm test           # unit tests (pure functions, data integrity, BUILD constants)
npm run test:e2e   # build, then walk every screen in headless Chromium with mocked AI and Open Food Facts
node tests/e2e/compare.mjs <old-dir> dist   # step-by-step diff of two builds (DOM, localStorage, export file)
```

The weekly review edits `src/build.js` (calibrated constants) and `src/data/foods.js` / `src/data/logfix.js` (library, overlays, log corrections); `npm test` checks that portions, macro caps and fixes stay consistent. Deploys happen when `main` is pushed (Settings → Pages → Source must be "GitHub Actions").

## Changelog

| Version | Date | Change |
|---|---|---|
| probes | 2026-08-08 | Three storage probes: does localStorage survive Pages redeploys and the iOS home-screen container? |
| 1.0 | 2026-08-08 | First release: today page, 20 seed foods, first-week mode, export/backup |
| 1.1 | 2026-08-08 | "How much of it" selector for estimated entries; first label photos into the library |
| 1.2 | 2026-08-31 | One-tap logging with undo; inline grams; morning-weight anchor; nudge bar; data-loss hardening; iOS pinyin input fix |
| 1.4–1.5 | 2026-09-01 | Macros; training log; AI recognition (key settings, photo, text) |
| 1.6 | 2026-09-01 | AI recording as its own section (meal photo / label photo / text), multi-photo, review sheet |
| 1.7 | 2026-09-01 | Arithmetic cross-checks on label reads; model dropdown; optional second-model review |
| 1.8 | 2026-09-02 | Today page reflow; 7-day card; history with progress bars; combos; multi-entry undo |
| 1.9 | 2026-09-06 | First weekly review: 4 personal foods promoted, 8 retired via overlays |
| 1.10 | 2026-09-12 | Recency-weighted ranking everywhere; retire list split into "same-as" and "fix" overlays |
| 1.11 | 2026-09-12 | Two tap targets per food: usual portion and "last N g" |
| 1.12 | 2026-09-15 | Browse and edit any past day, with guards against logging to the wrong date |
| 1.13 | 2026-09-20 | Third calibration: constants updated from 18 days of morning weights; label values verified against retailer data |
| 1.14 | 2026-09-27 | Past log entries can be corrected in place; foods estimated from a text description are saved to "My foods"; nine foods added to the library |
| 1.15 | 2026-09-28 | Barcode scanning (live camera or a photo) with nutrition from Open Food Facts; import from a backup file (needed after the GitHub username change moved the site to a new address) |
| 1.16–1.17 | 2026-10-06 | Newer default recognition model with automatic fallback; when a label photo is unreadable, fill the missing fields from Open Food Facts (by barcode) or a web-search model |
| 2.0 | 2026-10-06 | Split into modules with a Vite build; unit tests for the pure functions; a differential end-to-end test that replays 66 steps against the old and new builds and requires identical DOM, storage and export output; deploys through GitHub Actions |
| 2.1 | 2026-10-06 | Weight trend chart: smoothed trend line over morning weights, intake bars on a shared date axis, weekly rate vs plan, table view |
| 2.2 | 2026-10-06 | Portion options on AI meal estimates; voice logging; generic food library (513 foods, USDA SR Legacy) in search |
| 2.9 | 2026-12-23 | Package photos and new barcodes are checked against the supermarket's or brand's own site in the background; saved foods can be checked with one tap; every failure now comes with an estimate that can be logged; 170 saved packaged foods checked against official pages: wrong numbers and raw-weight portions corrected (many tables are per 100 g as cooked), past entries recalculated |
| 2.8 | 2026-12-23 | New Today layout: remaining kcal and macros in one card, quick record as two-column tiles with full names, food names on their own line in the log, the past 7 days as bars; long search results are cut to 12 with "show all"; the food library lists the last 30 days and new foods and folds the rest; delete moved into the food panel; help texts moved behind question marks; larger text. The AI review sheet shows when a food you saved will be used, and its total is exactly what gets saved; results saved later go to the day of the photo; a failed photo request can be retried; importing an old backup no longer brings back entries edited since |
| 2.7 | 2026-12-23 | Every food shows a standardised English name (built-in, generic and personal foods, old log entries); the old Chinese names stay as search aliases and Chinese words still find foods; foods can be renamed; Chinese names added since the last export can be converted in one go by AI from the library page; names are a display layer, stored data is untouched; 13 duplicate foods merged |
| 2.6 | 2026-12-23 | "Meal photo" and "label photo" merged into one AI record button; packaged foods open a result panel where the name and numbers can be edited before anything is saved; an unsaved result can be resumed; a hint when a food may already be saved; text estimates moved into the search box; one icon set; the data as it was before the upgrade is kept once and included in the next export |
| 2.5.1 | 2026-11-10 | When the iOS photo picker closes without a photo (e.g. its own "Unable to Load Photos" error, which never reaches the page), a hint leads to what to do; empty or unreadable photos are skipped with a clear message instead of failing silently |
| 2.5 | 2026-11-08 | ChatAnywhere back as a second AI provider: pick it on the settings page, or stay on Claude and fall back to it automatically when Claude runs out of credit |
| 2.4.1 | 2026-10-25 | Food library rows show each name in full (wrapping if long) with the numbers underneath; no quick-record toggle there |
| 2.4 | 2026-10-25 | Quick record holds the foods you choose (add/remove from search, the portion sheet or an edit mode), topped up to 8 with frequent foods you haven't removed; combos removed |
| 2.3 | 2026-10-10 | AI moved to the Claude API: Claude Sonnet 5.5 for all recognition with structured outputs, optional Claude Opus 5.5 label review, Claude web search to fill unreadable labels; voice now goes through the browser's speech recognition |

## What I would do differently

- Split the file into modules once it passed about 1,500 lines; a build step would have paid for itself. (Done in 2.0, later than it should have been.)
- Add a small test harness for the pure functions: the Atwater check, the recency ranking, day boundaries. (Done in 2.0.)
- Move the calibration fit into the app so the weekly review closes the loop automatically.
