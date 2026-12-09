# Recipe finder: log

Newest at the bottom.

- 2026-12-08: Project started. Dan's references: supercook.com (function), food.com (look and feel). Dan chose his own recipes (no API). Brief questions answered: add recipes with a form, laptop first and phone-friendly, match "can make now" plus "missing 1 or 2", pantry remembered on this device.
- 2026-12-08: Brief drafted. Waiting for Dan's OK on brief.
- 2026-12-08: Dan asked to add a shopping list (top 5 items to buy, ranked by use). Answers: ranking = both combined (recipes using it + times cooked), low-stock = one-tap "Running low" toggle, list shows item names only. Brief updated. Still waiting for Dan's OK on brief.
- 2026-12-08: Brief approved by Dan 2026-12-08. Starting phase 2 (plan).
- 2026-12-08: Plan drafted (vite-react, 8 milestones). Waiting for Dan's OK on plan.
- 2026-12-08: Plan approved by Dan 2026-12-08, including packages idb and fake-indexeddb. Dan chose a fresh session for the build. Next: say 'continue recipe-finder' to start phase 3, milestone 1 (starter and storage prototype).
- 2026-12-08: Started milestone 1: starter and storage prototype (22:54).
- 2026-12-08: Milestone 1 check round 1: reviewer found data-loss bug (saveRecipes does not validate, loadRecipes drops invalid; tall photos can give 'data:,'). Browser check OK (30 recipes x 24.8 MB source photo, reload, export/clear/import, bad file refused). Sent fix to builder.
- 2026-12-08: Milestone 1 check done (2 rounds). Round 2 reviewer: pass, no new bugs. Evidence: 44 tests passed in 4 files; build passes; browser pane: 24.8 MB noise photo shrunk to 422 KB, 30 recipes saved (12.7 MB), survived reload, export (16.9 MB file) -> clear -> import restored 30, bad file refused with data unchanged, tall 1080x20000 photo shrinks fine. Rounds needed: 2.
- Decisions: photos stored as JPEG data-URL text; import merges by id (file copy wins on same id; revisit in milestone 7); extra backup test file added; starter logic.ts/logic.test.ts left until milestone 8. Later: clear photo picker after failed pick; add tx.done storage-full test.
- Launch config "recipe-finder" added to .claude\launch.json (port 5190).
- 2026-12-08: Waiting for Dan's OK on milestone 1.
- 2026-12-08: Milestone 1 approved by Dan 2026-12-08. Continuing here.
- 2026-12-08: Started milestone 2: ingredient list and logic (23:02).
- 2026-12-08: Milestone 2 check done (2 rounds). Round 2 reviewer: pass, no new bugs. Evidence: 69 tests passed in 4 files; tsc and build pass; all 8 Done means items (#6-9 logic, #18-21 logic) covered by tests and reviewer probes. No browser check (nothing visible). Round 1 found two edge cases (inherited "constructor" id in cooked counts; salt-only pantry counted as non-empty), both fixed.
- Decisions: cooked counts are a separate map recipe id -> count; score = per recipe using the item, 1 + its cooked count; Running low items first, then fill items, each ranked by score then name; shopping list status ok / no-recipes / nothing-to-buy. Recipe type gets ingredients in milestone 3. For milestone 6: clamp or reject negative cooked counts when wiring in cooked store and backup import.
- 2026-12-08: Waiting for Dan's OK on milestone 2.
- 2026-12-08: Milestone 2 approved by Dan 2026-12-08. Continuing here.
- 2026-12-08: Started milestone 3: add, edit, delete recipes (23:08).
- 2026-12-08: Milestone 3 check round 1: browser pane OK (samples on fresh store, empty title/no ingredients refused, 17.9 MB photo saved and shown, edit, delete Yes/Cancel, No recipes yet, no samples after reload, 390 px no sideways scroll). Reviewer found double-save bug (Save twice adds recipe twice). Sent fix to builder.
- 2026-12-08: Milestone 3 check done (3 rounds). Round 3 reviewer: pass. Evidence: 106 tests in 8 files; tsc and build pass; browser pane: samples appear on fresh store and do not return after reload; empty title and no ingredients refused with messages; 17.9 MB photo saved and shown as banner; edit saves; delete shows on-page Yes/Cancel and Cancel keeps it; "No recipes yet" after deleting all; triple-click Save makes one recipe; save and delete navigate correctly; 390 px width has no sideways scroll. Fixes: double save, delete flash, Unicode ingredient ids (marks kept), form->recipe moved to tested recipeFromForm.ts, skip navigation if form unmounted.
- Decisions: samples added once on first run (localStorage flag); editing a sample clears its Sample mark; custom ingredients stored on each recipe (customIngredients). Later: samples may return if localStorage blocked; recipe made only of salt/pepper/water passes validation; goAfter reload failure shows "not found" for a saved recipe; two-tab overwrite (milestone 7 storage sync).
- 2026-12-08: Waiting for Dan's OK on milestone 3.
- 2026-12-08: Milestone 3 approved by Dan 2026-12-08. Dan chose a fresh session. Next: say 'continue recipe-finder' to start milestone 4 (Food.com-style home page).
- 2026-12-08: Started milestone 4: home page look, search and favorites (23:22).
- 2026-12-08: Milestone 4 check round 1: reviewer 5/5 items pass, tests 121 ok. MUST FIX: typing in header search on Add/Edit form jumps home and discards the unsaved form. Also: search text never clears (logo click / after delete still shows results). Sent fix to builder. Later: edit form can undo a favorite set in another tab (milestone 7). Plan says favorites in localStorage; they are on the recipe in IndexedDB (update plan).
- 2026-12-08: Milestone 4 check done (2 rounds). Round 2 reviewer: pass, no new bugs. Evidence: 122 tests in 9 files; tsc and build pass; real browser at 1280, 390 and 320 px: black header, yellow buttons, banner + Newest/Favorites rows, search 'garl' finds, 'zzz' shows No matches, heart survives reload, no sideways scroll, search box disabled on Add/Edit forms (form text kept), logo and delete clear the search. Fixes: search no longer discards unsaved form; logo clears search.
- Decisions: favorite is an optional field on each recipe (IndexedDB, in Export/Import), not localStorage; search lives in the header; banner = newest recipe; Newest row up to 12 cards. Later: edit form can undo a favorite set in another tab (milestone 7); search text survives a trip to the form.
- 2026-12-08: Waiting for Dan's OK on milestone 4.
- 2026-12-08: Milestone 4 approved by Dan 2026-12-08. Dan chose a fresh session. Next: say 'continue recipe-finder' to start milestone 5 (pantry finder).
