// Export everything to one JSON file, and import it back.
// The file holds: recipes (with photos and favorites, from IndexedDB), the pantry (ticks and Running low),
// the changes to the ingredient list (catalog), and the cooked history. The shopping list is worked out from those three, so it has nothing of its own to save.
//
// Import rules (decided in milestone 7):
// - The whole file is checked first. If anything is wrong, NOTHING is changed.
// - Recipes: merged by id. A recipe in the file replaces the saved one with the same id; other saved recipes stay.
// - Pantry: the file's pantry REPLACES the saved pantry (it is one set of ticks, so a restore means "as it was").
// - Cooked: merged by recipe id. The file's count and date win for recipes in the file; others keep their history.
// - Catalog (version 3): the file's catalog REPLACES the saved one, like the pantry. Damaged or oversized
//   catalog data refuses the file. A damaged saved catalog is never overwritten.
// - Version 1 and 2 files leave the catalog as it is (version 1 also leaves pantry and cooked).
// - Cooked counts must be whole numbers, 0 or more. A negative, fractional or non-number count refuses the file.
//   A count above MAX_COOKED is cut down to MAX_COOKED. A count of 0 is dropped (same as a recipe never cooked).
import { MAX_TEXT, parseCatalog, type CatalogStore } from "./catalogStore";
import { localDate, sanitizeCooked, type Cooked, type CookedStore } from "./cookedStore";
import { sanitizePantry, type Pantry, type PantryStore } from "./pantryStore";
import { isRecipe, saveRecipes, upgradeRecipe, type Recipe, type Result } from "./storage";
import type { Catalog } from "./types";

export const BACKUP_APP = "recipe-finder";
export const BACKUP_VERSION = 3; // 2 = adds pantry and cooked, 3 = adds the catalog
const OLDEST_READABLE_VERSION = 1;

// What a checked file holds. pantry / cooked / catalog are null when the file has none (old files).
export type ParsedBackup = { recipes: Recipe[]; pantry: Pantry | null; cooked: Cooked | null; catalog: Catalog | null };

// The download name, using the local date (not UTC, which can be tomorrow in the evening).
export function backupFileName(now: Date = new Date()): string {
  return `family-kitchen-backup-${localDate(now)}.json`;
}

// "1 recipe", "2 recipes".
export function countWord(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

// What an import did, for the on-page message.
export type ImportSummary = {
  recipes: number;
  pantryRestored: boolean;
  catalogRestored?: true; // the ingredient list came from the file
  cookedEntries: number;
  localSaved: boolean; // false if the pantry / list / cooked could not be written to this browser's storage
};

// Turn everything into the text of a backup file. The other parts are optional (tests, old callers).
export function exportBackup(recipes: Recipe[], pantry?: Pantry, cooked?: Cooked, catalog?: Catalog): string {
  return JSON.stringify({
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    recipes,
    ...(pantry ? { pantry } : {}),
    ...(cooked ? { cooked } : {}),
    ...(catalog ? { catalog } : {}),
  });
}

const isPlainObject = (x: unknown): x is Record<string, unknown> =>
  typeof x === "object" && x !== null && !Array.isArray(x);

// Check the pantry part of a file. Returns a safe Pantry, or an error text.
function checkPantry(x: unknown): Pantry | string {
  if (!isPlainObject(x) || !Array.isArray(x.have)) return "The pantry in the file is damaged. Nothing was imported.";
  const listOk = (l: unknown) => Array.isArray(l) && l.every((v) => typeof v === "string");
  if (!listOk(x.have) || (x.low !== undefined && !listOk(x.low))) {
    return "The pantry in the file is damaged. Nothing was imported.";
  }
  return sanitizePantry(x); // removes repeats and keeps Running low only on ticked items
}

// Check the cooked part of a file. Returns a safe Cooked, or an error text.
function checkCooked(x: unknown): Cooked | string {
  const bad = "The cooked history in the file is damaged. Nothing was imported.";
  if (!isPlainObject(x) || !isPlainObject(x.counts)) return bad;
  if (x.last !== undefined && !isPlainObject(x.last)) return bad;
  for (const value of Object.values(x.counts)) {
    // Must be a whole number, 0 or more. (Too big is allowed: sanitizeCooked cuts it to MAX_COOKED.)
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0) return bad;
  }
  for (const value of Object.values(x.last ?? {})) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return bad;
  }
  return sanitizeCooked(x);
}

