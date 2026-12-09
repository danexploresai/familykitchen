# recipe-finder

A recipe website for Dan's own recipes, with a Food.com-style look. Add recipes with photos, mark favorites, tick the ingredients you have in the Pantry to see what you can cook now (or with 1 or 2 more ingredients), and use the Shopping list for what to buy next. Everything is saved in the browser on the device (nothing is sent anywhere), so use Export recipes on the Home page to keep a copy.

## How to run it
Run these in this folder, in a terminal:
1. `npm install` (once, to download the pieces it needs)
2. `npm run dev` starts the app on port 5190. Open http://127.0.0.1:5190 in the browser.
3. `npm test` runs the automatic checks.
4. `npm run build` checks the code types and makes the finished site in `dist\`.

More notes: `docs\handoff.md`. Files: `src\logic.ts` holds the matching and shopping-list rules (used by the Pantry and Shopping pages).
