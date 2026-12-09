// The catalog: Dan's changes to the ingredient list (added and deleted categories and items).
// Plain functions, no React, so Vitest can check them. Only the differences from the built-in list are saved.
// None of the functions change what they are given; they return a new Catalog.
import { INGREDIENTS, isAssumed } from "./ingredients";
import { browserStorage, type KeyValueStorage, type Pantry, type PantryStore } from "./pantryStore";
import type { Catalog, CatalogRecipe, CatalogResult, CategoryGroup, FormAddResult, Ingredient, ResetResult } from "./types";
import { CUSTOM_CATEGORY, slugify } from "./validation";

export { forgetItems } from "./pantryStore";

export const CATALOG_KEY = "recipe-finder-catalog";
export const MAX_NAME = 60;
export const MAX_ID = 200; // the same limit the pantry uses
export const MAX_ITEMS = 2000;
export const MAX_CATEGORIES = 200;
export const MAX_TEXT = 1_000_000; // saved text longer than this is not ours

const BUILT_IN_IDS = new Set(INGREDIENTS.map((i) => i.id));
const BUILT_IN_CATEGORIES = [...new Set(INGREDIENTS.map((i) => i.category))];

export function emptyCatalog(): Catalog {
  return { deleted: [], deletedCategories: [], categories: [], items: [] };
}

// ---- Names ----

// "  Rice   vinegar " -> "Rice vinegar".
function cleanName(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

// Two names are "the same" when these match (capitals and extra spaces ignored).
function nameKey(name: string): string {
  return cleanName(name).normalize("NFC").toLowerCase();
}

// A message when a typed name can't be used, otherwise undefined.
function checkName(clean: string): string | undefined {
  if (clean === "") return "Type a name first.";
  if (clean.length > MAX_NAME) return `That name is too long (${MAX_NAME} letters at most).`;
  const id = slugify(clean);
  if (id === "") return "The name needs at least one letter or number.";
  if (id.length > MAX_ID) return "That name is too long.";
  return undefined;
}

// ---- The list ----

// Every ingredient a saved recipe uses, by id. Name and category come from the recipe if it has them.
function usedByRecipes(recipes: CatalogRecipe[]): Map<string, Ingredient> {
  const known = new Map<string, Ingredient>();
  for (const r of recipes) for (const i of r.customIngredients) if (!known.has(i.id)) known.set(i.id, i);
  const used = new Map<string, Ingredient>();
  for (const r of recipes) {
    for (const id of r.ingredients) {
      used.set(id, known.get(id) ?? { id, name: id, category: CUSTOM_CATEGORY });
    }
  }
  return used;
}

// The list as shown, grouped. Built-in categories first, then any that only a recipe brings,
// then the ones Dan added. Inside a category: built-ins, recipe-only items, then added items.
export function groupedCatalog(catalog: Catalog, recipes: CatalogRecipe[]): CategoryGroup[] {
  const deleted = new Set(catalog.deleted);
  const added = new Map<string, Ingredient>(catalog.items.map((i) => [i.id, i]));

  // 1. Built-ins that are not deleted. Salt, pepper and water are always there.
  //    An added item with the same id means Dan put it somewhere else, so it replaces the built-in.
  const builtIn = INGREDIENTS.filter((i) => isAssumed(i.id) || (!added.has(i.id) && !deleted.has(i.id)));
  const shownIds = new Set(builtIn.map((i) => i.id));

  // 2. Ingredients a recipe uses that are not listed yet (a deleted built-in comes back as itself).
  const fromRecipes: Ingredient[] = [];
  for (const [id, fallback] of usedByRecipes(recipes)) {
    if (shownIds.has(id) || added.has(id)) continue;
    fromRecipes.push(INGREDIENTS.find((i) => i.id === id) ?? fallback);
  }

  // 3. Make the categories in order, then drop the items into them.
  const groups = new Map<string, CategoryGroup>();
  const group = (category: string): CategoryGroup => {
    const key = nameKey(category);
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { category, items: [] }));
    return g;
  };
  const deletedCategories = new Set(catalog.deletedCategories);
  for (const c of BUILT_IN_CATEGORIES) if (!deletedCategories.has(c)) group(c);
  const addedKeys = new Set(catalog.categories.map(nameKey));
  for (const i of [...builtIn, ...fromRecipes]) if (!addedKeys.has(nameKey(i.category))) group(i.category);
  for (const c of catalog.categories) group(c);
  for (const i of [...builtIn, ...fromRecipes, ...added.values()]) group(i.category).items.push(i);
  return [...groups.values()];
}

