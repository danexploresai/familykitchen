# Family Kitchen

A recipe website for Dan's own recipes, with a Food.com-style look. Add recipes with photos, mark favorites, tick the ingredients you have in the Pantry to see what you can cook now (or with 1 or 2 more ingredients), and use the Shopping list for what to buy next. Everything is saved in the browser on the device (nothing is sent anywhere), so use Export recipes on the Home page to keep a copy.

## Editing the pantry list
Press "Edit pantry" on the Pantry page to add or delete categories and items. Salt, pepper and water are always kept, and anything a saved recipe uses cannot be deleted. "Bring back built-in items" brings back deleted built-ins and keeps what you added. "Remove my added items" also removes what you added, unless a recipe uses it. The recipe form and Shopping list use the same list.

## Backups
Export puts recipes, photos, favorites, pantry, cooked history and your ingredient list changes in one file. Import replaces the pantry and ingredient list, replaces recipes that are in both, and merges cooked history. Backups made before the list could be edited still import and leave the list as it is.

## How to run it
Run these in this folder, in a terminal:
1. `npm install` (once, to download the pieces it needs)
2. `npm run dev` starts the app on port 5190. Open http://127.0.0.1:5190 in the browser.
3. `npm test` runs the automatic checks.
4. `npm run build` checks the code types and makes the finished site in `dist\`.

`public\_headers` sets the security headers (blocks outside scripts and framing) when the site is hosted on Cloudflare static assets. `npm run dev` and `vite preview` ignore it.

More notes: `docs\handoff.md`. Files: `src\logic.ts` holds the matching and shopping-list rules (used by the Pantry and Shopping pages).

## Photo credits
The 3 sample recipes use these photos (shrunk to 1200 px wide, location data removed). There is no credit line inside the app.
- Chicken fried rice: Wikimedia Commons, CC0, by Andy Li (Onthewings).
- Veggie omelette: Pexels, by Serdar Goksu. Pexels Licence, credit not required.
- Garlic butter pasta: Pexels, by adrian vieriu (printexstar). Pexels Licence, credit not required.
