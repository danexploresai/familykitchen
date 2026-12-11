import { describe, expect, it } from "vitest";
import {
  absorbRecipeItems, addCategory, addFromForm, addItem, CATALOG_KEY, categoryItemCount, createCatalogStore, deleteCategory, deleteItem,
  effectiveIngredients, emptyCatalog, forgetIfSaved, forgetItems, groupedCatalog, loadCatalog, MAX_ITEMS, resetToDefault,
  restoreDefaults,
} from "./catalogStore";
import { INGREDIENTS } from "./ingredients";
import { createPantryStore, loadPantry, PANTRY_KEY } from "./pantryStore";
import { isRecipe } from "./storage";
import type { Catalog, CatalogRecipe, CatalogResult } from "./types";

// A fake localStorage. "writes" counts saves so tests can show nothing was overwritten.
function fakeStorage(start: Record<string, string> = {}) {
  const data = new Map(Object.entries(start));
  const s = {
    writes: 0,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => {
      s.writes++;
      data.set(k, v);
    },
  };
  return s;
}

const furikake = { id: "furikake", name: "Furikake", category: "My ingredients" };
const recipes: CatalogRecipe[] = [
  { title: "Rice bowl", ingredients: ["rice", "furikake", "salt"], customIngredients: [furikake] },
  { title: "Omelette", ingredients: ["egg"], customIngredients: [] },
];

// Unwrap a result that must have worked.
function ok(r: CatalogResult): Catalog {
  if (!r.ok) throw new Error(r.error);
  return r.catalog;
}
const ids = (c: Catalog, r: CatalogRecipe[] = recipes) => effectiveIngredients(c, r).map((i) => i.id);
const names = (c: Catalog, r: CatalogRecipe[] = recipes) => groupedCatalog(c, r).map((g) => g.category);

describe("data saved by the current version", () => {
  it("loads unchanged: recipes with added ingredients, ticks and Running low", () => {
    const recipe = {
      id: "r1", title: "Rice bowl", photo: null, createdAt: 1, ingredients: ["rice", "furikake"],
      customIngredients: [furikake], amounts: "", steps: "", minutes: null, servings: 2, category: "Dinner",
      sample: false,
    };
    const pantryText = JSON.stringify({ have: ["rice", "furikake"], low: ["furikake"] });
    const storage = fakeStorage({ [PANTRY_KEY]: pantryText });
    const recipeText = JSON.stringify(recipe);

    const store = createCatalogStore(storage);
    expect(isRecipe(recipe)).toBe(true);
    const list = effectiveIngredients(store.get(), [recipe]);
    expect(list).toHaveLength(INGREDIENTS.length + 1);
    expect(list).toContainEqual(furikake);
    for (const i of INGREDIENTS) expect(list).toContainEqual(i);
    expect(loadPantry(storage).pantry).toEqual({ have: ["rice", "furikake"], low: ["furikake"] });
    expect(storage.getItem(PANTRY_KEY)).toBe(pantryText);
    expect(JSON.stringify(recipe)).toBe(recipeText);
    expect(storage.writes).toBe(0);
  });
});

