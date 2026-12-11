
# Recipe finder: brief

_Date: 2026-12-08 (updated with shopping list). Confirmed by Dan: yes, 2026-12-08_

## What it is
A recipe website for Dan's own recipes. It looks like Food.com (big photo banners, black header, rows of recipe cards, one yellow button) and has a "what's in my pantry" finder like Supercook: tick the ingredients you have and it shows what you can cook. Look and function only are inspired by those sites. No copied text, photos, logos, code or ingredient lists. It also builds a short shopping list of the top 5 items to buy next, based on what is running low and what Dan cooks most.

## Where it's used
Laptop first. The layout also works on a phone-sized screen. Runs on Dan's computer in a browser, no internet needed once it is running. Phone access from outside the laptop (hosting) is not in v1.

## Must do
1. **Browse recipes.** Home page with a big banner recipe, rows of recipe cards (for example "Newest" and "Favorites"), and a recipe page with photo, ingredients and steps.
2. **Add, edit and delete my recipes** with a form: title, photo, ingredients, steps, time, servings, category. Everything is saved on this computer.
3. **Pantry finder.** Tick ingredients by category (vegetables, meat, dairy, baking and so on). It shows "You can make now" first, then "Missing 1 or 2 ingredients" with the missing items named. Salt, pepper and water are always assumed.
4. **Pantry is remembered** between visits, with a "Clear pantry" button. Each ticked item also has a one-tap "Running low" toggle (for example, 1 egg left = Running low).
5. **Shopping list for the next grocery run.** A "Shopping list" page shows the top 5 recommended items to buy. The list is built from items marked "Running low" first, then filled up from ingredients that are missing in "Missing 1 or 2" recipes. Items are ranked by a usage score: the number of saved recipes that use the item, plus the number of times Dan has cooked a recipe that uses it (see "I cooked this"). Each item shows its name only (no package sizes in v1). Ticking "Bought" on an item clears its Running low flag and ticks it in the pantry. The list is remembered between visits.
6. **Search and favorites.** Search recipes by name, and mark a recipe as a favorite.
7. **Backup.** An "Export recipes" button saves everything to one file, and "Import" restores it.
8. **"I cooked this" button** on each recipe page. It adds to that recipe's cooked count (with the date) so the shopping list favors what Dan really makes. It does not change the pantry by itself.

## Must not do
- Copy text, photos, logos, code, recipes or ingredient lists from Food.com, Supercook or anywhere else. Exception (Dan approved, 2026-12-09): the 3 sample photos are free-licence stock photos (CC0 and Pexels), credited in README.md.
- Use a recipe API or any outside service. Own recipes only.
- Show ads, require sign-in, or send anything off the computer.
- Put Dan's personal details on any page.

## Done means
Each line is checked in review by running the app.
- [ ] Home page shows a banner recipe and at least one row of recipe cards, in a black-header, yellow-button style.
- [ ] Adding a recipe through the form makes it appear on the home page and on its own recipe page.
- [ ] Editing a recipe changes it everywhere. Deleting asks "Are you sure?" and then removes it.
- [ ] Saving a recipe with no title or no ingredients is refused with a clear message, and nothing is saved.
- [ ] A recipe photo that is large (about 5 MB) still saves and shows, or is shrunk automatically.
- [ ] Ticking pantry ingredients lists recipes under "You can make now" only when every ingredient is ticked (salt, pepper and water excluded).
- [ ] Recipes missing exactly 1 or 2 ingredients appear under "Missing 1 or 2", naming the missing ingredients.
- [ ] Un-ticking an ingredient updates the results straight away.
- [ ] With an empty pantry, the page says "Tick what you have to see recipes" instead of an empty or broken list.
- [ ] With no recipes saved, home shows "No recipes yet" and an Add recipe button.
- [ ] Close the browser and reopen: recipes, favorites and the ticked pantry are still there.
- [ ] "Clear pantry" asks "Clear N ticked items?" and unticks everything only after Yes. Cancel keeps the ticks.
- [ ] Search finds a recipe by part of its name and says "No matches" when none.
- [ ] Export creates a file; deleting all recipes and importing that file brings them back.
- [ ] Importing a wrong or damaged file shows an error and leaves existing recipes unchanged.
- [ ] Layout is usable at laptop width and at 390 px wide (phone), with no sideways scrolling.
- [ ] Marking an item "Running low" puts it on the Shopping list; un-marking removes it.
- [ ] The Shopping list shows at most 5 items, highest usage score first (recipes using it plus times cooked), and the order changes when a recipe is added or "I cooked this" is pressed.
- [ ] With fewer than 5 Running low items, the list is filled from ingredients missing in "Missing 1 or 2" recipes, and the page says why each item is there.
- [ ] With nothing running low and no recipes close to makeable, the Shopping list says "Nothing to buy right now" instead of an empty or broken page.
- [ ] With no recipes saved, the Shopping list says "Add some recipes first".
- [ ] Ticking "Bought" removes the item from the list, clears Running low and leaves it ticked in the pantry.
- [ ] "I cooked this" raises the cooked count by 1 and shows the date; the count survives closing and reopening the browser.
- [ ] Unticking an item in the pantry also clears its Running low flag.
- [ ] The Shopping list and cooked counts survive close and reopen, and are included in Export and restored by Import.
- [ ] Real-world test passes (below).

