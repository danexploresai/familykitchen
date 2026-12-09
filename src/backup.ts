// Export all recipes to one JSON file, and import them back.
// Import checks the whole file first. If anything is wrong it stops with a clear message
// and changes nothing.
import { isRecipe, saveRecipes, upgradeRecipe, type Recipe, type Result } from "./storage";

export const BACKUP_APP = "recipe-finder";
export const BACKUP_VERSION = 1;

// Turn recipes into the text of a backup file.
export function exportBackup(recipes: Recipe[]): string {
  return JSON.stringify({
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    recipes,
  });
}

// Check the text of a file and return its recipes, or a clear error. Saves nothing.
export function parseBackup(text: string): Result<Recipe[]> {
  if (text.trim() === "") return { ok: false, error: "That file is empty." };

  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: "That file is not a backup: it is not valid JSON." };
  }

  if (typeof data !== "object" || data === null || (data as Record<string, unknown>).app !== BACKUP_APP) {
    return { ok: false, error: "That file is not a Recipe finder backup." };
  }
  const file = data as Record<string, unknown>;
  if (file.version !== BACKUP_VERSION) {
    return { ok: false, error: `Unknown backup version (${String(file.version)}). This app reads version ${BACKUP_VERSION}.` };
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
  return { ok: true, value: items as Recipe[] };
}

// Check the file text, then save its recipes in one transaction (all or nothing).
// Recipes already saved are kept; one with the same id is replaced by the file's copy.
export async function importBackup(text: string): Promise<Result<number>> {
  const parsed = parseBackup(text);
  if (!parsed.ok) return parsed;
  return saveRecipes(parsed.value);
}
