// Run with: npm test
import { describe, expect, it } from "vitest";
import { recipeFromForm, type FormState } from "./recipeFromForm";
import type { Recipe } from "./storage";

const tofu = { id: "豆腐", name: "豆腐", category: "My ingredients" };
const sauce = { id: "sauce", name: "Sauce", category: "My ingredients" };

const form: FormState = {
  title: "  Mapo  ", photo: null, ingredients: ["egg", "豆腐"], custom: [tofu, sauce],
  amounts: " 1 block ", steps: " fry ", minutes: "20", servings: "", category: "Dinner",
};

describe("recipeFromForm", () => {
  it("builds a new recipe: trims text, converts numbers, keeps only used custom ingredients", () => {
    const r = recipeFromForm(form, "id-1", null, 1000);
    expect(r).toEqual({
      id: "id-1", title: "Mapo", photo: null, createdAt: 1000, ingredients: ["egg", "豆腐"],
      customIngredients: [tofu], amounts: "1 block", steps: "fry", minutes: 20, servings: null,
      category: "Dinner", sample: false,
    });
  });

  it("keeps the old creation time and clears the Sample mark when editing", () => {
    const old = { id: "id-1", createdAt: 5, sample: true } as Recipe;
    const r = recipeFromForm(form, "id-1", old, 1000);
    expect(r.createdAt).toBe(5);
    expect(r.sample).toBe(false);
  });

  it("keeps the favorite mark when editing", () => {
    const old = { id: "id-1", createdAt: 5, sample: false, favorite: true } as Recipe;
    expect(recipeFromForm(form, "id-1", old, 1000).favorite).toBe(true);
  });
});