## Real-world test
On the laptop, Dan adds 3 of his real recipes with photos, ticks the ingredients he has in the kitchen, and checks that the "can make now" and "missing 1 or 2" results match what he knows is true. He closes the browser, reopens it, and everything is still there. Only Dan can run this one, with his real recipes.
**Riskiest assumption:** The browser can store many recipes with photos on this computer without losing them. Photos are big, and basic browser storage is small, so the plan will use a larger browser store. If browser data gets cleared, recipes are lost, which is why Export/Import is in v1. If this proves unreliable, the fallback is a small local server that saves to files on disk.

## Assumptions
Choices Steve made without asking. Dan can change any of them.
- **Ingredients come from a pick list.** Each recipe's ingredients are chosen from a built-in list (original, grouped by category), with a way to add a new ingredient. This is what makes matching accurate ("garlic" is always "garlic").
- **Matching is by ingredient name only.** Amounts ("2 cups") are shown on the recipe but not used for matching.
- **Substitutes are not matched.** Butter will not count as margarine.
- **Starter content.** It ships with 3 sample recipes, clearly marked "Sample", that Dan can delete.
- **Name and logo are placeholders**, a simple text name that Dan can change later.
- **Stack:** chosen in the plan (likely plain web or Vite + React, whichever fits).
- **Photos** are shrunk automatically when saved so storage doesn't fill up.
- **Single user, no accounts.** Two browsers on the same computer have separate recipes (use Export/Import).
- **Shopping list rule is Steve's choice** (Dan chose "both combined" for the ranking): score = recipes using the item + times cooked. Candidates are Running low items first, then items missing from "Missing 1 or 2" recipes. Dan can change the rule.
- **No exact amounts.** The site only knows Have / Running low / Don't have. "1 dozen eggs" style buy sizes are left out (Dan chose names only).
- **Cooking does not use up the pantry.** Dan marks Running low himself.

## Open questions
None.

## Later (not in v1)
- Reaching it from his phone (needs hosting, which costs money or a public link, so Dan decides then).
- Meal planner.
- Ratings and reviews.
- Ingredient substitutions.
- Pantry "staples" the user sets (for example always assume olive oil).
- Buy sizes per item (for example eggs = 1 dozen).
- Exact pantry amounts with units.
- Cooking a recipe automatically lowers pantry amounts.

## Update 2026-12-09: edit pantry categories and items

_Confirmed by Dan: yes, 2026-12-09_

Two levels: category, then items (Dan). Built-in ones can be deleted too (Dan). Deleting something a recipe uses is blocked (Dan).

### Must do
1. Add and delete categories on the Pantry page.
2. Add and delete items inside a category, for example "Furikake" in Herbs and spices.
3. The recipe form's ingredient list shows the same categories and items.
4. "Bring back built-in items" brings back deleted built-ins and keeps what Dan added.
5. "Remove my added items" cleans up a messy pantry: the list goes back to the one the app came with.

