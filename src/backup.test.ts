/// <reference types="vite/client" />
// Run with: npm test
// This import adds IndexedDB and its helper classes (IDBRequest, IDBObjectStore...) as globals.
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { backupFileName, countWord, exportBackup, importBackup, importMessage, parseBackup } from "./backup";
import { CATALOG_KEY, createCatalogStore, effectiveIngredients, emptyCatalog, MAX_ITEMS } from "./catalogStore";
import headers from "../public/_headers?raw";
import { COOKED_KEY, MAX_COOKED, createCookedStore } from "./cookedStore";
import { PANTRY_KEY, createPantryStore, type KeyValueStorage } from "./pantryStore";
import { announceRecipesChanged, onRecipesChanged } from "./sync";
import { clearRecipes, describeError, loadRecipes, saveRecipes, type Recipe } from "./storage";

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

    const done = await importBackup(file);
    expect(done.ok && done.value.recipes).toBe(30);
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
    ["JSON but a number", "42", /not a Family Kitchen backup/],
    ["JSON null", "null", /not a Family Kitchen backup/],
    ["a different app's file", JSON.stringify({ app: "other", version: 1, recipes: [] }), /not a Family Kitchen backup/],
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
    expect(parsed.ok && parsed.value.recipes[0].ingredients).toEqual([]);
    expect(parsed.ok && parsed.value.recipes[0].sample).toBe(false);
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

// ---- Milestone 7: pantry and cooked inside the file ----

// A fake localStorage in memory. Options make it fail like a blocked or full browser.
function fakeStorage(opts: { failWrite?: boolean } = {}) {
  const data = new Map<string, string>();
  const s: KeyValueStorage & { data: Map<string, string> } = {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem(k, v) {
      if (opts.failWrite) throw new Error("full");
      data.set(k, v);
    },
  };
  return s;
}
function makeStores(storage: ReturnType<typeof fakeStorage>) {
  return { pantry: createPantryStore(storage), cooked: createCookedStore(storage) };
}
const pantry = { have: ["egg", "milk", "flour"], low: ["milk"] };
const cooked = { counts: { r1: 3, r2: 1 }, last: { r1: "2026-12-05", r2: "2026-11-30" } };

