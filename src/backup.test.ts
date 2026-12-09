// Run with: npm test
// This import adds IndexedDB and its helper classes (IDBRequest, IDBObjectStore...) as globals.
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { exportBackup, importBackup, parseBackup } from "./backup";
import { clearRecipes, loadRecipes, saveRecipes, type Recipe } from "./storage";

const JPEG = "data:image/jpeg;base64,";
const recipe = (n: number): Recipe => ({
  id: `r${n}`, title: `Recipe ${n}`, photo: JPEG + "QUJD", createdAt: n,
  ingredients: ["egg", "milk"], customIngredients: [{ id: "my-sauce", name: "My sauce", category: "My ingredients" }],
  amounts: "2 eggs", steps: "Mix.\nCook.", minutes: 20, servings: 4, category: "Dinner", sample: false,
});

beforeEach(() => { vi.stubGlobal("indexedDB", new IDBFactory()); });
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

// Read all saved ids (helper).
async function savedIds(): Promise<string[]> {
  const r = await loadRecipes();
  return r.ok ? r.value.recipes.map((x) => x.id).sort() : [];
}

describe("round trip", () => {
  it("export, clear, import brings everything back", async () => {
    const recipes = Array.from({ length: 30 }, (_, i) => recipe(i));
    await saveRecipes(recipes);
    const loaded = await loadRecipes();
    const file = exportBackup(loaded.ok ? loaded.value.recipes : []);

    await clearRecipes();
    expect(await savedIds()).toEqual([]);

    expect(await importBackup(file)).toEqual({ ok: true, value: 30 });
    const back = await loadRecipes();
    expect(back.ok && back.value.recipes.length).toBe(30);
    // Same content, including photos.
    expect(back.ok && back.value.recipes.find((r) => r.id === "r5")).toEqual(recipes[5]);
  });

  it("importing keeps recipes that are already saved", async () => {
    await saveRecipes([recipe(1)]);
    await importBackup(exportBackup([recipe(2)]));
    expect(await savedIds()).toEqual(["r1", "r2"]);
  });
});

describe("bad import files: clear error, nothing overwritten", () => {
  const goodFile = () => JSON.parse(exportBackup([recipe(9)]));
  const cases: [string, string, RegExp][] = [
    ["empty file", "", /empty/],
    ["only spaces", "   \n ", /empty/],
    ["not JSON", "hello {", /not valid JSON/],
    ["JSON but a number", "42", /not a Recipe finder backup/],
    ["JSON null", "null", /not a Recipe finder backup/],
    ["a different app's file", JSON.stringify({ app: "other", version: 1, recipes: [] }), /not a Recipe finder backup/],
    ["wrong version", JSON.stringify({ ...goodFile(), version: 99 }), /Unknown backup version/],
    ["recipes is not a list", JSON.stringify({ ...goodFile(), recipes: "nope" }), /no recipe list/],
    ["one damaged recipe", JSON.stringify({ ...goodFile(), recipes: [recipe(9), { id: "x", title: 5 }] }), /Recipe number 2/],
    ["photo that is not a JPEG data URL", JSON.stringify({ ...goodFile(), recipes: [{ ...recipe(9), photo: "http://x/y.png" }] }), /Recipe number 1/],
    ["same id twice", JSON.stringify({ ...goodFile(), recipes: [recipe(9), recipe(9)] }), /twice/],
  ];

  for (const [name, text, message] of cases) {
    it(`${name}: refused with a clear message and saved data untouched`, async () => {
      await saveRecipes([recipe(1)]);
      const result = await importBackup(text);
      expect(result.ok).toBe(false);
      expect(!result.ok && result.error).toMatch(message);
      expect(await savedIds()).toEqual(["r1"]); // nothing added, nothing removed
    });
  }

  it("an old backup (recipes with only id, title, photo, createdAt) still imports", () => {
    const oldRecipe = { id: "o1", title: "Old", photo: null, createdAt: 1 };
    const file = JSON.stringify({ app: "recipe-finder", version: 1, recipes: [oldRecipe] });
    const parsed = parseBackup(file);
    expect(parsed.ok && parsed.value[0].ingredients).toEqual([]);
    expect(parsed.ok && parsed.value[0].sample).toBe(false);
  });

  it("parseBackup accepts a good file", () => {
    expect(parseBackup(exportBackup([recipe(1)])).ok).toBe(true);
  });

  it("an import that fails to save (storage full) leaves saved data untouched", async () => {
    await saveRecipes([recipe(1)]);
    const realPut = IDBObjectStore.prototype.put;
    let calls = 0;
    vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(function (this: IDBObjectStore, ...args: [unknown, IDBValidKey?]) {
      calls++;
      if (calls === 2) throw new DOMException("full", "QuotaExceededError");
      return realPut.apply(this, args);
    });
    const result = await importBackup(exportBackup([recipe(2), recipe(3), recipe(4)]));
    vi.restoreAllMocks();
    expect(!result.ok && result.error).toMatch(/storage is full/);
    expect(await savedIds()).toEqual(["r1"]);
  });
});
