// Saving recipes in the browser's IndexedDB (big enough for photos, unlike localStorage).
// Rules from patterns.md: every call is wrapped in try, damaged data is dropped on load,
// and a failure gives back a plain message the screen can show instead of crashing.
import { openDB, type IDBPDatabase } from "idb";

export const DB_NAME = "recipe-finder";
export const STORE = "recipes";

// A recipe for the prototype. The photo is a small JPEG saved as text (a "data URL"),
// or null when there is no photo. Text saves into IndexedDB and into a JSON file the same way.
export type Recipe = {
  id: string;
  title: string;
  photo: string | null;
  createdAt: number;
};

// Every storage function returns this: either it worked (with a value) or it gives a message.
export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

// Turn a browser error into a message a person can read.
export function describeError(err: unknown): string {
  const name = err instanceof Error ? err.name : "";
  if (name === "QuotaExceededError") {
    return "The browser's storage is full. Nothing was saved. Export a backup, then free some space.";
  }
  if (name === "SecurityError" || name === "InvalidStateError") {
    return "This browser is blocking saved data (private browsing is the usual cause). Nothing was saved.";
  }
  const detail = err instanceof Error ? err.message : String(err);
  return `Storage problem: ${detail}. Nothing was saved.`;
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
    photoOk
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
    const recipes = all.filter(isRecipe).sort((a, b) => b.createdAt - a.createdAt);
    return { ok: true, value: { recipes, dropped: all.length - recipes.length } };
  } catch (err) {
    return { ok: false, error: describeError(err) };
  } finally {
    db?.close();
  }
}

// Delete every recipe (the prototype's Clear button).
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
