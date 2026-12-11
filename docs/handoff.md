# Recipe finder: ready to try

## What it is
A recipe website for your own recipes with a Food.com-style look. Tick what's in your pantry and it shows what you can cook now, what you're 1 or 2 items short of, and a Shopping list of the top 5 things to buy next.

## Run it
In a terminal, in `C:\Users\tranh\tranclan\studio\recipe-finder`:
```powershell
npm run dev
```
Then open http://127.0.0.1:5190 in your browser. (Run `npm install` once first if the folder is new.)

## Try these
1. Delete the 3 "Sample" recipes and add 3 of your own with photos (Add recipe).
2. Go to Pantry, tick what's in your kitchen. Do "You can make now" and "Missing 1 or 2" match what you know?
3. Mark a couple of items "Running low", then open Shopping list. Press "I cooked this" on a recipe and see the order change.
4. Close the browser, reopen it: recipes, pantry and shopping list should all be there.
5. On Home, press "Export recipes", and keep the file somewhere safe. Browser data can be cleared, and the export is your backup.

## Known limits
- Saved only in this browser on this computer. Another browser has its own recipes (use Export and Import to move them). No phone access from outside (that needs hosting, your call later).
- Matching uses ingredient names only, no amounts and no substitutes.
- If all browser data is wiped, the 3 samples come back on the next visit, and an import then keeps them next to your recipes. Delete them again.
- Very long titles over very light photos can be hard to read on a phone.
- Checked in Chrome only, with phone sizes emulated.

## What I checked
Independent review plus a check after every milestone: 204 automatic tests pass, the build passes, and every "Done means" line (25 of 25) was run in a real browser, including export, wipe, import, closing and reopening the browser, 320 to 1280 px widths, and the keyboard. No data leaves the computer. Full list in `docs\review.md`. Not checked: your real-world test (#26), a real phone, other browsers.

## Later
- Make long titles on light photos easier to read.
- Keyboard focus after Delete and Bought; skip past the long ingredient list on the form.
- Stricter checks on imported files; handle a recipe deleted in another tab mid-edit.
- Buy sizes, exact pantry amounts, ingredient substitutes, meal planner, ratings, phone access via hosting.

## New: edit your pantry (2026-12-09)
- Pantry page, "Edit pantry": add or delete categories and items, Bring back built-in items, Remove my added items.
- Export now includes your ingredient list. Importing a new backup replaces the list.
- **Before updating the live site:** open it and press Export. Then run `npm run build` and upload `dist\` to Cloudflare again.
- **Real-world test:** add "Furikake", delete one item you never use, close and reopen the browser. Both should hold and no recipe should change.
