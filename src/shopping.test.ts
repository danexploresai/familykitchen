// Run with: npm test
import { describe, expect, it } from "vitest";
import { emptyCooked, markCooked } from "./cookedStore";
import { markBought, toggleHave, toggleLow, emptyPantry, type Pantry } from "./pantryStore";
import { shoppingFor } from "./shopping";
import type { MatchableRecipe } from "./types";

const recipe = (id: string, ingredients: string[]): MatchableRecipe => ({ id, title: id.toUpperCase(), ingredients });

describe("shoppingFor", () => {
  it("says no-recipes with no recipes", () => {
    expect(shoppingFor([], emptyPantry(), emptyCooked()).status).toBe("no-recipes");
  });
  it("says nothing-to-buy with nothing low and nothing near", () => {
    expect(shoppingFor([recipe("a", ["onion", "garlic", "rice"])], emptyPantry(), emptyCooked()).status).toBe("nothing-to-buy");
  });
  it("lists a Running low item", () => {
    const pantry = toggleLow(toggleHave(emptyPantry(), "onion"), "onion");
    const list = shoppingFor([recipe("a", ["onion"])], pantry, emptyCooked());
    expect(list.items.map((i) => i.id)).toEqual(["onion"]);
    expect(list.items[0].reason).toBe("Running low");
  });
  it("ignores a stale Running low flag for an unknown (deleted custom) ingredient id", () => {
    // "zz-custom" was a custom ingredient of a recipe that is now deleted: it is not in the ingredient list.
    const stale: Pantry = { have: ["zz-custom"], low: ["zz-custom"] };
    const list = shoppingFor([recipe("a", ["onion", "garlic", "rice"])], stale, emptyCooked());
    expect(list.items.find((i) => i.id === "zz-custom")).toBeUndefined();
    expect(list.status).toBe("nothing-to-buy");
  });
  it("still shows a custom ingredient that a saved recipe uses", () => {
    const pantry: Pantry = { have: ["zz-custom"], low: ["zz-custom"] };
    const extra = [{ id: "zz-custom", name: "Zz custom", category: "Other" }];
    const list = shoppingFor([recipe("a", ["zz-custom"])], pantry, emptyCooked(), extra);
    expect(list.items.map((i) => i.id)).toEqual(["zz-custom"]);
  });
  it("changes the order when a recipe is cooked", () => {
    const pantry = toggleLow(toggleLow(toggleHave(toggleHave(emptyPantry(), "onion"), "garlic"), "onion"), "garlic");
    const recipes = [recipe("a", ["onion"]), recipe("b", ["garlic"])];
    const before = shoppingFor(recipes, pantry, emptyCooked()).items.map((i) => i.id);
    const after = shoppingFor(recipes, pantry, markCooked(emptyCooked(), "a", "2026-12-08")).items.map((i) => i.id);
    expect(before[0]).toBe("garlic"); // tie: by name
    expect(after[0]).toBe("onion"); // cooking recipe "a" raises onion
  });
  it("changes the order when a recipe is added", () => {
    const pantry = toggleLow(toggleLow(toggleHave(toggleHave(emptyPantry(), "onion"), "garlic"), "onion"), "garlic");
    const one = shoppingFor([recipe("a", ["onion"])], pantry, emptyCooked()).items.map((i) => i.id);
    const two = shoppingFor([recipe("a", ["onion"]), recipe("b", ["garlic"]), recipe("c", ["garlic"])], pantry, emptyCooked()).items.map((i) => i.id);
    expect(two[0]).toBe("garlic");
    expect(one[0]).toBe("onion");
  });
  it("does not let a deleted recipe's cooked entry raise a score", () => {
    const pantry = toggleLow(toggleLow(toggleHave(toggleHave(emptyPantry(), "onion"), "garlic"), "onion"), "garlic");
    const recipes = [recipe("a", ["onion"]), recipe("b", ["garlic"])];
    // "gone" was deleted but still has 50 cooks saved; it must not matter.
    const cooked = markCooked(emptyCooked(), "gone", "2026-12-08");
    cooked.counts.gone = 50;
    const withGone = shoppingFor(recipes, pantry, cooked).items.map((i) => [i.id, i.score]);
    const without = shoppingFor(recipes, pantry, emptyCooked()).items.map((i) => [i.id, i.score]);
    expect(withGone).toEqual(without);
  });
});

describe("markBought", () => {
  it("clears Running low and keeps the item ticked", () => {
    const p = toggleLow(toggleHave(emptyPantry(), "onion"), "onion");
    expect(markBought(p, "onion")).toEqual({ have: ["onion"], low: [] });
  });
  it("ticks an item that was not ticked", () => {
    expect(markBought(emptyPantry(), "garlic")).toEqual({ have: ["garlic"], low: [] });
  });
  it("removes the item from the shopping list", () => {
    const p = toggleLow(toggleHave(emptyPantry(), "onion"), "onion");
    const recipes = [recipe("a", ["onion"])];
    expect(shoppingFor(recipes, markBought(p, "onion"), emptyCooked()).status).toBe("nothing-to-buy");
  });
});