describe("adding", () => {
  it("puts a new item at the end of its category and a new category last, even when empty", () => {
    let c = ok(addItem(emptyCatalog(), recipes, "Vegetables", "  Daikon  "));
    c = ok(addCategory(c, recipes, "Japanese"));
    const groups = groupedCatalog(c, recipes);
    expect(groups[0].items.at(-1)).toEqual({ id: "daikon", name: "Daikon", category: "Vegetables" });
    expect(groups.at(-1)).toEqual({ category: "Japanese", items: [] });
  });

  it("refuses empty, long and duplicate names", () => {
    const c = ok(addCategory(emptyCatalog(), recipes, "Rice vinegars"));
    for (const name of ["", "   ", "!!!", "x".repeat(61)]) {
      expect(addCategory(c, recipes, name).ok).toBe(false);
      expect(addItem(c, recipes, "Fruit", name).ok).toBe(false);
    }
    expect(addCategory(c, recipes, "  rice   VINEGARS ").ok).toBe(false);
    expect(addCategory(c, recipes, "my ingredients").ok).toBe(false);
    for (const name of [" bell   PEPPER ", "bell-pepper", "FURIKAKE", "Ginger"]) {
      expect(addItem(c, recipes, "Fruit", name).ok).toBe(false);
    }
    expect(addItem(c, recipes, "Nowhere", "Daikon").ok).toBe(false);
    expect(addItem(c, recipes, "Fruit", "x".repeat(60)).ok).toBe(true);
  });

  it("stops at the item limit", () => {
    const items = Array.from({ length: MAX_ITEMS }, (_, n) => ({ id: `i${n}`, name: `i${n}`, category: "Fruit" }));
    expect(addItem({ ...emptyCatalog(), items }, [], "Fruit", "Daikon").ok).toBe(false);
  });

  it("brings a deleted built-in back instead of making a twin", () => {
    const gone = ok(deleteItem(emptyCatalog(), recipes, "onion"));
    expect(ok(addItem(gone, recipes, "Vegetables", "onion")).deleted).toEqual([]);
    const moved = ok(addItem(gone, recipes, "Fruit", "Onion"));
    expect(effectiveIngredients(moved, recipes).filter((i) => i.id === "onion")).toEqual([
      { id: "onion", name: "Onion", category: "Fruit" },
    ]);
    // Both restore and reset send it home.
    for (const c of [restoreDefaults(moved), resetToDefault(moved, recipes).catalog]) {
      expect(effectiveIngredients(c, recipes).find((i) => i.id === "onion")?.category).toBe("Vegetables");
    }
  });

  it("brings a deleted built-in category back, empty", () => {
    const gone = ok(deleteCategory(emptyCatalog(), recipes, "Fruit"));
    const back = ok(addCategory(gone, recipes, "fruit"));
    expect(back.categories).toEqual([]);
    expect(groupedCatalog(back, recipes)[1]).toEqual({ category: "Fruit", items: [] });
  });
});

describe("deleting", () => {
  it("removes an item and reports it so its tick and Running low go", () => {
    const r = deleteItem(emptyCatalog(), recipes, "onion");
    expect(ids(ok(r))).not.toContain("onion");
    expect(r.ok && r.removedIds).toEqual(["onion"]);
    expect(forgetItems({ have: ["onion", "rice"], low: ["onion"] }, ["onion"])).toEqual({ have: ["rice"], low: [] });
  });

  it("keeps salt, pepper and water, also through their category", () => {
    for (const id of ["salt", "pepper", "water"]) {
      expect(deleteItem(emptyCatalog(), [], id).ok).toBe(false);
      const category = INGREDIENTS.find((i) => i.id === id)!.category;
      expect(deleteCategory(emptyCatalog(), [], category).ok).toBe(false);
    }
  });

  it("refuses what a recipe uses and names the recipes", () => {
    for (const r of [
      deleteItem(emptyCatalog(), recipes, "furikake"),
      deleteCategory(emptyCatalog(), recipes, "Grains and pasta"),
      deleteCategory(emptyCatalog(), recipes, "My ingredients"),
    ]) {
      expect(r).toMatchObject({ ok: false, recipeNames: ["Rice bowl"] });
      expect(r).not.toHaveProperty("catalog");
    }
  });

  it("removes a category with its items and counts them first", () => {
    expect(categoryItemCount(emptyCatalog(), recipes, "Fruit")).toBe(8);
    const r = deleteCategory(emptyCatalog(), recipes, "Fruit");
    expect(r.ok && r.removedIds).toHaveLength(8);
    expect(names(ok(r))).not.toContain("Fruit");
  });

  it("keeps a built-in category that was emptied item by item", () => {
    let c = emptyCatalog();
    for (const i of INGREDIENTS.filter((x) => x.category === "Fruit")) c = ok(deleteItem(c, recipes, i.id));
    expect(groupedCatalog(c, recipes)[1]).toEqual({ category: "Fruit", items: [] });
  });

  it("still lists a deleted built-in that a recipe uses (for example after an import)", () => {
    const c = { ...emptyCatalog(), deleted: ["egg"] };
    expect(ids(c)).toContain("egg");
    expect(ids(c, [])).not.toContain("egg");
  });
});

// A messy catalog: Fruit and onion gone, two added categories, one used and one unused added item.
function messy() {
  let c = ok(deleteCategory(emptyCatalog(), [], "Fruit"));
  c = ok(deleteItem(c, [], "onion"));
  c = ok(addCategory(c, [], "Japanese"));
  c = ok(addCategory(c, [], "Unused"));
  c = ok(addItem(c, [], "Japanese", "Nori"));
  c = ok(addItem(c, [], "Unused", "Junk"));
  const used: CatalogRecipe[] = [
    { title: "Sushi", ingredients: ["nori"], customIngredients: [{ id: "nori", name: "Nori", category: "Japanese" }] },
  ];
  return { c, used };
}