describe("round trip with pantry and cooked", () => {
  it("export, wipe everything, import brings back recipes, pantry and cooked", async () => {
    await saveRecipes([recipe(1), recipe(2)]);
    const file = exportBackup([recipe(1), recipe(2)], pantry, cooked);

    await clearRecipes();
    const storage = fakeStorage(); // a fresh, empty browser
    const stores = makeStores(storage);
    const result = await importBackup(file, stores);

    expect(result).toEqual({ ok: true, value: { recipes: 2, pantryRestored: true, cookedEntries: 2, localSaved: true } });
    expect(await savedIds()).toEqual(["r1", "r2"]);
    expect(JSON.parse(storage.data.get(PANTRY_KEY)!)).toEqual(pantry);
    expect(JSON.parse(storage.data.get(COOKED_KEY)!)).toEqual(cooked);
    expect(stores.pantry.get()).toEqual(pantry);
    expect(stores.cooked.get()).toEqual(cooked);
  });

  it("favorites and photos survive the round trip", async () => {
    const fav = { ...recipe(7), favorite: true };
    await saveRecipes([fav]);
    const file = exportBackup((await loadRecipes()).ok ? [fav] : [], pantry, cooked);
    await clearRecipes();
    await importBackup(file, makeStores(fakeStorage()));
    const back = await loadRecipes();
    expect(back.ok && back.value.recipes[0]).toEqual(fav);
  });

  it("pantry is replaced and cooked is merged (file copy wins)", async () => {
    const storage = fakeStorage();
    storage.setItem(PANTRY_KEY, JSON.stringify({ have: ["sugar"], low: ["sugar"] }));
    storage.setItem(COOKED_KEY, JSON.stringify({ counts: { r1: 9, r3: 4 }, last: { r1: "2026-01-01", r3: "2026-02-02" } }));
    const stores = makeStores(storage);
    await importBackup(exportBackup([recipe(1)], pantry, cooked), stores);
    expect(stores.pantry.get()).toEqual(pantry); // sugar is gone
    expect(stores.cooked.get().counts).toEqual({ r1: 3, r2: 1, r3: 4 }); // r1 from the file, r3 kept
    expect(stores.cooked.get().last.r1).toBe("2026-12-05");
  });

  it("an old version 1 file (recipes only) still imports and leaves pantry and cooked alone", async () => {
    const storage = fakeStorage();
    storage.setItem(PANTRY_KEY, JSON.stringify(pantry));
    const stores = makeStores(storage);
    const v1 = JSON.stringify({ app: "recipe-finder", version: 1, recipes: [recipe(5)], pantry: { have: [] } });
    const result = await importBackup(v1, stores);
    expect(result.ok && result.value.pantryRestored).toBe(false);
    expect(stores.pantry.get()).toEqual(pantry);
    expect(await savedIds()).toEqual(["r5"]);
  });

  it("a version 2 file without pantry or cooked changes only the recipes", async () => {
    const stores = makeStores(fakeStorage());
    stores.pantry.toggleHave("egg");
    await importBackup(exportBackup([recipe(1)]), stores);
    expect(stores.pantry.get().have).toEqual(["egg"]);
  });

  it("a count above the limit is cut to MAX_COOKED, a zero count is dropped", () => {
    const file = exportBackup([recipe(1)], pantry, { counts: { r1: 99999999, r2: 0 }, last: {} });
    const parsed = parseBackup(file);
    expect(parsed.ok && parsed.value.cooked?.counts).toEqual({ r1: MAX_COOKED });
  });

  it("when this browser cannot save, recipes are restored but localSaved is false", async () => {
    const stores = makeStores(fakeStorage({ failWrite: true }));
    const result = await importBackup(exportBackup([recipe(1)], pantry, cooked), stores);
    expect(result.ok && result.value.localSaved).toBe(false);
    expect(stores.pantry.get()).toEqual(pantry); // still shown from memory
    expect(await savedIds()).toEqual(["r1"]);
  });
});

