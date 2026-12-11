# Recipe finder: review

_Date: 2026-12-09. Review rounds: 2 of 3 (full review, then a re-check of the one fix). Reviewed by the `app-reviewer` helper (required) and Steve's hands-on test. Every milestone also had its own check (see `log.md`)._

## Done means
Numbers follow the order of the checklist in `brief.md`. Tests: 204 pass in 13 files; `npm run build` passes.

| # | Item | Result | How it was checked |
|---|---|---|---|
| 1 | Home banner, card rows, black header, yellow buttons | Pass | Real browser; header rgb(17,17,17), buttons #ffc82c. By hand only |
| 2 | Add recipe shows on Home and its own page | Pass | Form in browser; storage tests |
| 3 | Edit everywhere; delete asks "Are you sure?" | Pass | Browser; recipeFromForm and storage tests |
| 4 | No title or no ingredients refused | Pass | Browser (nothing saved); validation tests |
| 5 | Large photo (about 5 MB) | Pass | 5.8 MB and 10.8 MB photos shrunk to a few hundred KB; storage and photo tests |
| 6 | Can make now only when all ticked | Pass | Browser; logic tests |
| 7 | Missing 1 or 2, with names | Pass | Browser; logic tests |
| 8 | Untick updates at once | Pass | Browser; logic tests |
| 9 | Empty pantry message | Pass | Seen on screen; logic test |
| 10 | "No recipes yet" and Add recipe button | Pass | Browser after deleting all. By hand only |
| 11 | Survives closing the browser | Pass | Chrome closed and reopened on the same profile; storage tests |
| 12 | Clear pantry: box asks "Clear N ticked items?", clears only after Yes | Pass | Browser; pantry store test |
| 13 | Search and "No matches" | Pass | Browser; home tests |
| 14 | Export, delete all, import restores | Pass | Real download and import; backup round-trip test |
| 15 | Bad file refused, data unchanged | Pass | Wrong, cut-off and hostile files; backup tests |
| 16 | Usable at laptop width and 390 px | Pass | 1280, 390, 375, 320 px: no sideways scroll, tap targets 48 px. By hand only |
| 17 | Running low puts item on Shopping list | Pass | Browser; shopping tests |
| 18 | Top 5, highest score first, order changes | Pass | Browser (I cooked this moved items); logic tests |
| 19 | Filled from Missing 1 or 2 with reasons | Pass | Browser; logic tests |
| 20 | "Nothing to buy right now" | Pass | Seen on screen; logic test |
| 21 | "Add some recipes first" | Pass | Seen on screen; shopping test |
| 22 | Bought | Pass | Browser; shopping test |
| 23 | I cooked this: count, date, survives reopen | Pass | Browser after browser restart; cooked store tests |
| 24 | Untick clears Running low | Pass | Browser; pantry store test |
| 25 | Shopping list and cooked counts survive and are exported | Pass | Reopen and export/import in browser; backup tests |
| 26 | Real-world test | Waiting on Dan | Needs Dan's 3 real recipes with photos |

## Reviewer findings
| Severity | Finding | Fixed? |
|---|---|---|
| Must fix | None found in the full review | n/a |
| Should fix | Long titles cut off at the top of the Home banner on phones | Fixed (banner grows with the title); re-checked at 1280, 390, 375, 320 px |
| Should fix | README linked `docs\handoff.md` before it existed | Fixed (handoff written) |
| Nice to have | Long title over a very light photo: top lines hard to read on phones (gradient is a share of banner height) | Later |
| Later | Imported file can hold an empty or 100+ character title, a future date (pins the banner) or a custom ingredient reusing a built-in id (hand-made files only) | Later |
| Later | Recipe deleted in another tab while Edit is open: form swaps to "not found" and typing is lost | Later |
| Later | If all browser data is wiped, the 3 samples come back before an import and stay beside the imported recipes | Noted in hand-off |
| Later | Transparent PNGs get a black background when shrunk (found by reading code, not run) | Later |
| Later | Focus lost after Delete, Cancel, Bought and chip remove; ingredient list needs about 100 Tab stops; focus ring cut 3 px on phones; dev script has no `--strictPort`; unused `searchRecipes` in `logic.ts`; Pantry message wording with no recipes | Later |

Checked and clean: no network calls, no outside fonts or scripts, no copied branding, no secrets or personal details, no `dangerouslySetInnerHTML`, hostile import files and script-like titles are harmless, only the 10 expected packages.

## Not checked
- Dan's real-world test (#26).
- A real phone: phone widths were emulated in desktop Chrome.
- Browsers other than Chrome.
- `npm install` from scratch.

## v2 round 1: photos for the 3 sample recipes

