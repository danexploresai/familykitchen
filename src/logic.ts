// The "brain": pure functions with no React and no browser code, so Vitest can check them.
// Matching is by ingredient id only. Salt, pepper and water are assumed. No amounts, no substitutes.
import { ingredientName, isAssumed } from "./ingredients";
import type {
  CookedCounts, Ingredient, MatchableRecipe, NearMatch, PantryResults, ShoppingItem, ShoppingList,
} from "./types";

// How many items the shopping list shows.
export const SHOPPING_LIMIT = 5;

// The ingredients a recipe really needs: no repeats, and no assumed items.
function neededIds(recipe: MatchableRecipe): string[] {
  return [...new Set(recipe.ingredients)].filter((id) => !isAssumed(id));
}

// Which of a recipe's needed ingredients are not in the pantry (in the recipe's own order).
export function missingIds(recipe: MatchableRecipe, have: string[]): string[] {
  const haveSet = new Set(have);
  return neededIds(recipe).filter((id) => !haveSet.has(id));
}

// Sort the pantry results. Recipes keep their given order, near matches go fewest-missing first.
// With an empty pantry both lists are empty (the screen shows "Tick what you have to see recipes").
export function matchRecipes<R extends MatchableRecipe>(
  recipes: R[], have: string[], extra: Ingredient[] = [],
): PantryResults<R> {
  const results: PantryResults<R> = { canMakeNow: [], missing1or2: [] };
  // Assumed items (salt, pepper, water) can be ticked but must never matter, so ignore them here.
  if (have.filter((id) => !isAssumed(id)).length === 0) return results;

  for (const recipe of recipes) {
    const missing = missingIds(recipe, have);
    if (missing.length === 0) {
      results.canMakeNow.push(recipe);
    } else if (missing.length <= 2) {
      results.missing1or2.push({
        recipe,
        missingIds: missing,
        missingNames: missing.map((id) => ingredientName(id, extra)),
      });
    }
    // 3 or more missing: left out.
  }
  // Array.sort is stable, so recipes with the same number missing keep their order.
  results.missing1or2.sort((a, b) => a.missingIds.length - b.missingIds.length);
  return results;
}

// Usage score for one ingredient: saved recipes that use it + times those recipes were cooked.
export function usageScore(id: string, recipes: MatchableRecipe[], cooked: CookedCounts): number {
  let score = 0;
  for (const recipe of recipes) {
    if (recipe.ingredients.includes(id)) {
      // Only the object's own keys count (not "constructor" etc.), and only real numbers.
      const times = Object.hasOwn(cooked, recipe.id) ? cooked[recipe.id] : 0;
      score += 1 + (Number.isFinite(times) ? times : 0);
    }
  }
  return score;
}

// Build the shopping list: Running low items first, then items missing from "Missing 1 or 2" recipes.
// Each group is ranked by score (high to low), ties broken by name. The first 5 overall are kept.
export function buildShoppingList(
  recipes: MatchableRecipe[],
  have: string[],
  runningLow: string[],
  cooked: CookedCounts,
  extra: Ingredient[] = [],
): ShoppingList {
  if (recipes.length === 0) return { status: "no-recipes", items: [] };

  // Group 1: Running low (assumed items are never listed; repeats removed).
  const lowIds = [...new Set(runningLow)].filter((id) => !isAssumed(id));

  // Group 2: items missing from near-match recipes, remembering which recipes need each one.
  const neededBy = new Map<string, string[]>();
  for (const near of matchRecipes(recipes, have, extra).missing1or2) {
    for (const id of near.missingIds) {
      if (lowIds.includes(id)) continue; // already in group 1
      neededBy.set(id, [...(neededBy.get(id) ?? []), near.recipe.title]);
    }
  }

  const makeItem = (id: string, source: ShoppingItem["source"]): ShoppingItem => ({
    id,
    name: ingredientName(id, extra),
    score: usageScore(id, recipes, cooked),
    source,
    reason: source === "running-low"
      ? "Running low"
      : `Missing for ${(neededBy.get(id) ?? []).join(", ")}`,
  });

  // Highest score first; same score: by name, then id, so the order never changes between runs.
  const rank = (a: ShoppingItem, b: ShoppingItem) =>
    b.score - a.score || a.name.localeCompare(b.name) || a.id.localeCompare(b.id);

  const low = lowIds.map((id) => makeItem(id, "running-low")).sort(rank);
  const fill = [...neededBy.keys()].map((id) => makeItem(id, "missing")).sort(rank);

  const items = [...low, ...fill].slice(0, SHOPPING_LIMIT);
  return { status: items.length === 0 ? "nothing-to-buy" : "ok", items };
}

// Search recipes by part of the title, ignoring capital letters. An empty search returns everything.
export function searchRecipes<R extends { title: string }>(recipes: R[], query: string): R[] {
  const q = query.trim().toLowerCase();
  if (q === "") return recipes;
  return recipes.filter((r) => r.title.toLowerCase().includes(q));
}

export type { NearMatch };
