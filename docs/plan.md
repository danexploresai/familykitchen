# Recipe finder: plan

## Stack
**vite-react** (React + TypeScript + Vite + Vitest, from `studio\starters\vite-react`). Reason: five screens (home, recipe, add/edit form, pantry finder, shopping list) share a lot of state, and recipes with photos need a bigger browser store than plain `localStorage`. All matching and ranking logic lives in plain functions in their own files so it can be tested without a browser (patterns.md).
- **Where data lives:** recipes, photos, cooked history in the browser's IndexedDB (big enough for photos). Pantry ticks, Running low flags, favorites and the shopping list state in `localStorage` (small). Every storage call is wrapped in `try`; if storage is blocked or full, show a visible warning and keep working from memory. Saved data is shape-checked on load and bad entries are dropped.
- **Routing:** a tiny hand-written hash router (`#/`, `#/recipe/<id>`, `#/edit/<id>`, `#/pantry`, `#/shopping`). No router package.
- **Photos:** shrunk in the browser with a canvas to at most 1200 px wide (JPEG) before saving. No packages.
- **Look:** original design inspired by the feel of Food.com: black header, big photo banner with an all-caps headline, rows of recipe cards, one yellow button. Own colors and system fonts, own text-only logo. No copied logos, photos, text or code. Sample recipes use generated colored placeholder tiles, not photos.
- **Ingredient list:** an original built-in list in `src\ingredients.ts`, grouped by category (vegetables, fruit, meat, fish, dairy and eggs, baking, herbs and spices, pantry staples, and so on), written from scratch, not copied from Supercook. Dan can add his own ingredients.
- **Matching rule:** by ingredient id only. Salt, pepper and water are always assumed. No amounts, no substitutes.
- **Shopping list rule:** candidates are items marked Running low (first), then items missing from "Missing 1 or 2" recipes. Rank by score = (number of saved recipes using it) + (number of "I cooked this" entries for recipes using it). Show the top 5. Each item says why it is there.
- **Run it:** `npm run dev` inside the project folder, opened in the browser at localhost. Also `npm test` and `npm run build`.

## Milestones
### 1. Starter and storage prototype (riskiest assumption)
- Do: copy the vite-react starter in (`robocopy studio\starters\vite-react studio\recipe-finder /E /XD node_modules .venv dist publish __pycache__ .pytest_cache`, run from tranclan; keep the existing docs, README.md and git history), rename it (package name, page title, storage key), make its test pass. Then build a small prototype: save about 30 recipes with 5 MB photos into IndexedDB (photos shrunk first), reload the page, read them all back, export all to one JSON file and import it back. Also test "IndexedDB blocked", "write fails" (storage full) and "damaged saved data".
- Files: `package.json`, `index.html`, `src\storage.ts`, `src\photos.ts`, `src\backup.ts`, `src\storage.test.ts`, `src\photos.test.ts`.
- Check: `npm test` passes (uses `fake-indexeddb`); hands-on in the browser pane with a real 5 MB photo: save, reload, it is still there; export, clear, import, it comes back. If the prototype shows browser storage is unreliable, STOP and ask Dan to pick the fallback (small local server saving to files).
- Covers: Done means #5, #11 (recipes part), #14 (core), #15 (core).

### 2. Ingredient list and logic
- Do: write `src\ingredients.ts` (original categories and items), and pure functions in `src\logic.ts`: match a recipe against the pantry (can make now, missing 1 or 2 with names), assumed items, usage score, shopping list builder (top 5 with reasons), search by name. Full unit tests.
- Files: `src\ingredients.ts`, `src\logic.ts`, `src\logic.test.ts`, `src\types.ts`.
- Check: `npm test`. Tests cover: exact match, missing 1, missing 2, missing 3 (excluded), assumed items, empty pantry, no recipes, ties in ranking, cooked counts changing the order, fewer than 5 candidates.
- Covers: Done means #6, #7, #8 (logic), #9 (logic), #18, #19, #20, #21 (logic).

### 3. Recipes: add, edit, delete, view
- Do: recipe form (title, photo, ingredient picker from the list plus "add new ingredient", amounts text, steps, time, servings, category), recipe page, delete with an on-page "Are you sure? Yes / Cancel" (no browser pop-ups), validation messages, 3 sample recipes marked "Sample", "No recipes yet" state.
- Files: `src\App.tsx`, `src\router.ts`, `src\pages\RecipePage.tsx`, `src\pages\RecipeForm.tsx`, `src\components\IngredientPicker.tsx`, `src\samples.ts`, `src\styles.css`.
- Check: `npm test`, then hands-on: add, edit, delete, empty title refused, no ingredients refused, 5 MB photo saves.
- Covers: Done means #2, #3, #4, #5, #10.

