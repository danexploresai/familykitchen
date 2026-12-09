// Logic for the home page: search, favorites and the rows. Plain functions (no React), so Vitest can test them.
import { loadRecipes, saveRecipes, type Recipe, type Result } from "./storage";

// Is this recipe a favorite? A recipe saved before favorites existed has no field: not a favorite.
export function isFavorite(recipe: Recipe): boolean {
  return recipe.favorite === true;
}

// Recipes whose title contains the typed text (any part, any upper/lower case). Blank text matches all.
export function filterRecipes(recipes: Recipe[], query: string): Recipe[] {
  const q = query.trim().toLowerCase();
  if (q === "") return recipes;
  return recipes.filter((r) => r.title.toLowerCase().includes(q));
}

// Newest first (by created time). Returns a new list.
export function newestFirst(recipes: Recipe[]): Recipe[] {
  return [...recipes].sort((a, b) => b.createdAt - a.createdAt);
}

// Only the favorites, newest first.
export function favoritesOf(recipes: Recipe[]): Recipe[] {
  return newestFirst(recipes.filter(isFavorite));
}

// A copy of the recipe with the favorite mark flipped.
export function toggledFavorite(recipe: Recipe): Recipe {
  return { ...recipe, favorite: !isFavorite(recipe) };
}

// Flip one recipe's favorite mark and save it. It re-reads the saved recipe first, so a change made in
// another tab is not overwritten, and it saves with the same saveRecipes as every other edit.
// Returns the saved recipe, or a message (and saves nothing) if the recipe is gone or storage fails.
export async function toggleFavoriteSaved(id: string): Promise<Result<Recipe>> {
  const loaded = await loadRecipes();
  if (!loaded.ok) return loaded;
  const current = loaded.value.recipes.find((r) => r.id === id);
  if (!current) return { ok: false, error: "That recipe was not found. It may have been deleted." };
  const updated = toggledFavorite(current);
  const saved = await saveRecipes([updated]);
  if (!saved.ok) return saved;
  return { ok: true, value: updated };
}