// The same list, flat.
export function effectiveIngredients(catalog: Catalog, recipes: CatalogRecipe[]): Ingredient[] {
  return groupedCatalog(catalog, recipes).flatMap((g) => g.items);
}

function findGroup(groups: CategoryGroup[], name: string): CategoryGroup | undefined {
  const key = nameKey(name);
  return groups.find((g) => nameKey(g.category) === key);
}

// How many items a category holds (for the "Are you sure?" question).
export function categoryItemCount(catalog: Catalog, recipes: CatalogRecipe[], category: string): number {
  return findGroup(groupedCatalog(catalog, recipes), category)?.items.length ?? 0;
}

// ---- Adding ----

export function addCategory(catalog: Catalog, recipes: CatalogRecipe[], name: string): CatalogResult {
  const clean = cleanName(name);
  const problem = checkName(clean);
  if (problem) return { ok: false, error: problem };
  const existing = findGroup(groupedCatalog(catalog, recipes), clean);
  if (existing) return { ok: false, error: `There is already a category called "${existing.category}".` };

  // The name of a deleted built-in category: bring that category back (empty) instead of making a twin.
  const builtIn = BUILT_IN_CATEGORIES.find((c) => nameKey(c) === nameKey(clean));
  if (builtIn) {
    const deletedCategories = catalog.deletedCategories.filter((c) => c !== builtIn);
    return { ok: true, catalog: { ...catalog, deletedCategories }, removedIds: [] };
  }
  if (catalog.categories.length >= MAX_CATEGORIES) return { ok: false, error: "There are too many categories." };
  return { ok: true, catalog: { ...catalog, categories: [...catalog.categories, clean] }, removedIds: [] };
}

export function addItem(catalog: Catalog, recipes: CatalogRecipe[], category: string, name: string): CatalogResult {
  const clean = cleanName(name);
  const problem = checkName(clean);
  if (problem) return { ok: false, error: problem };
  const groups = groupedCatalog(catalog, recipes);
  const target = findGroup(groups, category);
  if (!target) return { ok: false, error: "That category is no longer there." };
  // Only a category that came from an imported recipe can be this long.
  if (target.category.length > MAX_NAME) return { ok: false, error: "That category's name is too long to add to." };

  // Refuse a name (or an id) that is already in the list.
  const id = slugify(clean);
  const same = (i: Ingredient) => i.id === id || nameKey(i.name) === nameKey(clean);
  const existing = groups.flatMap((g) => g.items).find(same);
  if (existing) return { ok: false, error: `"${existing.name}" is already in ${existing.category}.` };
  if (catalog.items.length >= MAX_ITEMS) return { ok: false, error: "There are too many added items." };

  // A deleted built-in is brought back under its own id, so there are never two of it.
  const builtIn = INGREDIENTS.find(same);
  if (builtIn) {
    const items = catalog.items.filter((i) => i.id !== builtIn.id);
    if (nameKey(builtIn.category) === nameKey(target.category)) {
      const deleted = catalog.deleted.filter((x) => x !== builtIn.id);
      return { ok: true, catalog: { ...catalog, deleted, items }, removedIds: [] };
    }
    // Asked for in another category: keep it there.
    items.push({ id: builtIn.id, name: builtIn.name, category: target.category });
    return { ok: true, catalog: { ...catalog, items }, removedIds: [] };
  }
  const item = { id, name: clean, category: target.category };
  return { ok: true, catalog: { ...catalog, items: [...catalog.items, item] }, removedIds: [] };
}