describe("bad pantry or cooked parts: refused, nothing changed anywhere", () => {
  const base = () => JSON.parse(exportBackup([recipe(9)], pantry, cooked));
  const cases: [string, object, RegExp][] = [
    ["negative cooked count", { ...base(), cooked: { counts: { r1: -1 }, last: {} } }, /cooked history/],
    ["fractional cooked count", { ...base(), cooked: { counts: { r1: 2.5 }, last: {} } }, /cooked history/],
    ["text cooked count", { ...base(), cooked: { counts: { r1: "3" }, last: {} } }, /cooked history/],
    ["null cooked count", { ...base(), cooked: { counts: { r1: null }, last: {} } }, /cooked history/],
    ["cooked is a list", { ...base(), cooked: [] }, /cooked history/],
    ["cooked counts is a list", { ...base(), cooked: { counts: [1] } }, /cooked history/],
    ["cooked date is not a date", { ...base(), cooked: { counts: { r1: 1 }, last: { r1: "yesterday" } } }, /cooked history/],
    ["pantry is a string", { ...base(), pantry: "eggs" }, /pantry/],
    ["pantry has no have list", { ...base(), pantry: { low: [] } }, /pantry/],
    ["pantry have holds numbers", { ...base(), pantry: { have: [1, 2], low: [] } }, /pantry/],
    ["pantry low is not a list", { ...base(), pantry: { have: ["egg"], low: "egg" } }, /pantry/],
    ["pantry is null", { ...base(), pantry: null }, /pantry/],
  ];
  for (const [name, file, message] of cases) {
    it(`${name}`, async () => {
      await saveRecipes([recipe(1)]);
      const storage = fakeStorage();
      storage.setItem(PANTRY_KEY, JSON.stringify({ have: ["sugar"], low: [] }));
      const stores = makeStores(storage);
      const before = [...storage.data.entries()];
      const result = await importBackup(JSON.stringify(file), stores);
      expect(result.ok).toBe(false);
      expect(!result.ok && result.error).toMatch(message);
      expect(await savedIds()).toEqual(["r1"]); // no recipe added
      expect([...storage.data.entries()]).toEqual(before); // localStorage untouched
      expect(stores.pantry.get().have).toEqual(["sugar"]);
      expect(stores.cooked.get()).toEqual({ counts: {}, last: {} });
    });
  }

  it("partial shapes: wrong top-level types are refused without touching anything", async () => {
    await saveRecipes([recipe(1)]);
    const stores = makeStores(fakeStorage());
    for (const text of ["[]", "true", '"text"', "{}", '{"app":"recipe-finder"}', '{"app":"recipe-finder","version":2}',
      '{"app":"recipe-finder","version":"2","recipes":[]}', '{"app":"recipe-finder","version":1.5,"recipes":[]}']) {
      const r = await importBackup(text, stores);
      expect(r.ok).toBe(false);
    }
    expect(await savedIds()).toEqual(["r1"]);
  });

  it("empty and bad JSON files change nothing", async () => {
    await saveRecipes([recipe(1)]);
    const storage = fakeStorage();
    const stores = makeStores(storage);
    for (const text of ["", "  ", "{not json", "\u0000"]) expect((await importBackup(text, stores)).ok).toBe(false);
    expect(storage.data.size).toBe(0);
    expect(await savedIds()).toEqual(["r1"]);
  });

  it("recipes that fail to save leave pantry and cooked unchanged", async () => {
    await saveRecipes([recipe(1)]);
    vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(() => { throw new DOMException("full", "QuotaExceededError"); });
    const storage = fakeStorage();
    const stores = makeStores(storage);
    const result = await importBackup(exportBackup([recipe(2)], pantry, cooked), stores);
    vi.restoreAllMocks();
    expect(result.ok).toBe(false);
    expect(storage.data.size).toBe(0);
    expect(await savedIds()).toEqual(["r1"]);
  });

  it("__proto__ as a cooked id does not pollute anything", () => {
    const text = '{"app":"recipe-finder","version":2,"recipes":[],"cooked":{"counts":{"__proto__":5,"r1":1},"last":{}}}';
    const parsed = parseBackup(text);
    expect(parsed.ok && parsed.value.cooked?.counts).toEqual({ r1: 1 });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("sync between tabs", () => {
  it("a change announced on the channel reaches a listener", async () => {
    let calls = 0;
    const stop = onRecipesChanged(() => { calls++; });
    announceRecipesChanged();
    await new Promise((r) => setTimeout(r, 50));
    stop();
    expect(calls).toBe(1);
  });

  it("works (does nothing) when BroadcastChannel is missing", () => {
    vi.stubGlobal("BroadcastChannel", undefined);
    expect(() => announceRecipesChanged()).not.toThrow();
    expect(() => onRecipesChanged(() => {})()).not.toThrow();
  });
});

describe("backup file name and wording", () => {
  it("uses the local date, even late in the evening", () => {
    expect(backupFileName(new Date(2026, 11, 9, 23, 30))).toBe("family-kitchen-backup-2026-12-09.json");
  });

  it("uses singular and plural correctly", () => {
    expect(countWord(1, "recipe", "recipes")).toBe("1 recipe");
    expect(countWord(2, "recipe", "recipes")).toBe("2 recipes");
    const one = importMessage({ recipes: 1, pantryRestored: false, cookedEntries: 1, localSaved: true });
    expect(one).toBe("Imported 1 recipe, cooked history for 1 recipe.");
    const many = importMessage({ recipes: 3, pantryRestored: true, cookedEntries: 2, localSaved: true });
    expect(many).toBe("Imported 3 recipes, the pantry, cooked history for 2 recipes.");
  });
});

describe("read-failure wording", () => {
  it("a read failure does not say nothing was saved; a save failure still does", async () => {
    vi.stubGlobal("indexedDB", undefined);
    const read = await loadRecipes();
    expect(!read.ok && read.error).toMatch(/may be out of date/);
    expect(!read.ok && read.error).not.toMatch(/Nothing was saved/);
    expect(describeError(new Error("x"))).toMatch(/Nothing was saved/);
    vi.unstubAllGlobals();
  });
});

// ---- Version 3: the ingredient list (catalog) inside the file ----

const catalog = {
  deleted: ["onion", "egg"], deletedCategories: ["Fruit"], categories: ["Japanese"],
  items: [{ id: "nori", name: "Nori", category: "Japanese" }],
};
const mine = { ...emptyCatalog(), categories: ["Mine"] };

// Stores over one fake browser that already has its own ingredient list.
function withCatalog(text = JSON.stringify(mine)) {
  const storage = fakeStorage();
  storage.data.set(CATALOG_KEY, text);
  return { storage, stores: { ...makeStores(storage), catalog: createCatalogStore(storage) } };
}

describe("backup version 3", () => {
  it("replaces the ingredient list, and a deleted built-in an imported recipe uses is listed", async () => {
    const { storage, stores } = withCatalog();
    const file = exportBackup([recipe(1)], pantry, cooked, catalog);
    expect(JSON.parse(file).version).toBe(3);
    const result = await importBackup(file, stores);
    expect(result.ok && result.value.catalogRestored).toBe(true);
    expect(result.ok && importMessage(result.value)).toContain("the ingredient list");
    expect(JSON.parse(storage.data.get(CATALOG_KEY)!)).toEqual(catalog);
    const ids = effectiveIngredients(stores.catalog.get(), [recipe(1)]).map((i) => i.id);
    expect(ids).toEqual(expect.arrayContaining(["egg", "milk", "nori"]));
    expect(ids).not.toContain("onion");
  });

  it("version 1 and 2 files leave the ingredient list as it is", async () => {
    for (const version of [1, 2]) {
      const { stores } = withCatalog();
      const file = JSON.stringify({ app: "recipe-finder", version, recipes: [recipe(1)], catalog });
      expect((await importBackup(file, stores)).ok).toBe(true);
      expect(stores.catalog.get()).toEqual(mine);
    }
  });

  const big = Array.from({ length: MAX_ITEMS + 1 }, (_, n) => ({ id: `i${n}`, name: "x", category: "Fruit" }));
  // Within the count and length limits, but each of these characters takes 6 in the saved text.
  const wide = "a" + String.fromCharCode(1).repeat(59);
  const heavy = big.slice(0, MAX_ITEMS).map((i) => ({ ...i, name: wide, category: wide }));
  for (const [name, bad] of [
    ["not an object", 5],
    ["a missing list", { items: [] }],
    ["a long name", { ...catalog, categories: ["x".repeat(61)] }],
    ["too many items", { ...catalog, items: big }],
    ["too much text", { ...catalog, items: heavy }],
  ] as const) {
    it(`a catalog with ${name} refuses the whole file`, async () => {
      await saveRecipes([recipe(9)]);
      const { storage, stores } = withCatalog();
      const before = [...storage.data];
      const file = JSON.stringify({ app: "recipe-finder", version: 3, recipes: [recipe(1)], pantry, catalog: bad });
      const result = await importBackup(file, stores);
      expect(!result.ok && result.error).toMatch(/ingredient list/);
      expect(await savedIds()).toEqual(["r9"]);
      expect([...storage.data]).toEqual(before);
    });
  }

  it("does not write over a damaged saved list, and says it was not saved", async () => {
    const { storage, stores } = withCatalog("{nonsense");
    const result = await importBackup(exportBackup([recipe(1)], pantry, cooked, catalog), stores);
    expect(result.ok && result.value.localSaved).toBe(false);
    expect(storage.data.get(CATALOG_KEY)).toBe("{nonsense");
  });
});

describe("security headers", () => {
  it("allow only the app's own scripts and no framing", () => {
    expect(headers).toContain("script-src 'self';");
    expect(headers).toContain("frame-ancestors 'none'");
    expect(headers).not.toContain("unsafe-");
  });
});
