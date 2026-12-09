// Checking what the user typed in the recipe form. Pure functions (no React, no browser),
// so Vitest can test them. The form only shows the messages these functions return.
import { INGREDIENTS } from "./ingredients";
import type { Ingredient } from "./types";

// The choices in the form's Category box.
export const RECIPE_CATEGORIES = ["Breakfast", "Lunch", "Dinner", "Snack", "Dessert", "Side", "Drink", "Other"];

// The category given to ingredients Dan adds himself.
export const CUSTOM_CATEGORY = "My ingredients";

export const MAX_TITLE = 100;
export const MAX_MINUTES = 10000;
export const MAX_SERVINGS = 1000;

// What the form hands over to be checked. Minutes and servings are still text here.
export type FormValues = {
  title: string;
  ingredients: string[];
  minutes: string;
  servings: string;
};

// One message per problem field. A field with no problem is left out.
export type FormErrors = { title?: string; ingredients?: string; minutes?: string; servings?: string };

// "" means "not given" (null). "25" gives 25. Anything else that is not a whole number gives NaN.
export function parseWholeNumber(text: string): number | null {
  const t = text.trim();
  if (t === "") return null;
  return /^\d+$/.test(t) ? Number(t) : NaN;
}

// Check one optional number field. Returns a message, or undefined when it is fine.
function checkOptionalNumber(text: string, label: string, max: number): string | undefined {
  const n = parseWholeNumber(text);
  if (n === null) return undefined; // left empty is fine
  if (Number.isNaN(n) || n < 1) return `${label} must be a whole number such as 4, or left empty.`;
  if (n > max) return `${label} must be ${max} or less.`;
  return undefined;
}

// The main check. An empty result {} means the recipe may be saved.
export function validateRecipe(values: FormValues): FormErrors {
  const errors: FormErrors = {};
  const title = values.title.trim();
  if (title === "") errors.title = "Please give the recipe a title.";
  else if (title.length > MAX_TITLE) errors.title = `The title must be ${MAX_TITLE} letters or fewer.`;

  if (values.ingredients.length === 0) errors.ingredients = "Please pick at least one ingredient.";

  const minutes = checkOptionalNumber(values.minutes, "Time in minutes", MAX_MINUTES);
  if (minutes) errors.minutes = minutes;
  const servings = checkOptionalNumber(values.servings, "Servings", MAX_SERVINGS);
  if (servings) errors.servings = servings;
  return errors;
}

// "Sweet chili sauce!" -> "sweet-chili-sauce". Used as the id of an ingredient Dan adds.
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // drop Latin accents only ("café" = "cafe")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, "-") // keep letters, marks (vowel signs, kana voicing) and digits, in any language
    .replace(/^-+|-+$/g, "");
}

// Result of "add new ingredient": a message, or the ingredient to tick.
// isNew is false when the name was already in the list (we just tick the existing one).
export type NewIngredientResult =
  | { ok: true; ingredient: Ingredient; isNew: boolean }
  | { ok: false; error: string };

// Turn the typed name into an ingredient. "known" is every ingredient already available.
export function makeCustomIngredient(name: string, known: Ingredient[] = INGREDIENTS): NewIngredientResult {
  const clean = name.trim().replace(/\s+/g, " ");
  if (clean === "") return { ok: false, error: "Type the ingredient's name first." };
  if (clean.length > 60) return { ok: false, error: "That name is too long (60 letters at most)." };
  const id = slugify(clean);
  if (id === "") return { ok: false, error: "The name needs at least one letter or number." };
  const existing = known.find((i) => i.id === id || i.name.toLowerCase() === clean.toLowerCase());
  if (existing) return { ok: true, ingredient: existing, isNew: false };
  return { ok: true, ingredient: { id, name: clean, category: CUSTOM_CATEGORY }, isNew: true };
}

// Every custom ingredient used by any recipe, without repeats (first one wins).
export function collectCustomIngredients(recipes: { customIngredients: Ingredient[] }[]): Ingredient[] {
  const seen = new Map<string, Ingredient>();
  for (const r of recipes) {
    for (const i of r.customIngredients) if (!seen.has(i.id)) seen.set(i.id, i);
  }
  return [...seen.values()];
}