// "Add new ingredient" in the recipe form. A name that is already listed is simply picked.
// A deleted built-in goes back to its own category; anything new goes to "My ingredients".
export function addFromForm(catalog: Catalog, recipes: CatalogRecipe[], name: string): FormAddResult {
  const clean = cleanName(name);
  const problem = checkName(clean);
  if (problem) return { ok: false, error: problem };
  const id = slugify(clean);
  const same = (i: Ingredient) => i.id === id || nameKey(i.name) === nameKey(clean);
  const listed = effectiveIngredients(catalog, recipes).find(same);
  if (listed) return { ok: true, catalog, ingredient: listed, isNew: false };

  const category = INGREDIENTS.find(same)?.category ?? CUSTOM_CATEGORY;
  // Make the category first if it is not there (this fails harmlessly when it already is).
  const withCategory = addCategory(catalog, recipes, category);
  const added = addItem(withCategory.ok ? withCategory.catalog : catalog, recipes, category, clean);
  if (!added.ok) return added;
  const ingredient = effectiveIngredients(added.catalog, recipes).find(same)!;
  return { ok: true, catalog: added.catalog, ingredient, isNew: true };
}

// Ingredients that live only inside saved recipes (added before the ingredient list could be edited)
// are copied into the list, so they stay when no recipe uses them any more. Only ones a recipe really
// uses are copied: Dan can only delete unused ones, so this never brings back something he deleted.
// Returns the same catalog when there is nothing to copy.
export function absorbRecipeItems(catalog: Catalog, recipes: CatalogRecipe[]): Catalog {
  const have = new Set([...BUILT_IN_IDS, ...catalog.items.map((i) => i.id)]);
  const listed = new Set([...BUILT_IN_CATEGORIES, ...catalog.categories].map(nameKey));
  const items: Ingredient[] = [];
  const categories: string[] = [];
  for (const r of recipes) {
    const uses = new Set(r.ingredients);
    for (const { id, name, category } of r.customIngredients) {
      // Skip anything the saved list would refuse (see parseCatalog).
      if (!uses.has(id) || have.has(id) || !isItem({ id, name, category })) continue;
      if (catalog.items.length + items.length >= MAX_ITEMS) break;
      have.add(id);
      items.push({ id, name, category });
      if (!listed.has(nameKey(category)) && catalog.categories.length + categories.length < MAX_CATEGORIES) {
        listed.add(nameKey(category));
        categories.push(category);
      }
    }
  }
  if (items.length === 0) return catalog;
  // These categories go before Dan's own, which is where the screen already showed them.
  return { ...catalog, categories: [...categories, ...catalog.categories], items: [...catalog.items, ...items] };
}

// When items are removed, drop their ticks too. Not when the list change can't be saved: the item
// will be back next time, and should still be ticked then.
export function forgetIfSaved(catalog: CatalogStore, pantry: PantryStore, ids: string[]): Pantry {
  return catalog.isMemoryOnly() ? pantry.get() : pantry.forget(ids);
}

// ---- Deleting ----

// The reason these items can't be deleted, or undefined when they can.
function refuseDelete(items: Ingredient[], recipes: CatalogRecipe[], what: string): CatalogResult | undefined {
  const assumed = items.filter((i) => isAssumed(i.id));
  if (assumed.length > 0) {
    const names = assumed.map((i) => i.name).join(", ");
    return { ok: false, error: `Can't delete ${what}. Always kept, because recipes assume you have them: ${names}.` };
  }
  const ids = new Set(items.map((i) => i.id));
  const recipeNames = recipes.filter((r) => r.ingredients.some((id) => ids.has(id))).map((r) => r.title);
  if (recipeNames.length > 0) {
    const list = recipeNames.map((n) => `"${n}"`).join(", ");
    return { ok: false, error: `Can't delete ${what}: used in ${list}.`, recipeNames };
  }
  return undefined;
}

// Take these ids out of the added items and mark the built-in ones deleted.
function removeItems(catalog: Catalog, ids: string[]): Catalog {
  const gone = new Set(ids);
  const deleted = new Set([...catalog.deleted, ...ids.filter((id) => BUILT_IN_IDS.has(id))]);
  return { ...catalog, deleted: [...deleted], items: catalog.items.filter((i) => !gone.has(i.id)) };
}

export function deleteItem(catalog: Catalog, recipes: CatalogRecipe[], id: string): CatalogResult {
  const item = effectiveIngredients(catalog, recipes).find((i) => i.id === id);
  if (!item) return { ok: false, error: "That item is no longer there." };
  return (
    refuseDelete([item], recipes, item.name) ?? { ok: true, catalog: removeItems(catalog, [id]), removedIds: [id] }
  );
}