### 4. Home page look, search and favorites
- Do: black header with text logo and search, banner recipe, rows ("Newest", "Favorites"), recipe cards, yellow main button, favorite toggle, search with "No matches". Responsive layout.
- Files: `src\pages\Home.tsx`, `src\components\Header.tsx`, `src\components\RecipeCard.tsx`, `src\components\Row.tsx`, `src\styles.css`.
- Check: hands-on at laptop width and 390 px wide in the browser pane (screenshots); search and favorite checks; `npm test`.
- Covers: Done means #1, #13, #16 (home).

### 5. Pantry finder
- Do: pantry page with categories you can open and close, tick items, "Running low" toggle on ticked items, "Clear pantry" (one click), results under "You can make now" and "Missing 1 or 2" (naming what is missing), "Tick what you have to see recipes" empty state, remembered between visits, unticking clears Running low.
- Files: `src\pages\Pantry.tsx`, `src\pantryStore.ts`, `src\pantryStore.test.ts`, `src\styles.css`.
- Check: `npm test`; hands-on: tick, untick, clear, close and reopen.
- Covers: Done means #6, #7, #8, #9, #11 (pantry part), #12, #17, #24.

### 6. Shopping list and "I cooked this"
- Do: "I cooked this" button on the recipe page (count plus date), Shopping list page with top 5 and reasons, "Bought" button, empty states ("Nothing to buy right now", "Add some recipes first"), remembered between visits.
- Files: `src\pages\Shopping.tsx`, `src\cookedStore.ts`, `src\cookedStore.test.ts`, `src\pages\RecipePage.tsx`.
- Check: `npm test`; hands-on: mark Running low, see it listed; press "I cooked this" and watch the order change; Bought clears it; reopen and it is still there.
- Covers: Done means #17, #18, #19, #20, #21, #22, #23, #25 (shopping and cooked part).

### 7. Backup, export and import, hardening
- Do: Export and Import buttons (recipes, photos, favorites, cooked history, pantry flags, shopping state) in one file; import checks the file shape first and changes nothing if it is wrong; two open tabs stay in sync (`storage` event); storage-blocked warning.
- Files: `src\backup.ts`, `src\backup.test.ts`, `src\components\BackupPanel.tsx`, `src\storage.ts`.
- Check: `npm test` (round trip, bad JSON, wrong shape, empty file); hands-on: export, delete all recipes, import, everything returns.
- Covers: Done means #14, #15, #25.

### 8. Polish, full check and hand-off notes
- Do: phone pass at 390, 375 and 320 px (no sideways scroll, buttons at least 48 px tall), keyboard and empty-state pass, README run command, remove leftover starter example code.
- Files: `src\styles.css`, `README.md`.
- Check: `npm test` and `npm run build` pass; full hands-on run through every Done means line in the browser pane.
- Covers: Done means #16, plus a re-check of #1 to #25. Real-world test (#26) is run by Dan in hand-off.

## Test plan
| Done means item | Automated test | Hands-on check |
|---|---|---|
| 1 Home banner and row | none | Browser pane screenshot |
| 2 Add recipe shows up | none | Add via form |
| 3 Edit and delete | none | Edit, delete with Yes/Cancel |
| 4 Empty title or ingredients refused | validation unit test | Try it in the form |
| 5 Large photo | photo shrink test, storage test | Real 5 MB photo |
| 6 Can make now | logic tests | Tick items on the page |
| 7 Missing 1 or 2 | logic tests | Tick items on the page |
| 8 Untick updates | pantry store test | Untick on the page |
| 9 Empty pantry message | logic test | View the page |
| 10 No recipes message | none | Fresh storage |
| 11 Survives close and reopen | storage and pantry store tests | Close and reopen the browser tab |
| 12 Clear pantry | pantry store test | Click it |
| 13 Search | logic test | Type in the box |
| 14 Export and import restore | backup round-trip test | Do it on the page |
| 15 Bad import file | backup tests with bad files | Import a wrong file |
| 16 Layout at 390 px | none | Resize in the browser pane, screenshots |
| 17 Running low on shopping list | logic test | Toggle on the page |
| 18 Top 5 order | logic tests (ties, cooked changes order) | Press "I cooked this" |
| 19 Filled from Missing 1 or 2 | logic test | View list with fewer than 5 low items |
| 20 Nothing to buy message | logic test | View with nothing low |
| 21 No recipes message | logic test | Fresh storage |
| 22 Bought | store test | Click Bought |
| 23 I cooked this count and date | cooked store test | Click it, reopen |
| 24 Untick clears Running low | pantry store test | Untick on the page |
| 25 Shopping and cooked survive reopen and export | store and backup tests | Reopen, export, import |
| 26 Real-world test | none | Dan runs it with 3 real recipes |

