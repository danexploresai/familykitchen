// Run with: npm test
import { describe, expect, it } from "vitest";
import {
  clearPantry, createPantryStore, emptyPantry, loadPantry, PANTRY_KEY, sanitizePantry, savePantry,
  toggleHave, toggleLow, visiblePantry, type KeyValueStorage,
} from "./pantryStore";

const IDS = new Set(["onion", "garlic", "rice", "salt"]);

// A fake storage that lives in memory. Options make it fail like a blocked or full browser.
function fakeStorage(opts: { failRead?: boolean; failWrite?: boolean } = {}) {
  const data = new Map<string, string>();
  const s: KeyValueStorage & { data: Map<string, string> } = {
    data,
    getItem(k) {
      if (opts.failRead) throw new Error("blocked");
      return data.get(k) ?? null;
    },
    setItem(k, v) {
      if (opts.failWrite) throw new Error("full");
      data.set(k, v);
    },
  };
  return s;
}

describe("tick and untick", () => {
  it("ticks then unticks an item", () => {
    const a = toggleHave(emptyPantry(), "onion");
    expect(a.have).toEqual(["onion"]);
    expect(toggleHave(a, "onion").have).toEqual([]);
  });
  it("does not change the pantry it was given", () => {
    const start = emptyPantry();
    toggleHave(start, "onion");
    expect(start).toEqual({ have: [], low: [] });
  });
});

describe("Running low", () => {
  it("can be set and cleared on a ticked item", () => {
    const a = toggleLow(toggleHave(emptyPantry(), "onion"), "onion");
    expect(a.low).toEqual(["onion"]);
    expect(toggleLow(a, "onion").low).toEqual([]);
  });
  it("is ignored on an item that is not ticked", () => {
    expect(toggleLow(emptyPantry(), "onion")).toEqual({ have: [], low: [] });
  });
  it("is cleared when the item is unticked", () => {
    let p = toggleHave(emptyPantry(), "onion");
    p = toggleLow(p, "onion");
    p = toggleHave(p, "onion"); // untick
    expect(p).toEqual({ have: [], low: [] });
    p = toggleHave(p, "onion"); // tick again: not low any more
    expect(p.low).toEqual([]);
  });
});

describe("clear pantry", () => {
  it("removes ticks and Running low flags", () => {
    expect(clearPantry()).toEqual({ have: [], low: [] });
  });
  it("clears the saved copy through the store", () => {
    const s = fakeStorage();
    const store = createPantryStore(s);
    store.toggleHave("onion");
    store.toggleLow("onion");
    store.clear();
    expect(store.get()).toEqual({ have: [], low: [] });
    expect(loadPantry(s, IDS).pantry).toEqual({ have: [], low: [] });
  });
});

describe("survives reload", () => {
  it("a new store reads what the old one saved", () => {
    const s = fakeStorage();
    const one = createPantryStore(s);
    one.toggleHave("onion");
    one.toggleHave("rice");
    one.toggleLow("rice");
    const two = createPantryStore(s); // like reopening the page
    expect(two.get()).toEqual({ have: ["onion", "rice"], low: ["rice"] });
  });
  it("picks up a change made by another tab before changing", () => {
    const s = fakeStorage();
    const a = createPantryStore(s);
    const b = createPantryStore(s);
    a.toggleHave("onion");
    b.toggleHave("rice");
    expect(b.get().have).toEqual(["onion", "rice"]);
  });
});

describe("bad saved data", () => {
  it("falls back to empty for corrupt text and wrong shapes", () => {
    for (const text of ["{not json", "null", "42", '"x"', "[]", '{"have":"onion"}', "{}", '{"low":["onion"]}']) {
      const s = fakeStorage();
      s.data.set(PANTRY_KEY, text);
      expect(loadPantry(s, IDS).pantry).toEqual({ have: [], low: [] });
      expect(createPantryStore(s).get()).toEqual({ have: [], low: [] });
    }
  });
  it("falls back to empty when storage is missing or blocked", () => {
    expect(loadPantry(null, IDS).pantry).toEqual({ have: [], low: [] });
    expect(loadPantry(fakeStorage({ failRead: true }), IDS).pantry).toEqual({ have: [], low: [] });
  });
  it("drops unknown ids, non-strings and repeats", () => {
    const p = sanitizePantry({ have: ["onion", "ghost", 5, null, "onion", "rice"], low: ["ghost", "rice"] }, IDS);
    expect(p).toEqual({ have: ["onion", "rice"], low: ["rice"] });
  });
  it("keeps Running low only for ticked ids", () => {
    const p = sanitizePantry({ have: ["onion"], low: ["onion", "rice"] }, IDS);
    expect(p).toEqual({ have: ["onion"], low: ["onion"] });
  });
  it("ignores a low list of the wrong type but keeps the ticks", () => {
    expect(sanitizePantry({ have: ["onion"], low: "onion" }, IDS)).toEqual({ have: ["onion"], low: [] });
  });
});