export function deleteCategory(catalog: Catalog, recipes: CatalogRecipe[], name: string): CatalogResult {
  const group = findGroup(groupedCatalog(catalog, recipes), name);
  if (!group) return { ok: false, error: "That category is no longer there." };
  const refused = refuseDelete(group.items, recipes, group.category);
  if (refused) return refused;

  const ids = group.items.map((i) => i.id);
  const next = removeItems(catalog, ids);
  const key = nameKey(group.category);
  const builtIn = BUILT_IN_CATEGORIES.find((c) => nameKey(c) === key);
  return {
    ok: true,
    removedIds: ids,
    catalog: {
      ...next,
      categories: next.categories.filter((c) => nameKey(c) !== key),
      deletedCategories: builtIn ? [...new Set([...next.deletedCategories, builtIn])] : next.deletedCategories,
    },
  };
}

// ---- Restore and reset ----

// Bring back every deleted built-in (one that was moved goes home). Added things stay.
export function restoreDefaults(catalog: Catalog): Catalog {
  const items = catalog.items.filter((i) => !BUILT_IN_IDS.has(i.id));
  return { ...catalog, deleted: [], deletedCategories: [], items };
}

// Back to the list the app came with, except added things a saved recipe uses.
// This only works out the answer; nothing is saved here, so it also serves the "Are you sure?" question.
export function resetToDefault(catalog: Catalog, recipes: CatalogRecipe[]): ResetResult {
  const used = usedByRecipes(recipes);
  const items = catalog.items.filter((i) => used.has(i.id) && !BUILT_IN_IDS.has(i.id));
  // An added category stays if anything not built in is still in it, including recipe-only ingredients.
  const stillAdded = effectiveIngredients({ ...emptyCatalog(), items }, recipes).filter((i) => !BUILT_IN_IDS.has(i.id));
  const keptKeys = new Set(stillAdded.map((i) => nameKey(i.category)));
  const categories = catalog.categories.filter((c) => keptKeys.has(nameKey(c)));
  const next: Catalog = { ...emptyCatalog(), items, categories };

  const after = effectiveIngredients(next, recipes);
  const afterIds = new Set(after.map((i) => i.id));
  const removedIds = effectiveIngredients(catalog, recipes).filter((i) => !afterIds.has(i.id)).map((i) => i.id);
  return {
    catalog: next,
    removedIds,
    removedItemCount: removedIds.length,
    removedCategoryCount: catalog.categories.length - categories.length,
    keptItemNames: after.filter((i) => !BUILT_IN_IDS.has(i.id)).map((i) => i.name),
    keptCategoryNames: categories,
  };
}

// ---- Saving ----

// A list of at most "max" entries that all pass the test.
function isList(x: unknown, max: number, ok: (v: unknown) => boolean): boolean {
  return Array.isArray(x) && x.length <= max && x.every(ok);
}

function isText(x: unknown, max: number): boolean {
  return typeof x === "string" && x.trim() !== "" && x.length <= max;
}

function isItem(x: unknown): boolean {
  if (typeof x !== "object" || x === null) return false;
  const i = x as Record<string, unknown>;
  return isText(i.id, MAX_ID) && isText(i.name, MAX_NAME) && isText(i.category, MAX_NAME);
}

// Check saved (or imported) data. All of it must be right, otherwise null: this app only writes good data.
export function parseCatalog(raw: unknown): Catalog | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const ok =
    isList(o.deleted, MAX_ITEMS, (x) => isText(x, MAX_ID)) &&
    isList(o.deletedCategories, MAX_CATEGORIES, (x) => isText(x, MAX_NAME)) &&
    isList(o.categories, MAX_CATEGORIES, (x) => isText(x, MAX_NAME)) &&
    isList(o.items, MAX_ITEMS, isItem);
  if (!ok) return null;
  const c = o as Catalog;
  // Copy only the fields we know. Salt, pepper and water can't be deleted or moved, whatever was saved.
  return {
    deleted: c.deleted.filter((id) => !isAssumed(id)),
    deletedCategories: [...c.deletedCategories],
    categories: [...c.categories],
    items: c.items.filter((i) => !isAssumed(i.id)).map(({ id, name, category }) => ({ id, name, category })),
  };
}

export type CatalogStatus = "ok" | "blocked" | "damaged";