_Date: 2026-12-09. Reviewed by the `app-reviewer` helper on the uncommitted changes (samplePhotos.ts, src\assets\samples\*.jpg, samples.ts, App.tsx, samples.test.ts, README.md). Read and run only._

| # | Check | Result | How it was checked |
|---|---|---|---|
| 1 | Tests and build | Pass | `npm test`: 214 pass in 13 files. `npm run build`: tsc and vite pass. One warning: JS chunk 641 kB (362 kB gzip) is over 500 kB, because about 370 kB of it is the 3 photos as text. Does not matter for an app that runs on this computer (loads from disk/localhost once). |
| 2 | Photos on Home, recipe pages, phones | Pass | Headless Chrome, fresh profile, dev server: banner + 3 cards show photos (4 images loaded, 0 letter tiles) at 1280, 375 and 320 px; each recipe page shows its photo; no sideways scroll; no clipped text found. Omelette (1200x531) and rice crops look fine in the 340 px banner and 220 px phone banner; white title is readable on the light rice and pasta. |
| 3 | Upgrade path | Pass | Seeded old v1 state (3 samples with photo null, samples-added=1, no photo flag, plus my own recipe with no photo, pasta a favorite). First load: 3 samples got photos, flag set, own recipe still null, favorite kept. Second load: 0 IndexedDB writes, 1 navigation (no loop). Mixed case: sample with its own photo untouched, deleted sample stays deleted, only the null one filled. After flag set, a sample photo set back to null stays null across 2 reloads. Save made to fail: flag stays unset, nothing lost, next normal load upgrades. Two tabs: tab A showing old tiles switched to photos when tab B did the upgrade (via the sync channel, no focus); a heart in B then showed in A's Favorites. In dev, StrictMode runs the upgrade twice and writes the same 3 records twice (harmless; production runs once). |
| 4 | Export then Import | Pass | Real download: one 371 kB file (3 photos about 120, 80, 76 kB as base64). Wiped recipes, imported through the file input: "Imported 3 recipes", photos byte-identical to the export, favorite restored. |
| 5 | Privacy | Pass | Each JPEG holds only JFIF, an sRGB ICC profile and image data: no Exif, GPS, XMP or camera tags. Network log: 46 requests, all to 127.0.0.1. Only the three 1200 px JPEGs are in the project; no originals. |
| 6 | Code | Pass, with notes | samplePhotos.ts decodes byte-for-byte to the 3 .jpg files. Upgrade effect: no loop (runs once on mount, flag set only after a good save or when nothing needs changing; blocked storage skips it). README credits match the log. Notes below. |
| 7 | Photos by eye | Pass | All three look appetising; no text, no faces, no hands. |

### Findings
| Severity | Finding |
|---|---|
| Should fix (docs) | `brief.md` "Must not do" says no photos copied "from anywhere else". The 3 free-licence stock photos break that line as written, even though Dan approved them (log, 2026-12-09). Record the exception in the brief so the contract matches the app. |
| Should fix | The upgrade steps in `App.tsx:75-87` (flag only on success, no repeat, flag blocked = skip) have no automated test; only `samplesNeedingPhotos` is tested. Checked by hand only (above). Moving the steps into a function tested with fake-indexeddb would keep them safe in later changes. |
| Later | Small race in `App.tsx:76-79`: read and save are two separate IndexedDB transactions. If, in that few-millisecond gap on the first load after updating, a heart is tapped or another tab edits a sample, the upgrade write puts back the older copy (heart or edit lost). Fix: read and write in one readwrite transaction. Not seen in testing. |
| Later | No script in the project regenerates `samplePhotos.ts` from the .jpg files, and no test checks they match (they match today). |
| Later | Importing an old v1 backup after the upgrade brings back photo-less samples (file wins) and they stay without photos. By design. |
| Later | Pasta photo shows extra pieces (chicken or mushroom) not in the recipe; omelette photo shows herbs and salad rather than pepper and onion. Cosmetic. |

No must-fix found.

### Not checked
- Whether the photos really come from the stated pages and licences (no web lookup made; credits checked against log.md only).
- The production build in a browser (dev server only); a real phone; browsers other than Chrome.
- Note: port 5190 already had a recipe-finder dev server running from an earlier session; the review used its own server on 5191 and stopped it afterwards.

## Pantry editing update (2026-12-09)
app-reviewer, one round: no must-fix. 253 tests and build pass. 13 of 13 runnable Done means lines pass in a real browser with the security headers applied; the real-world test is Dan's. Bad backup files were refused with nothing changed.

Small items left (not fixed):
- An old "Added ..." message can stay beside a refusal on the Pantry page.
- Typing a deleted built-in category's name says "added at the bottom", but it returns to its old place.
- A damaged saved ingredient list can only be repaired by clearing the site's data.
- Import has no catch-all error message.
- Names inside an imported recipe have no length limit.