describe("restore and reset", () => {
  it("Bring back built-in items brings built-ins back and keeps added things", () => {
    const { c, used } = messy();
    const r = restoreDefaults(c);
    expect(ids(r, used)).toEqual(expect.arrayContaining(["onion", "lemon", "nori", "junk"]));
    expect(names(r, used)).toEqual(expect.arrayContaining(["Japanese", "Unused"]));
    expect(names(r, used)[1]).toBe("Fruit");
  });

  it("Reset removes added things except what a recipe uses, and counts them", () => {
    const { c, used } = messy();
    const r = resetToDefault(c, used);
    expect(r).toMatchObject({
      removedIds: ["junk"], removedItemCount: 1, removedCategoryCount: 1,
      keptItemNames: ["Nori"], keptCategoryNames: ["Japanese"],
    });
    expect(ids(r.catalog, used).sort()).toEqual([...INGREDIENTS.map((i) => i.id), "nori"].sort());
    expect(c.deleted).toContain("onion"); // asking the question alone changed nothing
  });

  it("Reset does not count a category that stays because of a recipe-only ingredient", () => {
    const c = ok(addCategory(emptyCatalog(), [], "My ingredients"));
    const r = resetToDefault(c, recipes);
    expect(r).toMatchObject({ removedCategoryCount: 0, keptCategoryNames: ["My ingredients"] });
    expect(names(r.catalog)).toContain("My ingredients");
  });

  it("Reset names recipe-only ingredients as kept", () => {
    expect(resetToDefault(emptyCatalog(), recipes)).toMatchObject({ removedItemCount: 0, keptItemNames: ["Furikake"] });
  });
});

describe("saving", () => {
  it("saves only the differences and reads them back", () => {
    const storage = fakeStorage();
    const store = createCatalogStore(storage);
    store.addItem(recipes, "Fruit", "Yuzu");
    store.deleteItem(recipes, "onion");
    expect(JSON.parse(storage.getItem(CATALOG_KEY)!)).toEqual({
      deleted: ["onion"], deletedCategories: [], categories: [],
      items: [{ id: "yuzu", name: "Yuzu", category: "Fruit" }],
    });
    expect(createCatalogStore(storage).get()).toEqual(store.get());
    store.deleteItem(recipes, "rice"); // refused
    expect(storage.writes).toBe(2);
  });

  it("picks up a change made in another tab", () => {
    const storage = fakeStorage();
    const a = createCatalogStore(storage);
    const b = createCatalogStore(storage);
    a.addCategory([], "One");
    b.addCategory([], "Two");
    expect(b.get().categories).toEqual(["One", "Two"]);
  });

  it("never overwrites damaged data", () => {
    const item = { id: "a", name: "x".repeat(61), category: "Fruit" };
    for (const text of [
      "{nonsense", "null", "[]", "{}", "x".repeat(2_000_000),
      JSON.stringify({ ...emptyCatalog(), deleted: [5] }),
      JSON.stringify({ ...emptyCatalog(), items: [item] }),
    ]) {
      const storage = fakeStorage({ [CATALOG_KEY]: text });
      const store = createCatalogStore(storage);
      expect(store.status()).toBe("damaged");
      expect(store.get()).toEqual(emptyCatalog());
      store.addCategory([], "Japanese");
      store.restoreDefaults();
      store.resetToDefault([]);
      expect(storage.getItem(CATALOG_KEY)).toBe(text);
      expect(storage.writes).toBe(0);
    }
  });

  it("works in memory when storage is blocked or full", () => {
    const blocked = { getItem: () => { throw new Error("no"); }, setItem: () => { throw new Error("no"); } };
    const full = { getItem: () => null, setItem: () => { throw new Error("full"); } };
    expect(loadCatalog(blocked).status).toBe("blocked");
    for (const storage of [null, blocked, full]) {
      const store = createCatalogStore(storage);
      store.addCategory([], "One");
      store.addCategory([], "Two");
      expect(store.get().categories).toEqual(["One", "Two"]);
      expect(store.isMemoryOnly()).toBe(true);
    }
  });

  it("stops writing after a failed save, so another tab's change is not overwritten", () => {
    const shared = fakeStorage();
    let full = false;
    const forA = {
      getItem: shared.getItem,
      setItem: (k: string, v: string) => {
        if (full) throw new Error("full");
        shared.setItem(k, v);
      },
    };
    const a = createCatalogStore(forA);
    const b = createCatalogStore(shared);
    full = true;
    a.addItem([], "Fruit", "Yuzu");
    b.addItem([], "Fruit", "Lychee");
    full = false;
    a.addItem([], "Fruit", "Durian");
    expect(loadCatalog(shared).catalog.items.map((i) => i.id)).toEqual(["lychee"]);
    expect(a.get().items.map((i) => i.id)).toEqual(["yuzu", "durian"]);
    expect(a.isMemoryOnly()).toBe(true);
  });

  it("ignores saved attempts to delete or move salt", () => {
    const text = JSON.stringify({
      ...emptyCatalog(), deleted: ["salt"], items: [{ id: "water", name: "W", category: "Fruit" }],
    });
    expect(loadCatalog(fakeStorage({ [CATALOG_KEY]: text })).catalog).toEqual(emptyCatalog());
  });
});

