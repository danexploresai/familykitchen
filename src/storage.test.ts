// Run with: npm test
// fake-indexeddb is a pretend IndexedDB that works in Node, so no browser is needed.
// This import adds IndexedDB and its helper classes (IDBRequest, IDBObjectStore...) as globals.
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { openDB } from "idb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearRecipes, DB_NAME, deleteRecipe, isRecipe, upgradeRecipe, loadRecipes, saveRecipes, STORE, type Recipe } from "./storage";

const JPEG = "data:image/jpeg;base64,";

// Make a test recipe. photoBytes is the size of the fake photo text.
function recipe(n: number, photoBytes = 100): Recipe {
  return {
    id: `r${n}`, title: `Recipe ${n}`, photo: JPEG + "A".repeat(photoBytes), createdAt: 1000 + n,
    ingredients: ["egg"], customIngredients: [], amounts: "", steps: "", minutes: null, servings: null,
    category: "Dinner", sample: false,
  };
}

beforeEach(() => {
  // A brand-new empty database for every test, so tests can't affect each other.
  vi.stubGlobal("indexedDB", new IDBFactory());
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("saving and loading", () => {
  it("starts empty", async () => {
    const r = await loadRecipes();
    expect(r).toEqual({ ok: true, value: { recipes: [], dropped: 0 } });
  });

  it("saves 30 recipes with big photos and reads them all back", async () => {
    const recipes = Array.from({ length: 30 }, (_, i) => recipe(i, 1_500_000));
    const saved = await saveRecipes(recipes);
    expect(saved).toEqual({ ok: true, value: 30 });
    const loaded = await loadRecipes();
    expect(loaded.ok && loaded.value.recipes.length).toBe(30);
    expect(loaded.ok && loaded.value.dropped).toBe(0);
    // Photos come back unchanged.
    expect(loaded.ok && loaded.value.recipes.find((r) => r.id === "r7")?.photo).toBe(recipes[7].photo);
  });

  it("can hold a single 5 MB photo", async () => {
    await saveRecipes([recipe(1, 5_000_000)]);
    const loaded = await loadRecipes();
    expect(loaded.ok && loaded.value.recipes[0].photo?.length).toBe(JPEG.length + 5_000_000);
  });

  it("data survives 'reload' (a new connection to the same database)", async () => {
    await saveRecipes([recipe(1), recipe(2)]);
    // Each call opens its own connection, so this is the same as reopening the page.
    const again = await loadRecipes();
    expect(again.ok && again.value.recipes.map((r) => r.id)).toEqual(["r2", "r1"]); // newest first
  });

  it("saving an existing id replaces it", async () => {
    await saveRecipes([recipe(1)]);
    await saveRecipes([{ ...recipe(1), title: "Changed" }]);
    const loaded = await loadRecipes();
    expect(loaded.ok && loaded.value.recipes.map((r) => r.title)).toEqual(["Changed"]);
  });

  it("clear removes everything", async () => {
    await saveRecipes([recipe(1), recipe(2)]);
    expect((await clearRecipes()).ok).toBe(true);
    const loaded = await loadRecipes();
    expect(loaded.ok && loaded.value.recipes).toEqual([]);
  });
});

describe("refusing invalid recipes", () => {
  it("refuses the whole batch and writes nothing if one recipe is invalid", async () => {
    const bad = { ...recipe(2), photo: "data:," }; // a broken photo
    const r = await saveRecipes([recipe(1), bad]);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toMatch(/Nothing was saved/);
    const loaded = await loadRecipes();
    expect(loaded).toEqual({ ok: true, value: { recipes: [], dropped: 0 } });
  });
});

describe("when storage goes wrong", () => {
  it("IndexedDB blocked: every call gives a clear error and does not throw", async () => {
    vi.stubGlobal("indexedDB", undefined); // what a browser that blocks it looks like
    for (const result of [await saveRecipes([recipe(1)]), await loadRecipes(), await clearRecipes()]) {
      expect(result.ok).toBe(false);
      expect(!result.ok && result.error).toMatch(/Nothing was saved|Storage problem/);
    }
  });

  it("IndexedDB refuses to open (open throws)", async () => {
    vi.stubGlobal("indexedDB", {
      open() { throw new DOMException("denied", "SecurityError"); },
    });
    const r = await loadRecipes();
    expect(!r.ok && r.error).toMatch(/blocking saved data/);
  });

  it("write fails (storage full): says so, and saves none of the batch", async () => {
    await saveRecipes([recipe(1)]); // one recipe is already safely saved
    // Make the 3rd write in the batch fail the way a full disk does.
    const realPut = IDBObjectStore.prototype.put;
    let calls = 0;
    vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(function (this: IDBObjectStore, ...args: [unknown, IDBValidKey?]) {
      calls++;
      if (calls === 3) throw new DOMException("full", "QuotaExceededError");
      return realPut.apply(this, args);
    });
    const r = await saveRecipes([recipe(10), recipe(11), recipe(12), recipe(13)]);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toMatch(/storage is full/);
    vi.restoreAllMocks();
    // Only the first recipe is still there: the failed batch left nothing half-saved.
    const loaded = await loadRecipes();
    expect(loaded.ok && loaded.value.recipes.map((x) => x.id)).toEqual(["r1"]);
  });
});

describe("damaged saved data", () => {
  it("drops bad entries, keeps good ones, and counts what it dropped", async () => {
    await saveRecipes([recipe(1)]);
    // Write rubbish straight into the box, the way a bug or old version could.
    const db = await openDB(DB_NAME, 1);
    await db.put(STORE, { id: "bad1", title: 5, photo: null, createdAt: 1 });          // title wrong type
    await db.put(STORE, { id: "bad2", title: "x", photo: "http://evil/x.png", createdAt: 1 }); // photo not a JPEG data URL
    await db.put(STORE, { id: "bad3", title: "x", photo: null });                          // no createdAt
    await db.put(STORE, { id: "bad4" });                                                   // almost nothing there
    await db.put(STORE, { id: "ok2", title: "No photo", photo: null, createdAt: 5 });
    db.close();

    const loaded = await loadRecipes();
    expect(loaded.ok).toBe(true);
    expect(loaded.ok && loaded.value.recipes.map((r) => r.id).sort()).toEqual(["ok2", "r1"]);
    expect(loaded.ok && loaded.value.dropped).toBe(4);
  });
});

describe("deleting a recipe", () => {
  it("removes only that recipe", async () => {
    await saveRecipes([recipe(1), recipe(2)]);
    expect((await deleteRecipe("r1")).ok).toBe(true);
    const loaded = await loadRecipes();
    expect(loaded.ok && loaded.value.recipes.map((r) => r.id)).toEqual(["r2"]);
  });

  it("deleting an id that does not exist is not an error", async () => {
    expect((await deleteRecipe("nope")).ok).toBe(true);
  });

  it("blocked storage gives a clear error", async () => {
    vi.stubGlobal("indexedDB", undefined);
    const r = await deleteRecipe("r1");
    expect(!r.ok && r.error).toMatch(/Storage problem/);
  });
});

describe("recipes saved by the old prototype (only id, title, photo, createdAt)", () => {
  const old = { id: "old1", title: "Old one", photo: null, createdAt: 5 };

  it("are filled in with empty fields and still load", async () => {
    const db = await openDB(DB_NAME, 1, { upgrade(d) { d.createObjectStore(STORE, { keyPath: "id" }); } });
    await db.put(STORE, old);
    db.close();
    const loaded = await loadRecipes();
    expect(loaded.ok && loaded.value.dropped).toBe(0);
    expect(loaded.ok && loaded.value.recipes[0]).toEqual({
      ...old, ingredients: [], customIngredients: [], amounts: "", steps: "",
      minutes: null, servings: null, category: "", sample: false,
    });
  });

  it("upgradeRecipe leaves wrong-typed fields alone so isRecipe still refuses them", () => {
    expect(isRecipe(upgradeRecipe({ ...old, ingredients: "egg" }))).toBe(false);
    expect(isRecipe(upgradeRecipe({ ...old, minutes: "ten" }))).toBe(false);
    expect(isRecipe(upgradeRecipe({ ...old, customIngredients: [{ id: 1 }] }))).toBe(false);
    expect(isRecipe(upgradeRecipe(old))).toBe(true);
  });

  it("a new recipe with a missing field is refused when saving", async () => {
    const half = { id: "x", title: "x", photo: null, createdAt: 1 } as unknown as Recipe;
    expect((await saveRecipes([half])).ok).toBe(false);
  });
});
