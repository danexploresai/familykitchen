// Run with: npm test
import { describe, expect, it } from "vitest";
import {
  collectCustomIngredients, makeCustomIngredient, parseWholeNumber, slugify, validateRecipe,
  type FormValues,
} from "./validation";

// A form that is fine; each test breaks one thing.
const good: FormValues = { title: "Pancakes", ingredients: ["egg", "flour"], minutes: "20", servings: "4" };

describe("validateRecipe", () => {
  it("accepts a good recipe", () => {
    expect(validateRecipe(good)).toEqual({});
  });

  it("refuses an empty title", () => {
    expect(validateRecipe({ ...good, title: "" }).title).toMatch(/title/);
  });

  it("refuses a title of only spaces", () => {
    expect(validateRecipe({ ...good, title: "    " }).title).toBeDefined();
  });

  it("refuses a title that is too long", () => {
    expect(validateRecipe({ ...good, title: "x".repeat(101) }).title).toMatch(/100/);
    expect(validateRecipe({ ...good, title: "x".repeat(100) }).title).toBeUndefined();
  });

  it("refuses a recipe with no ingredients", () => {
    expect(validateRecipe({ ...good, ingredients: [] }).ingredients).toMatch(/ingredient/);
  });

  it("reports both problems at once", () => {
    const e = validateRecipe({ ...good, title: "", ingredients: [] });
    expect(Object.keys(e).sort()).toEqual(["ingredients", "title"]);
  });

  it("allows time and servings to be left empty", () => {
    expect(validateRecipe({ ...good, minutes: "", servings: "  " })).toEqual({});
  });

  it("refuses time or servings that are not whole numbers", () => {
    for (const bad of ["abc", "1.5", "-3", "0", "2 hours"]) {
      expect(validateRecipe({ ...good, minutes: bad }).minutes).toBeDefined();
      expect(validateRecipe({ ...good, servings: bad }).servings).toBeDefined();
    }
  });

  it("refuses silly large numbers", () => {
    expect(validateRecipe({ ...good, minutes: "10001" }).minutes).toBeDefined();
    expect(validateRecipe({ ...good, servings: "1001" }).servings).toBeDefined();
    expect(validateRecipe({ ...good, minutes: "10000", servings: "1000" })).toEqual({});
  });
});

describe("parseWholeNumber", () => {
  it("handles empty, numbers and rubbish", () => {
    expect(parseWholeNumber("")).toBeNull();
    expect(parseWholeNumber(" 12 ")).toBe(12);
    expect(parseWholeNumber("1e3")).toBeNaN();
  });
});

describe("slugify", () => {
  it("makes lowercase hyphenated ids", () => {
    expect(slugify("Sweet Chili Sauce!")).toBe("sweet-chili-sauce");
    expect(slugify("  Jalapeño  ")).toBe("jalapeno");
    expect(slugify("???")).toBe("");
    expect(slugify("豆腐")).toBe("豆腐");
    expect(makeCustomIngredient("豆腐").ok).toBe(true);
  });

  it("keeps vowel signs and voiced kana, so different names get different ids", () => {
    const hindi = ["आलू", "आल", "आला"].map(slugify);
    expect(new Set(hindi).size).toBe(3);
    expect(slugify("かが")).not.toBe(slugify("かか"));
    expect(slugify("Café")).toBe(slugify("cafe"));
  });

  it("does not tick the wrong ingredient for names that differ by a mark", () => {
    const first = makeCustomIngredient("आल");
    if (!first.ok) throw new Error("expected ok");
    for (const name of ["आलू", "आला"]) {
      const r = makeCustomIngredient(name, [first.ingredient]);
      expect(r.ok && r.isNew).toBe(true);
    }
    const kana = makeCustomIngredient("かか");
    if (!kana.ok) throw new Error("expected ok");
    const r = makeCustomIngredient("かが", [kana.ingredient]);
    expect(r.ok && r.isNew).toBe(true);
  });
});

describe("makeCustomIngredient", () => {
  it("makes a new ingredient", () => {
    const r = makeCustomIngredient("  Sweet  chili sauce ");
    expect(r.ok && r.isNew).toBe(true);
    expect(r.ok && r.ingredient).toEqual({ id: "sweet-chili-sauce", name: "Sweet chili sauce", category: "My ingredients" });
  });

  it("refuses an empty name or one with no letters", () => {
    expect(makeCustomIngredient("   ").ok).toBe(false);
    expect(makeCustomIngredient("!!!").ok).toBe(false);
  });

  it("refuses a very long name", () => {
    expect(makeCustomIngredient("x".repeat(61)).ok).toBe(false);
  });

  it("reuses a built-in ingredient instead of making a copy", () => {
    const r = makeCustomIngredient("GARLIC");
    expect(r.ok && r.isNew).toBe(false);
    expect(r.ok && r.ingredient.id).toBe("garlic");
    const byId = makeCustomIngredient("olive oil"); // same id as the built-in "olive-oil"
    expect(byId.ok && byId.ingredient.id).toBe("olive-oil");
  });

  it("reuses an ingredient already added", () => {
    const mine = [{ id: "kimchi", name: "Kimchi", category: "My ingredients" }];
    const r = makeCustomIngredient("kimchi", mine);
    expect(r.ok && r.isNew).toBe(false);
  });
});

describe("collectCustomIngredients", () => {
  it("joins the lists without repeats", () => {
    const a = { id: "kimchi", name: "Kimchi", category: "My ingredients" };
    const b = { id: "miso", name: "Miso", category: "My ingredients" };
    expect(collectCustomIngredients([{ customIngredients: [a] }, { customIngredients: [a, b] }, { customIngredients: [] }]))
      .toEqual([a, b]);
    expect(collectCustomIngredients([])).toEqual([]);
  });
});
