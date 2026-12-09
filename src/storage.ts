// Saving recipes in the browser's IndexedDB (big enough for photos, unlike localStorage).
// Rules from patterns.md: every call is wrapped in try, damaged data is dropped on load,
// and a failure gives back a plain message the screen can show instead of crashing.
import { openDB, type IDBPDatabase } from "idb";
import type { Ingredient } from "./types";

export const DB_NAME = "recipe-finder";
export const STORE = "recipes";

// A saved recipe. The photo is a small JPEG saved as text (a "data URL"), or null when there is none.
// Text saves into IndexedDB and into a JSON file the same way.
export type Recipe = {
  id: string;
  title: string;
  photo: string | null;
  createdAt: number;
  ingredients: string[]; // ingredient ids, for example "olive-oil" (matching uses these)
  customIngredients: Ingredient[]; // ingredients Dan added that are not in the built-in list
  amounts: string; // free text such as "2 cups flour, 1 tsp salt" (shown, never matched)
  steps: string; // one step per line
  minutes: number | null; // total time, null when not given
  servings: number | null; // null when not given
  category: string; // for example "Dinner"
  sample: boolean; // true for the 3 starter recipes, which show a "Sample" label
  favorite?: boolean; // marked as a favorite; missing (old recipes and backups) counts as not a favorite
};

// Every storage function returns this: either it worked (with a value) or it gives a message.
export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

// Turn a browser error into a message a person can read.
// "save" (the default) says nothing was saved; "read" says what is shown may be out of date.
export function describeError(err: unknown, action: "save" | "read" = "save"): string {
  const name = err instanceof Error ? err.name : "";
  const tail = action === "read" ? "What is shown may be out of date." : "Nothing was saved.";
  if (name === "QuotaExceededError" && action === "save") {
    return "The browser's storage is full. Nothing was saved. Export a backup, then free some space.";
  }
  if (name === "SecurityError" || name === "InvalidStateError") {
    return `This browser is blocking saved data (private browsing is the usual cause). ${tail}`;
  }
  const detail = err instanceof Error ? err.message : String(err);
  return `Storage problem: ${detail}. ${tail}`;
}

// Recipes saved by the milestone 1 prototype only had id, title, photo and createdAt.
// Give a missing field its empty value so they still load. A field that is there but the wrong
// type is left alone, so isRecipe still rejects it.
export function upgradeRecipe(x: unknown): unknown {
  if (typeof x !== "object" || x === null) return x;
  const defaults: Record<string, unknown> = {
    ingredients: [], customIngredients: [], amounts: "", steps: "",
    minutes: null, servings: null, category: "", sample: false,
  };
  const r = { ...(x as Record<string, unknown>) };
  for (const key of Object.keys(defaults)) {
    if (!(key in r)) r[key] = defaults[key];
  }
  return r;
}

// A number or null (used for minutes and servings).
function numberOrNull(v: unknown): boolean {
  return v === null || (typeof v === "number" && Number.isFinite(v));
}

// Is this a well-formed ingredient (id, name, category all text)?
function isIngredient(x: unknown): x is Ingredient {
  if (typeof x !== "object" || x === null) return false;
  const i = x as Record<string, unknown>;
  return typeof i.id === "string" && i.id.length > 0 && typeof i.name === "string" && typeof i.category === "string";
}

// Is this value a well-formed recipe? Used on load and on import to drop or refuse bad entries.
export function isRecipe(x: unknown): x is Recipe {
  if (typeof x !== "object" || x === null) return false;
  const r = x as Record<string, unknown>;
  const photoOk =
    r.photo === null || (typeof r.photo === "string" && r.photo.startsWith("data:image/jpeg;base64,"));
  return (
    typeof r.id === "string" && r.id.length > 0 &&
    typeof r.title === "string" &&
    typeof r.createdAt === "number" && Number.isFinite(r.createdAt) &&
    photoOk &&
    Array.isArray(r.ingredients) && r.ingredients.every((i) => typeof i === "string" && i.length > 0) &&
    Array.isArray(r.customIngredients) && r.customIngredients.every(isIngredient) &&
    typeof r.amounts === "string" &&
    typeof r.steps === "string" &&
    numberOrNull(r.minutes) &&
    numberOrNull(r.servings) &&
    typeof r.category === "string" &&
    typeof r.sample === "boolean" &&
    (r.favorite === undefined || typeof r.favorite === "boolean")
  );
}

// Open the database. Throws if the browser has no IndexedDB or blocks it (callers catch).
async function openStore(): Promise<IDBPDatabase> {
  if (typeof indexedDB === "undefined" || indexedDB === null) {
    throw new Error("IndexedDB is not available in this browser");
  }
  return openDB(DB_NAME, 1, {
    upgrade(db) {
      // Runs once, the first time: make the box that holds recipes, keyed by id.
      db.createObjectStore(STORE, { keyPath: "id" });
    },
  });
}

// Save one or more recipes in ONE transaction: either all are saved or none are.
// A recipe with an id that already exists is replaced. (Import uses this too.)
export async function saveRecipes(recipes: Recipe[]): Promise<Result<number>> {
  // Check every recipe first. loadRecipes drops bad ones, so saving one would lose it silently.
  if (!recipes.every(isRecipe)) {
    return { ok: false, error: "One of the recipes is not valid (for example a broken photo). Nothing was saved." };
  }
  let db: IDBPDatabase | null = null;
  try {
    db = await openStore();
    const tx = db.transaction(STORE, "readwrite");
    try {
      for (const r of recipes) await tx.store.put(r);
    } catch (err) {
      // A write failed (for example storage full): cancel the whole transaction.
      try { tx.abort(); } catch { /* already finished */ }
      await tx.done.catch(() => {});
      throw err;
    }
    await tx.done;
    return { ok: true, value: recipes.length };
  } catch (err) {
    return { ok: false, error: describeError(err) };
  } finally {
    db?.close();
  }
}

// Read every saved recipe. Entries with the wrong shape are dropped and counted,
// so damaged data can never lock the app. Newest first.
export async function loadRecipes(): Promise<Result<{ recipes: Recipe[]; dropped: number }>> {
  let db: IDBPDatabase | null = null;
  try {
    db = await openStore();
    const all: unknown[] = await db.getAll(STORE);
    const recipes = all.map(upgradeRecipe).filter(isRecipe).sort((a, b) => b.createdAt - a.createdAt);
    return { ok: true, value: { recipes, dropped: all.length - recipes.length } };
  } catch (err) {
    return { ok: false, error: describeError(err, "read") };
  } finally {
    db?.close();
  }
}

// Delete one recipe by id.
export async function deleteRecipe(id: string): Promise<Result<void>> {
  let db: IDBPDatabase | null = null;
  try {
    db = await openStore();
    await db.delete(STORE, id);
    return { ok: true, value: undefined };
  } catch (err) {
    return { ok: false, error: describeError(err) };
  } finally {
    db?.close();
  }
}

// Delete every recipe (used by tests; the backup screen comes in milestone 7).
export async function clearRecipes(): Promise<Result<void>> {
  let db: IDBPDatabase | null = null;
  try {
    db = await openStore();
    await db.clear(STORE);
    return { ok: true, value: undefined };
  } catch (err) {
    return { ok: false, error: describeError(err) };
  } finally {
    db?.close();
  }
}