// Read the saved catalog. Never throws and never writes. Anything wrong gives the built-in list.
export function loadCatalog(storage: KeyValueStorage | null): { catalog: Catalog; status: CatalogStatus } {
  if (!storage) return { catalog: emptyCatalog(), status: "blocked" };
  let text: string | null;
  try {
    text = storage.getItem(CATALOG_KEY);
  } catch {
    return { catalog: emptyCatalog(), status: "blocked" };
  }
  if (text === null) return { catalog: emptyCatalog(), status: "ok" };
  let catalog: Catalog | null = null;
  if (text.length <= MAX_TEXT) {
    try {
      catalog = parseCatalog(JSON.parse(text));
    } catch {
      catalog = null; // not valid JSON
    }
  }
  return catalog ? { catalog, status: "ok" } : { catalog: emptyCatalog(), status: "damaged" };
}

// Save the catalog. Returns false when saving failed (blocked or full).
export function saveCatalog(storage: KeyValueStorage | null, c: Catalog): boolean {
  if (!storage) return false;
  try {
    const text = JSON.stringify(c);
    if (text.length > MAX_TEXT) return false; // it would be refused on the next read
    storage.setItem(CATALOG_KEY, text);
    return true;
  } catch {
    return false;
  }
}

// Holds the current catalog for the screen, the same way the pantry store does.
// When the saved data is damaged or storage is blocked or full, changes stay in memory only,
// so what is saved is never overwritten.
export function createCatalogStore(storage: KeyValueStorage | null) {
  const first = loadCatalog(storage);
  let current = first.catalog;
  let status: CatalogStatus = first.status;
  let saveFailed = false;

  // Re-read before a change, in case another open tab changed it.
  function refresh(): Catalog {
    if (status === "ok" && !saveFailed) {
      const latest = loadCatalog(storage);
      status = latest.status;
      if (status === "ok") current = latest.catalog;
    }
    return current;
  }

  function keep(next: Catalog): void {
    current = next;
    // After one failed save we stop writing: our copy may be missing another tab's changes.
    if (status === "ok" && !saveFailed && !saveCatalog(storage, next)) saveFailed = true;
  }

  // Run an add or delete; save only when it was accepted.
  function change(op: (c: Catalog) => CatalogResult): CatalogResult {
    const result = op(refresh());
    if (result.ok) keep(result.catalog);
    return result;
  }

  return {
    addFromForm: (recipes: CatalogRecipe[], name: string): FormAddResult => {
      const result = addFromForm(refresh(), recipes, name);
      if (result.ok && result.isNew) keep(result.catalog);
      return result;
    },
    get: (): Catalog => current,
    // Import: put a whole (already checked) catalog in place of the current one.
    replace: (next: Catalog): void => {
      refresh();
      keep(next);
    },
    // Called with freshly read recipes. Saves only when something was copied.
    absorb: (recipes: CatalogRecipe[]): void => {
      const before = refresh();
      const next = absorbRecipeItems(before, recipes);
      if (next !== before) keep(next);
    },
    status: (): CatalogStatus => status,
    // True when changes are not being remembered.
    isMemoryOnly: (): boolean => status !== "ok" || saveFailed,
    refresh,
    addCategory: (recipes: CatalogRecipe[], name: string) => change((c) => addCategory(c, recipes, name)),
    addItem: (recipes: CatalogRecipe[], category: string, name: string) =>
      change((c) => addItem(c, recipes, category, name)),
    deleteItem: (recipes: CatalogRecipe[], id: string) => change((c) => deleteItem(c, recipes, id)),
    deleteCategory: (recipes: CatalogRecipe[], name: string) => change((c) => deleteCategory(c, recipes, name)),
    restoreDefaults: (): Catalog => {
      keep(restoreDefaults(refresh()));
      return current;
    },
    resetToDefault: (recipes: CatalogRecipe[]): ResetResult => {
      const result = resetToDefault(refresh(), recipes);
      keep(result.catalog);
      return result;
    },
  };
}

export type CatalogStore = ReturnType<typeof createCatalogStore>;

// One store for the whole session, made on first use.
let shared: CatalogStore | null = null;
export function sharedCatalogStore(): CatalogStore {
  if (!shared) shared = createCatalogStore(browserStorage());
  return shared;
}
