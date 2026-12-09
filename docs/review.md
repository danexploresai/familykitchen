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
| 12 | Clear pantry, one click | Pass | Browser; pantry store test |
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