## Coverage check
Every "Done means" item maps to a milestone and a test. Every milestone maps back to the brief.
| Done means item | Milestone(s) | Test plan row |
|---|---|---|
| 1 | 4, 8 | 1 |
| 2 | 3 | 2 |
| 3 | 3 | 3 |
| 4 | 3 | 4 |
| 5 | 1, 3 | 5 |
| 6 | 2, 5 | 6 |
| 7 | 2, 5 | 7 |
| 8 | 2, 5 | 8 |
| 9 | 2, 5 | 9 |
| 10 | 3 | 10 |
| 11 | 1, 5 | 11 |
| 12 | 5 | 12 |
| 13 | 4 | 13 |
| 14 | 1, 7 | 14 |
| 15 | 1, 7 | 15 |
| 16 | 4, 8 | 16 |
| 17 | 5, 6 | 17 |
| 18 | 2, 6 | 18 |
| 19 | 2, 6 | 19 |
| 20 | 2, 6 | 20 |
| 21 | 2, 6 | 21 |
| 22 | 6 | 22 |
| 23 | 6 | 23 |
| 24 | 5 | 24 |
| 25 | 6, 7 | 25 |
| 26 | Prototype in 1, run by Dan in hand-off | 26 |

Extra work cut or moved to "Later": a router package (hand-written instead), screen-testing packages (hands-on checks instead). Moved to "Later": buy sizes, exact amounts, hosting.

