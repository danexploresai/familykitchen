// Turns what is typed in the recipe form into a Recipe ready to save. A pure function
// (no React, no browser), so Vitest can test it. The form calls this after validation passes.
import type { Recipe } from "./storage";
import type { Ingredient } from "./types";
import { parseWholeNumber } from "./validation";

// Everything the form holds. Minutes and servings are still text here.
export type FormState = {
  title: string;
  photo: string | null;
  ingredients: string[]; // ticked ingredient ids
  custom: Ingredient[]; // every ingredient added so far (used or not)
  amounts: string;
  steps: string;
  minutes: string;
  servings: string;
  category: string;
};

// id: the id this recipe is saved under. existing: the recipe being edited, or null for a new one.
// now: the time to use as the creation time of a new recipe.
export function recipeFromForm(form: FormState, id: string, existing: Recipe | null, now: number): Recipe {
  return {
    id,
    title: form.title.trim(),
    photo: form.photo,
    createdAt: existing?.createdAt ?? now,
    ingredients: form.ingredients,
    // Keep only the added ingredients this recipe actually uses.
    customIngredients: form.custom.filter((i) => form.ingredients.includes(i.id)),
    amounts: form.amounts.trim(),
    steps: form.steps.trim(),
    minutes: parseWholeNumber(form.minutes),
    servings: parseWholeNumber(form.servings),
    category: form.category,
    sample: false, // once you edit a sample it is yours
    // Editing keeps the favorite mark. (Left out when never set, so old recipes stay unchanged.)
    ...(existing?.favorite !== undefined ? { favorite: existing.favorite } : {}),
  };
}
