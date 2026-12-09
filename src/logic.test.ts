import { describe, expect, it } from "vitest";
import { buildShoppingList, matchRecipes, searchRecipes, usageScore } from "./logic";
import { ASSUMED_IDS, INGREDIENTS, groupByCategory, ingredientName } from "./ingredients";
import type { MatchableRecipe } from "./types";

// Small helper to make a recipe for a test.
function r(id: string, title: string, ingredients: string[]): MatchableRecipe {
  return { id, title, ingredients };
}

describe("ingredient list", () => {
  it("has unique ids and the assumed items", () => {
    const ids = INGREDIENTS.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const a of ASSUMED_IDS) expect(ids).toContain(a);
  });
  it("names and groups", () => {
    expect(ingredientName("egg")).toBe("Eggs");
    expect(ingredientName("mystery")).toBe("mystery");
    expect(ingredientName("kale", [{ id: "kale", name: "Kale", category: "Vegetables" }])).toBe("Kale");
    expect(groupByCategory().length).toBeGreaterThan(5);
  });
});

describe("matchRecipes", () => {
  const omelet = r("1", "Omelet", ["egg", "butter", "salt"]);

  it("exact match: can make now", () => {
    const res = matchRecipes([omelet], ["egg", "butter"]);
    expect(res.canMakeNow).toEqual([omelet]);
    expect(res.missing1or2).toEqual([]);
  });
  it("missing 1 names the item", () => {
    const res = matchRecipes([omelet], ["egg"]);
    expect(res.canMakeNow).toEqual([]);
    expect(res.missing1or2[0].missingNames).toEqual(["Butter"]);
  });
  it("missing 2 is included", () => {
    const rec = r("2", "Pancakes", ["flour", "egg", "milk"]);
    const res = matchRecipes([rec], ["flour"]);
    expect(res.missing1or2[0].missingIds).toEqual(["egg", "milk"]);
  });
  it("missing 3 is excluded", () => {
    const rec = r("3", "Big", ["flour", "egg", "milk", "sugar"]);
    const res = matchRecipes([rec], ["flour"]);
    expect(res.canMakeNow).toEqual([]);
    expect(res.missing1or2).toEqual([]);
  });
  it("assumed items are never missing, even if not ticked", () => {
    const rec = r("4", "Boiled egg", ["egg", "water", "salt", "pepper"]);
    expect(matchRecipes([rec], ["egg"]).canMakeNow).toEqual([rec]);
  });
  it("assumed items do not use up the 2 allowed missing", () => {
    const rec = r("5", "Test", ["salt", "a", "b"]);
    expect(matchRecipes([rec], ["x"]).missing1or2[0].missingIds).toEqual(["a", "b"]);
  });
  it("repeated ingredient counts once", () => {
    const rec = r("6", "Dup", ["egg", "egg", "milk", "milk", "flour"]);
    expect(matchRecipes([rec], ["egg", "milk"]).missing1or2[0].missingIds).toEqual(["flour"]);
  });
  it("empty pantry gives nothing", () => {
    const res = matchRecipes([omelet, r("7", "Salt water", ["salt", "water"])], []);
    expect(res.canMakeNow).toEqual([]);
    expect(res.missing1or2).toEqual([]);
  });
  it("a pantry with only assumed items counts as empty", () => {
    const rec = r("8", "Omelet", ["egg", "butter"]);
    const res = matchRecipes([rec], ["salt"]);
    expect(res.canMakeNow).toEqual([]);
    expect(res.missing1or2).toEqual([]);
    expect(matchRecipes([rec], ["salt", "egg"]).missing1or2).toHaveLength(1);
  });
  it("no recipes gives nothing", () => {
    const res = matchRecipes([], ["egg"]);
    expect(res.canMakeNow).toEqual([]);
    expect(res.missing1or2).toEqual([]);
  });
  it("near matches list fewest missing first", () => {
    const two = r("a", "Two", ["x", "y", "egg"]);
    const one = r("b", "One", ["x", "egg"]);
    const res = matchRecipes([two, one], ["egg"]);
    expect(res.missing1or2.map((m) => m.recipe.id)).toEqual(["b", "a"]);
  });
  it("does not change the lists it is given", () => {
    const have = ["egg"];
    matchRecipes([omelet], have);
    expect(have).toEqual(["egg"]);
    expect(omelet.ingredients).toEqual(["egg", "butter", "salt"]);
  });
});

