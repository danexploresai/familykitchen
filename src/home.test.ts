// Run with: npm test
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { openDB } from "idb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { exportBackup, parseBackup } from "./backup";
import { favoritesOf, filterRecipes, isFavorite, newestFirst, toggledFavorite, toggleFavoriteSaved } from "./home";
import { DB_NAME, isRecipe, loadRecipes, saveRecipes, STORE, type Recipe } from "./storage";

function recipe(id: string, title: string, createdAt = 1, favorite?: boolean): Recipe {
  return {
    id, title, photo: null, createdAt, ingredients: ["egg"], customIngredients: [], amounts: "", steps: "",
    minutes: null, servings: null, category: "Dinner", sample: false,
    ...(favorite === undefined ? {} : { favorite }),
  };
}

beforeEach(() => { vi.stubGlobal("indexedDB", new IDBFactory()); });
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

const list = [recipe("1", "Garlic Pasta"), recipe("2", "Veggie omelette"), recipe("3", "Fried rice")];

describe("search", () => {
  it("matches part of a title", () => {
    expect(filterRecipes(list, "omel").map((r) => r.id)).toEqual(["2"]);
  });
  it("ignores upper and lower case", () => {
    expect(filterRecipes(list, "GARLIC").map((r) => r.id)).toEqual(["1"]);
    expect(filterRecipes(list, "fried RICE").map((r) => r.id)).toEqual(["3"]);
  });
  it("returns nothing when there is no match", () => {
    expect(filterRecipes(list, "zzz")).toEqual([]);
  });
  it("returns everything for an empty or blank query", () => {
    expect(filterRecipes(list, "")).toEqual(list);
    expect(filterRecipes(list, "   ")).toEqual(list);
  });
  it("treats typed symbols as plain text, not a pattern", () => {
    expect(filterRecipes(list, ".*")).toEqual([]);
    expect(filterRecipes([recipe("9", "A (b)")], "(b)").length).toBe(1);
  });
});

describe("favorites", () => {
  it("a recipe without the field is not a favorite", () => {
    expect(isFavorite(recipe("1", "A"))).toBe(false);
  });
  it("toggles on and off without changing the original", () => {
    const a = recipe("1", "A");
    const on = toggledFavorite(a);
    expect(on.favorite).toBe(true);
    expect(a.favorite).toBeUndefined();
    expect(toggledFavorite(on).favorite).toBe(false);
  });
  it("favoritesOf lists only favorites, newest first", () => {
    const l = [recipe("1", "A", 1, true), recipe("2", "B", 5, false), recipe("3", "C", 3, true), recipe("4", "D", 9)];
    expect(favoritesOf(l).map((r) => r.id)).toEqual(["3", "1"]);
    expect(newestFirst(l).map((r) => r.id)).toEqual(["4", "2", "3", "1"]);
  });
  it("toggleFavoriteSaved saves it, and it is still there after a re-read", async () => {
    await saveRecipes([recipe("1", "A")]);
    const r = await toggleFavoriteSaved("1");
    expect(r.ok && r.value.favorite).toBe(true);
    const loaded = await loadRecipes();
    expect(loaded.ok && loaded.value.recipes[0].favorite).toBe(true);
    await toggleFavoriteSaved("1");
    const again = await loadRecipes();
    expect(again.ok && again.value.recipes.length).toBe(1);
    expect(again.ok && isFavorite(again.value.recipes[0])).toBe(false);
  });
  it("toggleFavoriteSaved on a missing recipe gives a message and saves nothing", async () => {
    const r = await toggleFavoriteSaved("nope");
    expect(r.ok).toBe(false);
    const loaded = await loadRecipes();
    expect(loaded.ok && loaded.value.recipes.length).toBe(0);
  });
});

describe("old recipes without the favorite field", () => {
  it("still load from storage and count as not favorite", async () => {
    // Write a recipe straight into the database exactly as an older version saved it (no favorite key).
    const db = await openDB(DB_NAME, 1, { upgrade(d) { d.createObjectStore(STORE, { keyPath: "id" }); } });
    await db.put(STORE, recipe("old", "Old one"));
    db.close();
    const loaded = await loadRecipes();
    expect(loaded.ok && loaded.value.recipes.length).toBe(1);
    expect(loaded.ok && loaded.value.dropped).toBe(0);
    expect(loaded.ok && isFavorite(loaded.value.recipes[0])).toBe(false);
  });
  it("an old backup file imports", () => {
    const text = JSON.stringify({ app: "recipe-finder", version: 1, recipes: [recipe("old", "Old one")] });
    const parsed = parseBackup(text);
    expect(parsed.ok && parsed.value.recipes.length).toBe(1);
    expect(parsed.ok && isFavorite(parsed.value.recipes[0])).toBe(false);
  });
  it("rejects a favorite that is not true/false", () => {
    expect(isRecipe({ ...recipe("1", "A"), favorite: "yes" })).toBe(false);
    expect(isRecipe({ ...recipe("1", "A"), favorite: null })).toBe(false);
    expect(isRecipe({ ...recipe("1", "A"), favorite: true })).toBe(true);
  });
  it("backup export and import keep the favorite", () => {
    const text = exportBackup([recipe("1", "A", 1, true), recipe("2", "B")]);
    const parsed = parseBackup(text);
    expect(parsed.ok && parsed.value.recipes.map(isFavorite)).toEqual([true, false]);
  });
});