## Risks
1. **Browser storage loses or refuses recipes with photos (riskiest assumption).** Prototype is milestone 1. Fallback: a small local server that saves to files on disk (needs Dan's OK before building). Export and Import are in v1 as a safety net.
2. **Matching is only as good as the ingredient names.** If the pick list lacks an item, matching breaks for it. Fallback: "add new ingredient" in the form, and the ingredient list can be extended later.
3. **Sample recipes look bare without photos, and copied photos are not allowed.** Fallback: generated colored placeholder tiles with the recipe's first letter; Dan adds his own photos.

## Packages
- `react`, `react-dom`, `vite`, `@vitejs/plugin-react`, `typescript`, `vitest`, `@types/react`, `@types/react-dom`: already in the starter.
- `idb`: small, well-known wrapper that makes IndexedDB easier and safer to use.
- `fake-indexeddb` (dev only): lets tests run IndexedDB code without a browser.

## Needs Dan's OK
None. The plan uses no paid service, account, key or publishing. Packages `idb` and `fake-indexeddb` are listed above for approval.

## Update 2026-12-09: edit pantry categories and items

Stack unchanged (vite-react). No new packages. No starter step: this extends the finished app (v1 milestones above are done).

**Design.** One new "catalog" saved in localStorage holds only the differences from the built-in list: deleted built-in ids, added categories, added items. The list shown everywhere = built-ins, minus deleted, plus added, plus any ingredient a saved recipe uses. The built-in list in `src\ingredients.ts` is not edited. The saved recipes and pantry keep their format.

### P1. Catalog logic and carry-over (riskiest assumption)
- Do: `catalogStore` with pure functions: effective list, add and delete category and item (name checks, salt/pepper/water protected, blocked when a recipe uses it, naming the recipes), Restore defaults, Reset to default pantry. Items already added through the recipe form are picked up. A deleted item loses its tick and Running low. Damaged or blocked storage falls back to the built-in list without overwriting it. Security: names have length limits, stored catalog data is checked before use, and it is only ever shown as plain text.
- Files: `src\catalogStore.ts`, `src\catalogStore.test.ts`, `src\types.ts`.
- Check: `npm test`, including data saved by the current version (recipes with added ingredients, ticks, Running low) loading unchanged.

### P2. Pantry page editing, and the list everywhere
- Do: add and delete controls, confirm dialogs, both restore buttons on the Pantry page. Recipe form, matching and Shopping list use the same effective list. "Add new ingredient" in the form saves to the catalog.
- Files: `src\pages\Pantry.tsx`, `src\pages\Shopping.tsx`, `src\components\IngredientPicker.tsx`, `src\App.tsx`, `src\logic.ts`, `src\shopping.ts`, `src\validation.ts`, `src\styles.css`.
- Check: `npm test`; hands-on in the browser pane at laptop width and 390 px: add Furikake, add a category, delete, blocked delete, restore, reset, cancel, close and reopen.

### P3. Backup, then full check
- Do: backup version 3 includes the catalog. Versions 1 and 2 still import. After import, every ingredient a recipe uses is listed. Update README.md. Security: damaged or oversized catalog data in an import refuses the file; add `public\_headers` (Content-Security-Policy that blocks outside scripts and framing; check the built app still shows photos and downloads backups).
- Files: `src\backup.ts`, `src\backup.test.ts`, `src\components\BackupPanel.tsx`, `public\_headers`, `README.md`.
- Check: `npm test`, `npm run build`; hands-on export, change, import; every Done means line.

### Test plan
- Automated: name checks, protected and in-use deletes, both restore buttons, carry-over, backup old and new.
- Hands-on: form and pantry show the same list, confirm and cancel, reopen, 390 px.
- Real-world test: Dan, on his laptop with his own recipes (export a backup first).

### Risks
- Losing saved recipes or pantry (riskiest): storage formats unchanged, carry-over test in P1, export first.
- Pantry, form and Shopping disagreeing: one shared function builds the list.

### Coverage check
Furikake, new category: P1, P2. Name checks, confirms, blocked delete, protected items, both restore buttons: P1, P2. Persist and carry-over: P1, P2. Export/Import: P3. 390 px: P2. Real-world test: Dan after P3.

---

# Version 2: Android app on Google Play (2026-12-09)

## Stack
Capacitor (version 9 per its docs) around the existing Vite + React + TypeScript app. No rewrite. Needs Node 24+ (have 26) and Android Studio 2026.1.4+ (Dan installs). Existing app, so no starter kit. App ID `app.familykitchen.recipes` (permanent after the first Play upload).

## Before M1 (Dan)
- Free disk space (12.7 GB free on 2026-12-09; aim for 20 GB, an estimate) and install Android Studio.
- Turn on Developer options and USB debugging on the Android phone.
- Start collecting 12+ testers.

## Milestones
| # | What | Files | Check | Done means (v2, by line order) |
|---|---|---|---|---|
| M1 | Prototype (riskiest assumption): wrap the app and try photos (camera and gallery), storage, backup export and import on Dan's phone | package.json, capacitor.config.ts, android\, src\components\BackupPanel.tsx, a small platform helper | npm test, build, install on phone; airplane mode; restart phone; import the website backup | 1, 2, 4 |
| M2 | Android behavior: back button, status and navigation bar spacing, all features tried on the phone | src\App.tsx, src\styles.css | hands-on on the phone | 3, 5, 6 |
| M3 | Icon, splash screen, name; automatic cloud backup off (allowBackup=false) | assets\, android resources and manifest | install and look | 7 |
| M4 | Privacy page (public\privacy.html) plus a link to it in the app; release .aab targeting API 36. Dan creates the upload key in Android Studio, stored outside the project, and backs it up | public\, src\pages\Home.tsx, android build settings (version code) | bundle builds; target level checked; page opens | 8, 9 |
| M5 | Full app-reviewer review, then store listing text, screenshots, feature graphic and "App content" answers | docs\store\ | review passes; Dan pastes into Play Console | 10 |
| M6 | Dan creates the account, uploads, invites testers; 14 days; apply for production; publish. Includes an update during the test | docs\handoff.md | tester count; app public; data kept after update | 11, 12, 13 |

If M1 shows the wrapper does not work for photos, storage or backups, stop and ask Dan before building more.

## Test plan
| Done means | How checked |
|---|---|
| 1, 2 | Hands-on on Dan's phone |
| 3 | Existing automated tests plus hands-on on the phone |
| 4 | Backup tests plus export and import on the phone with the website backup |
| 5, 6, 7 | Hands-on on the phone |
| 8 | Open the page and the in-app link |
| 9 | Inspect build settings and the built bundle |
| 10, 11, 12 | Dan in Play Console |
| 13 (real-world test) | Dan: install from the testing link, import, cook for a week, install an update |

## Risks
- Riskiest assumption: the web app does not work well in the wrapper. Downloads likely need Filesystem + Share; photos may need the Camera plugin.
- Testers drop out and the 14 days restart. Invite 15 or more.
- Disk space too low for Android Studio. Clear space or move the SDK to another drive.

## Packages
@capacitor/core, @capacitor/cli, @capacitor/android (the wrapper); @capacitor/app (back button); @capacitor/filesystem and @capacitor/share (export); @capacitor/splash-screen; @capacitor/assets (dev, makes icons; use Android Studio's tool instead if it does not install cleanly); @capacitor/camera (only if the plain photo picker fails in M1).

## Coverage check
All 13 v2 "Done means" lines have a milestone and a test row. M1 is the riskiest-assumption prototype. Added beyond the brief: an in-app privacy link, which Google requires.