describe("usageScore", () => {
  it("counts recipes using the item plus cooked times", () => {
    const recipes = [r("1", "A", ["egg"]), r("2", "B", ["egg", "milk"]), r("3", "C", ["milk"])];
    expect(usageScore("egg", recipes, {})).toBe(2);
    expect(usageScore("egg", recipes, { "1": 3 })).toBe(5);
    expect(usageScore("milk", recipes, { "1": 3, "3": 1 })).toBe(3);
    expect(usageScore("nothing", recipes, {})).toBe(0);
  });
  it("ignores inherited keys and non-number counts", () => {
    const inherited = [r("constructor", "A", ["egg"])];
    expect(usageScore("egg", inherited, {})).toBe(1);
    const odd = [r("1", "A", ["egg"]), r("2", "B", ["egg"]), r("3", "C", ["egg"])];
    const bad = { "1": NaN, "2": Infinity, "3": 2 } as Record<string, number>;
    expect(usageScore("egg", odd, bad)).toBe(1 + 1 + 3);
  });
});

describe("buildShoppingList", () => {
  it("no recipes: status no-recipes, even with Running low items", () => {
    const res = buildShoppingList([], ["egg"], ["egg"], {});
    expect(res.status).toBe("no-recipes");
    expect(res.items).toEqual([]);
  });
  it("nothing to buy: recipes exist but nothing low and none close", () => {
    const far = r("1", "Far", ["a", "b", "c"]);
    const res = buildShoppingList([far], ["egg"], [], {});
    expect(res.status).toBe("nothing-to-buy");
    expect(res.items).toEqual([]);
  });
  it("nothing to buy: pantry empty, nothing low", () => {
    const res = buildShoppingList([r("1", "X", ["egg"])], [], [], {});
    expect(res.status).toBe("nothing-to-buy");
  });
  it("Running low item is listed with its reason", () => {
    const res = buildShoppingList([r("1", "Omelet", ["egg"])], ["egg"], ["egg"], {});
    expect(res.status).toBe("ok");
    expect(res.items).toHaveLength(1);
    expect(res.items[0]).toMatchObject({ id: "egg", name: "Eggs", source: "running-low", reason: "Running low", score: 1 });
  });
  it("Running low comes first even when a missing item scores higher", () => {
    const recipes = [r("1", "A", ["milk", "egg"]), r("2", "B", ["milk", "flour"]), r("3", "C", ["milk", "salt"])];
    // With egg and flour ticked, A, B and C are each missing only milk (salt is assumed).
    const res = buildShoppingList(recipes, ["egg", "flour"], ["egg"], {});
    expect(res.items.map((i) => i.id)).toEqual(["egg", "milk"]);
    expect(res.items[1].source).toBe("missing");
    expect(res.items[1].reason).toBe("Missing for A, B, C");
  });
  it("fills from Missing 1 or 2 recipes when fewer than 5 are low", () => {
    const recipes = [r("1", "Pancakes", ["flour", "egg", "milk"])];
    const res = buildShoppingList(recipes, ["flour"], [], {});
    expect(res.items.map((i) => i.id).sort()).toEqual(["egg", "milk"]);
  });
  it("fill group is ordered by score then name, not by recipe order or id", () => {
    // Recipe lists sugar before egg, so any unsorted order would put sugar first.
    const recipes = [r("1", "Cake", ["flour", "sugar", "egg"])];
    const res = buildShoppingList(recipes, ["flour"], [], {});
    expect(res.items.map((i) => i.id)).toEqual(["egg", "sugar"]);
  });
  it("items from recipes missing 3 or more are not suggested", () => {
    const recipes = [r("1", "Big", ["a", "b", "c", "d"])];
    const res = buildShoppingList(recipes, ["a"], [], {});
    expect(res.items).toEqual([]);
  });
  it("ranks by score high to low", () => {
    const recipes = [r("1", "A", ["egg", "x"]), r("2", "B", ["milk", "x"]), r("3", "C", ["milk", "y"])];
    const res = buildShoppingList(recipes, [], ["egg", "milk"], {});
    // milk used by 2 recipes, egg by 1
    expect(res.items.map((i) => i.id)).toEqual(["milk", "egg"]);
  });
  it("ties are broken by name, the same way every time", () => {
    const recipes = [r("1", "A", ["sugar", "egg", "butter"])];
    const first = buildShoppingList(recipes, [], ["sugar", "egg", "butter"], {});
    const second = buildShoppingList(recipes, [], ["butter", "sugar", "egg"], {});
    expect(first.items.map((i) => i.name)).toEqual(["Butter", "Eggs", "Sugar"]);
    expect(second.items.map((i) => i.name)).toEqual(["Butter", "Eggs", "Sugar"]);
  });
  it("cooked counts change the order", () => {
    const recipes = [r("1", "A", ["egg"]), r("2", "B", ["sugar"])];
    const before = buildShoppingList(recipes, [], ["egg", "sugar"], {});
    expect(before.items.map((i) => i.id)).toEqual(["egg", "sugar"]); // tie, Eggs before Sugar by name
    const after = buildShoppingList(recipes, [], ["egg", "sugar"], { "2": 2 });
    expect(after.items.map((i) => i.id)).toEqual(["sugar", "egg"]);
    expect(after.items[0].score).toBe(3);
  });
  it("adding a recipe changes the order", () => {
    const recipes = [r("1", "A", ["egg"]), r("2", "B", ["sugar"])];
    const more = [...recipes, r("3", "C", ["sugar"])];
    expect(buildShoppingList(more, [], ["egg", "sugar"], {}).items[0].id).toBe("sugar");
  });
  it("shows at most 5, keeping the highest scores", () => {
    const ids = ["a1", "a2", "a3", "a4", "a5", "a6", "a7"];
    const recipes = [r("1", "All", ids), r("2", "Again a7", ["a7"])];
    const res = buildShoppingList(recipes, [], ids, {});
    expect(res.items).toHaveLength(5);
    expect(res.items[0].id).toBe("a7");
  });
  it("Running low fills the 5 before any missing item", () => {
    const low = ["a1", "a2", "a3", "a4", "a5"];
    const recipes = [r("1", "Near", ["a1", "z"]), r("2", "Near2", ["z", "a2"]), r("3", "Near3", ["z"])];
    const res = buildShoppingList(recipes, ["x"], low, {});
    expect(res.items.every((i) => i.source === "running-low")).toBe(true);
    expect(res.items).toHaveLength(5);
  });
  it("an item that is both low and missing appears once", () => {
    const recipes = [r("1", "Omelet", ["egg", "milk"])];
    const res = buildShoppingList(recipes, ["milk"], ["egg"], {});
    expect(res.items.map((i) => i.id)).toEqual(["egg"]);
  });
  it("never lists assumed items, repeated ids or unknown low items break nothing", () => {
    const recipes = [r("1", "A", ["salt", "egg"])];
    const res = buildShoppingList(recipes, ["egg"], ["salt", "egg", "egg", "ghost"], {});
    expect(res.items.map((i) => i.id).sort()).toEqual(["egg", "ghost"]);
    expect(res.items.find((i) => i.id === "ghost")?.score).toBe(0);
  });
});

describe("searchRecipes", () => {
  const list = [{ title: "Tomato Soup" }, { title: "Pancakes" }, { title: "Soup of the day" }];
  it("finds part of a name, ignoring case", () => {
    expect(searchRecipes(list, "SOUP")).toHaveLength(2);
    expect(searchRecipes(list, " cake")).toEqual([{ title: "Pancakes" }]);
  });
  it("returns all for an empty search and none for no match", () => {
    expect(searchRecipes(list, "  ")).toEqual(list);
    expect(searchRecipes(list, "pizza")).toEqual([]);
  });
});
