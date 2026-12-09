// Glue between the stores and the shopping list builder in logic.ts. No React, so Vitest can check it.
import { INGREDIENTS } from "./ingredients";
import { buildShoppingList } from "./logic";
import type { Cooked } from "./cookedStore";
import { cookedForRecipes } from "./cookedStore";
import { visiblePantry, type Pantry } from "./pantryStore";
import type { Ingredient, MatchableRecipe, ShoppingList } from "./types";

// The shopping list for the current recipes, pantry and cooked history.
// Two safety rules:
// - "ingredients" is the whole list as shown (deleted items are not in it).
// - It uses visiblePantry(), not the raw pantry. A deleted recipe's custom ingredient can leave a stale
//   "Running low" flag in the saved pantry; the ids that are not in the known ingredient list are ignored here.
// - Cooked entries for recipes that no longer exist are ignored.
export function shoppingFor(
  recipes: MatchableRecipe[],
  fullPantry: Pantry,
  cooked: Cooked,
  ingredients: Ingredient[] = INGREDIENTS,
): ShoppingList {
  const validIds = new Set(ingredients.map((i) => i.id));
  const pantry = visiblePantry(fullPantry, validIds);
  const counts = cookedForRecipes(cooked, recipes.map((r) => r.id));
  return buildShoppingList(recipes, pantry.have, pantry.low, counts, ingredients);
}