describe("ids the store does not know", () => {
  it("an unknown id saved by another tab survives a change (have and low)", () => {
    const s = fakeStorage();
    const store = createPantryStore(s); // this tab has no idea about "zz-sumac"
    s.data.set(PANTRY_KEY, JSON.stringify({ have: ["zz-sumac", "onion"], low: ["zz-sumac"] }));
    store.toggleHave("garlic");
    expect(loadPantry(s).pantry).toEqual({ have: ["zz-sumac", "onion", "garlic"], low: ["zz-sumac"] });
  });
  it("unticking an unknown id still clears its Running low", () => {
    const s = fakeStorage();
    s.data.set(PANTRY_KEY, JSON.stringify({ have: ["zz-sumac"], low: ["zz-sumac"] }));
    const store = createPantryStore(s);
    store.toggleHave("zz-sumac");
    expect(loadPantry(s).pantry).toEqual({ have: [], low: [] });
  });
  it("safe against odd names such as __proto__", () => {
    const p = sanitizePantry({ have: ["__proto__", "constructor"], low: ["__proto__"] });
    expect(p).toEqual({ have: ["__proto__", "constructor"], low: ["__proto__"] });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
  it("visiblePantry hides unknown ids without deleting them", () => {
    const p = { have: ["onion", "ghost"], low: ["ghost"] };
    expect(visiblePantry(p, IDS)).toEqual({ have: ["onion"], low: [] });
    expect(p.have).toEqual(["onion", "ghost"]);
  });
});

describe("storage problems", () => {
  it("after a failed save the same store keeps its pantry and still reports memory-only", () => {
    const store = createPantryStore(fakeStorage({ failWrite: true }));
    store.toggleHave("onion");
    expect(store.isMemoryOnly()).toBe(true);
    // later, "coming back to the page" with the same store
    expect(store.refresh().have).toEqual(["onion"]);
    expect(store.get().have).toEqual(["onion"]);
    expect(store.isMemoryOnly()).toBe(true);
  });
  it("keeps working from memory when storage is blocked", () => {
    const store = createPantryStore(fakeStorage({ failRead: true, failWrite: true }));
    store.toggleHave("onion");
    expect(store.get().have).toEqual(["onion"]);
    expect(store.isMemoryOnly()).toBe(true);
  });
  it("keeps new ticks when writes fail but reads work", () => {
    const store = createPantryStore(fakeStorage({ failWrite: true }));
    store.toggleHave("onion");
    store.toggleHave("rice"); // must not reload the stale (empty) saved copy
    expect(store.get().have).toEqual(["onion", "rice"]);
    expect(store.isMemoryOnly()).toBe(true);
  });
  it("savePantry reports failure", () => {
    expect(savePantry(fakeStorage({ failWrite: true }), emptyPantry())).toBe(false);
    expect(savePantry(null, emptyPantry())).toBe(false);
    expect(savePantry(fakeStorage(), emptyPantry())).toBe(true);
  });
});

describe("after a failed save", () => {
  it("stops writing, so another tab's ticks are not overwritten", () => {
    const data = new Map<string, string>();
    const shared = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
    let full = false;
    const forA = {
      getItem: shared.getItem,
      setItem: (k: string, v: string) => {
        if (full) throw new Error("full");
        shared.setItem(k, v);
      },
    };
    const a = createPantryStore(forA);
    const b = createPantryStore(shared);
    full = true;
    a.toggleHave("rice");
    b.toggleHave("egg");
    full = false;
    a.toggleHave("milk");
    expect(loadPantry(shared).pantry.have).toEqual(["egg"]);
    expect(a.get().have).toEqual(["rice", "milk"]);
    expect(a.isMemoryOnly()).toBe(true);
  });
});