### Done means
- [ ] Adding "Furikake" to Herbs and spices shows it on the Pantry page and in the recipe form, and it can be ticked.
- [ ] Adding a new category shows it, empty, with a way to add items to it.
- [ ] An empty name, or a name that already exists (ignoring capitals and extra spaces), is refused with a message.
- [ ] Deleting an item asks "Are you sure?", then removes it from the pantry, the recipe form and the shopping list.
- [ ] Deleting a category asks "Are you sure?", naming how many items go with it, then removes it and its items.
- [ ] Deleting an item, or a category holding an item, that a saved recipe uses is refused and names the recipes. Nothing changes.
- [ ] Salt, pepper and water cannot be deleted.
- [ ] "Remove my added items" asks "Are you sure?", saying how many added categories and items will be removed. It then brings back every built-in and removes the added ones, except those a saved recipe uses, which stay and are named. Ticks and Running low stay on every item that remains. No recipe changes. Cancel changes nothing.
- [ ] "Bring back built-in items" brings back deleted built-ins and keeps added categories, added items and ticks.
- [ ] All changes are still there after closing and reopening the browser.
- [ ] Export and Import include the changes. Older backup files still import. After an import, every ingredient a recipe uses is in the pantry list.
- [ ] Ingredients Dan already added through the recipe form are still there after the update.
- [ ] Usable at 390 px wide, with no sideways scrolling.
- [ ] Real-world test: on the laptop, with his existing recipes saved, Dan adds "Furikake", deletes one item he never uses, closes the browser and reopens it. Both changes held and no recipe changed. Only Dan can run this one.

### Riskiest assumption
The saved pantry and recipes in Dan's browser carry over to the new version without loss. Export a backup before updating.

### Assumptions
- Renaming and reordering are not included.
- New categories go at the bottom; new items go at the end of their category.

### Later
- Version 2 (Android, Google Play): see the section below. iPhone stays in Later: it needs a Mac or a build service and Apple's yearly fee.
- Rename and reorder categories and items.

---

# Version 2: Android app on Google Play

_Date: 2026-12-09. Confirmed by Dan: yes, 2026-12-09_

## What it is
Family Kitchen as a free Android app, published on Google Play. Same features, with everything stored on the phone.

## Where it's used
Android phones, with no internet needed. The website stays as it is.

## Must do
1. Every current feature works in the app.
2. Recipes and photos are saved on the phone.
3. Export and Import work on the phone, including bringing recipes over from the website.
4. Published on Google Play: free, no ads.

## Must not do
- No accounts, ads, tracking or sending recipes anywhere.
- No phone number or home address of Dan's in the app or the store listing.
- No signing keys or passwords in project files.

## Done means
- [ ] The app opens on Dan's Android phone in airplane mode and shows the home page.
- [ ] Adding a recipe with a photo from the camera or gallery works, and it is still there after closing the app and restarting the phone.
- [ ] Pantry, Shopping list, favorites, "I cooked this" and Edit pantry work as they do on the website.
- [ ] Export saves a backup file Dan can find or share. Import restores it. A website backup imports into the app.
- [ ] The Android back button goes to the previous screen, and leaves the app from the home page.
- [ ] Nothing is hidden behind the status bar or navigation buttons, and there is no sideways scrolling.
- [ ] The app has its own icon, splash screen and the name Family Kitchen.
- [ ] A privacy policy page is online and linked in the store listing.
- [ ] The release file (.aab) targets Android 16 (API 36) or higher.
- [ ] The store listing and "App content" forms are complete.
- [ ] 12 testers stay opted in for 14 days in a row, then production access is granted.
- [ ] The app can be installed from its public Google Play page.
- [ ] Real-world test (only Dan can run it): install from the Play testing link, import the website backup, cook from it for a week, then install an update. No recipe or photo is lost.

## Real-world test
Dan installs from Google Play on their own phone and imports their real recipes. The check is that they survive closing, restarting and updating the app.
**Riskiest assumption:** the existing web app works well inside an Android wrapper (Capacitor), especially photos, storage and backup files. If not, those parts need native code.

## Assumptions
- Capacitor wraps the existing code. No rewrite.
- Dan installs Android Studio and frees disk space first (12.7 GB free on 2026-12-09).
- Dan creates the Play developer account, pays the $25 fee, verifies identity, accepts Google's terms and presses every publish button. Steve prepares the text, images and form answers.
- Google shows a developer email publicly, so Dan uses a separate one made for the app.
- The privacy policy goes on the existing Cloudflare site. Dan uploads it.
- Android's automatic cloud backup is turned off. Export is the backup.
- Testers are 12 or more people Dan finds, each with an Android phone.

## Open questions
- None.