describe("Add new ingredient in the recipe form", () => {
  const add = (c: Catalog, name: string) => {
    const r = addFromForm(c, recipes, name);
    if (!r.ok) throw new Error(r.error);
    return r;
  };

  it("saves a new name under My ingredients", () => {
    const r = add(emptyCatalog(), " Kimchi ");
    expect(r.ingredient).toEqual({ id: "kimchi", name: "Kimchi", category: "My ingredients" });
    expect(r.catalog.items).toEqual([r.ingredient]);
    const fresh = addFromForm(emptyCatalog(), [], "Kimchi");
    expect(fresh.ok && fresh.catalog.categories).toEqual(["My ingredients"]);
  });

  it("picks what is already listed and restores a deleted built-in to its own category", () => {
    expect(add(emptyCatalog(), "furikake")).toMatchObject({ isNew: false, ingredient: furikake });
    const gone = ok(deleteCategory(emptyCatalog(), recipes, "Fruit"));
    const back = add(gone, "lemon");
    expect(back.ingredient.category).toBe("Fruit");
    expect(back.catalog.items).toEqual([]);
    expect(addFromForm(gone, recipes, "  ").ok).toBe(false);
  });
});

describe("ingredients that live only inside recipes", () => {
  it("are copied into the list and stay when no recipe uses them", () => {
    const storage = fakeStorage();
    const store = createCatalogStore(storage);
    store.addCategory([], "Japanese");
    store.absorb(recipes);
    expect(store.get()).toMatchObject({ items: [furikake], categories: ["My ingredients", "Japanese"] });
    expect(ids(createCatalogStore(storage).get(), [])).toContain("furikake");
    const writes = storage.writes;
    store.absorb(recipes);
    expect(storage.writes).toBe(writes); // nothing new, nothing written
  });

  it("do not come back after Delete or Reset", () => {
    const store = createCatalogStore(fakeStorage());
    store.absorb(recipes);
    store.deleteItem([], "furikake");
    // A leftover entry that the recipe does not use is not copied.
    store.absorb([{ title: "Old", ingredients: ["rice"], customIngredients: [furikake] }]);
    expect(ids(store.get(), [])).not.toContain("furikake");
    store.absorb(recipes);
    store.resetToDefault([]);
    store.absorb([]);
    expect(ids(store.get(), [])).not.toContain("furikake");
  });

  it("skips built-ins and entries the saved list would refuse", () => {
    const customIngredients = [
      { id: "egg", name: "Egg", category: "My ingredients" },
      { id: "long", name: "x".repeat(61), category: "My ingredients" },
    ];
    const c = emptyCatalog();
    expect(absorbRecipeItems(c, [{ title: "A", ingredients: ["egg", "long"], customIngredients }])).toBe(c);
  });

  it("never writes over damaged or blocked data", () => {
    const storage = fakeStorage({ [CATALOG_KEY]: "{nonsense" });
    createCatalogStore(storage).absorb(recipes);
    expect(storage.writes).toBe(0);
    const blocked = { getItem: () => { throw new Error("no"); }, setItem: () => { throw new Error("written"); } };
    expect(() => createCatalogStore(blocked).absorb(recipes)).not.toThrow();
  });
});

describe("ticks after a delete", () => {
  const pantryText = JSON.stringify({ have: ["onion"], low: ["onion"] });

  it("are dropped when the list change was saved, kept when it was not", () => {
    for (const [start, have] of [[{}, []], [{ [CATALOG_KEY]: "{nonsense" }, ["onion"]]] as const) {
      const storage = fakeStorage({ [PANTRY_KEY]: pantryText, ...start });
      const catalog = createCatalogStore(storage);
      const pantry = createPantryStore(storage);
      catalog.deleteItem([], "onion");
      expect(forgetIfSaved(catalog, pantry, ["onion"]).have).toEqual(have);
      expect(loadPantry(storage).pantry.have).toEqual(have);
    }
  });
});
