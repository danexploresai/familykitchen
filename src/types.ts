// Shared types for the matching and shopping logic.
// The saved Recipe type lives in storage.ts. We re-export it here so other files have one place to import from.
import type { Recipe } from "./storage";

export type { Recipe };

// One ingredient in the pick list. The id is what recipes and the pantry store (for example "olive-oil").
export type Ingredient = {
  id: string;
  name: string;
  category: string;
};

// What the logic needs from a recipe: an id, a title and a list of ingredient ids.
// Milestone 3 adds the ingredients list to the saved Recipe; until then the logic only asks for these three fields,
// so it works with any recipe that has them.
export type MatchableRecipe = Pick<Recipe, "id" | "title"> & { ingredients: string[] };

// How many times each recipe was cooked, by recipe id. A recipe that is not listed was cooked 0 times.
export type CookedCounts = Record<string, number>;

// A recipe that is missing one or two ingredients, with the missing ones named.
export type NearMatch<R extends MatchableRecipe = MatchableRecipe> = {
  recipe: R;
  missingIds: string[];
  missingNames: string[];
};

export type PantryResults<R extends MatchableRecipe = MatchableRecipe> = {
  canMakeNow: R[];
  missing1or2: NearMatch<R>[];
};

// One line on the shopping list. "reason" is the text shown under the name.
export type ShoppingItem = {
  id: string;
  name: string;
  score: number;
  source: "running-low" | "missing";
  reason: string;
};

// status tells the screen which message to show when the list is empty.
export type ShoppingList = {
  status: "ok" | "no-recipes" | "nothing-to-buy";
  items: ShoppingItem[];
};

// The saved changes to the built-in ingredient list. Only the differences are stored.
export type Catalog = {
  deleted: string[]; // built-in ingredient ids Dan deleted
  deletedCategories: string[]; // built-in categories Dan deleted (an emptied category still shows)
  categories: string[]; // categories Dan added, oldest first
  items: Ingredient[]; // items Dan added, oldest first
};

// One category and its items, as shown on screen. "items" may be empty.
export type CategoryGroup = { category: string; items: Ingredient[] };

// The part of a saved recipe the catalog needs.
export type CatalogRecipe = Pick<Recipe, "title" | "ingredients" | "customIngredients">;

// The answer to an add or delete. removedIds are items that left the list (untick them).
// recipeNames is filled in when a delete is refused because saved recipes use it.
export type CatalogResult =
  | { ok: true; catalog: Catalog; removedIds: string[] }
  | { ok: false; error: string; recipeNames?: string[] };

// The answer to "Add new ingredient" in the recipe form. isNew is false when it was already listed.
export type FormAddResult =
  | { ok: true; catalog: Catalog; ingredient: Ingredient; isNew: boolean }
  | { ok: false; error: string };

export type ResetResult = {
  catalog: Catalog;
  removedIds: string[];
  removedItemCount: number;
  removedCategoryCount: number;
  keptItemNames: string[]; // added items that stay because a recipe uses them
  keptCategoryNames: string[]; // added categories that stay because they hold such an item
};