// Check the text of a file and return what is in it, or a clear error. Saves nothing.
export function parseBackup(text: string): Result<ParsedBackup> {
  if (text.trim() === "") return { ok: false, error: "That file is empty." };

  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: "That file is not a backup: it is not valid JSON." };
  }

  if (!isPlainObject(data) || data.app !== BACKUP_APP) {
    return { ok: false, error: "That file is not a Family Kitchen backup." };
  }
  const file = data;
  if (typeof file.version !== "number" || !Number.isInteger(file.version) || file.version < OLDEST_READABLE_VERSION || file.version > BACKUP_VERSION) {
    return { ok: false, error: `Unknown backup version (${String(file.version)}). This app reads versions ${OLDEST_READABLE_VERSION} to ${BACKUP_VERSION}.` };
  }
  if (!Array.isArray(file.recipes)) {
    return { ok: false, error: "The backup has no recipe list." };
  }
  // Refuse the whole file if any recipe is damaged, so a half-good import never happens.
  // Old backups (milestone 1) lack the newer fields: fill them in first, then check.
  const items: unknown[] = file.recipes.map(upgradeRecipe);
  const bad = items.findIndex((r) => !isRecipe(r));
  if (bad !== -1) {
    return { ok: false, error: `Recipe number ${bad + 1} in the file is damaged. Nothing was imported.` };
  }
  const ids = new Set(items.map((r) => (r as Recipe).id));
  if (ids.size !== items.length) {
    return { ok: false, error: "The backup lists the same recipe twice. Nothing was imported." };
  }

  // Pantry and cooked: version 2 and later. Catalog: version 3. A missing part is fine; a damaged part refuses the file.
  let pantry: Pantry | null = null;
  let cooked: Cooked | null = null;
  if (file.version >= 2) {
    if (file.pantry !== undefined) {
      const p = checkPantry(file.pantry);
      if (typeof p === "string") return { ok: false, error: p };
      pantry = p;
    }
    if (file.cooked !== undefined) {
      const c = checkCooked(file.cooked);
      if (typeof c === "string") return { ok: false, error: c };
      cooked = c;
    }
  }
  let catalog: Catalog | null = null;
  if (file.version >= 3 && file.catalog !== undefined) {
    catalog = parseCatalog(file.catalog);
    if (!catalog || JSON.stringify(catalog).length > MAX_TEXT) {
      return { ok: false, error: "The ingredient list in the file is damaged or too big. Nothing was imported." };
    }
  }
  return { ok: true, value: { recipes: items as Recipe[], pantry, cooked, catalog } };
}

// Check the file text, then restore it. Order matters:
// 1. check everything (nothing saved if wrong); 2. save the recipes in one transaction (all or nothing);
// 3. only after that, write the catalog, pantry and cooked history. If step 2 fails, nothing at all has changed.
// If step 3 cannot write (storage blocked or catalog damaged), localSaved is false and the page shows its usual warning.
export async function importBackup(
  text: string,
  stores: { pantry: PantryStore; cooked: CookedStore; catalog?: CatalogStore } | null = null,
): Promise<Result<ImportSummary>> {
  const parsed = parseBackup(text);
  if (!parsed.ok) return parsed;
  const { recipes, pantry, cooked, catalog } = parsed.value;

  const saved = await saveRecipes(recipes);
  if (!saved.ok) return saved;

  let localSaved = true;
  let catalogRestored = false;
  if (stores) {
    if (catalog && stores.catalog) {
      stores.catalog.replace(catalog);
      catalogRestored = true;
      if (stores.catalog.isMemoryOnly()) localSaved = false;
    }
    if (pantry) {
      stores.pantry.replace(pantry);
      if (stores.pantry.isMemoryOnly()) localSaved = false;
    }
    if (cooked) {
      stores.cooked.merge(cooked);
      if (stores.cooked.isMemoryOnly()) localSaved = false;
    }
  }
  return {
    ok: true,
    value: {
      recipes: saved.value,
      pantryRestored: pantry !== null && stores !== null,
      ...(catalogRestored ? { catalogRestored: true as const } : {}),
      cookedEntries: cooked && stores ? Object.keys(cooked.counts).length : 0,
      localSaved,
    },
  };
}

// The on-page sentence after a good import, with correct singular and plural wording.
export function importMessage(v: ImportSummary): string {
  const parts = [countWord(v.recipes, "recipe", "recipes")];
  if (v.pantryRestored) parts.push("the pantry");
  if (v.catalogRestored) parts.push("the ingredient list");
  if (v.cookedEntries > 0) parts.push(`cooked history for ${countWord(v.cookedEntries, "recipe", "recipes")}`);
  return `Imported ${parts.join(", ")}.` + (v.localSaved ? "" : " The pantry, ingredient list or cooked history could not be saved in this browser, so it will be forgotten when you close the page.");
}
