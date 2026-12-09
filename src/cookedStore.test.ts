// Run with: npm test
import { describe, expect, it } from "vitest";
import {
  COOKED_KEY, MAX_COOKED, cookedForRecipes, createCookedStore, emptyCooked, loadCooked, localDate,
  markCooked, sanitizeCooked, saveCooked,
} from "./cookedStore";
import type { KeyValueStorage } from "./pantryStore";

// A fake storage in memory. Options make it fail like a blocked or full browser.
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

describe("markCooked", () => {
  it("starts at 1 and counts up, with the date", () => {
    const a = markCooked(emptyCooked(), "r1", "2026-12-01");
    expect(a.counts).toEqual({ r1: 1 });
    const b = markCooked(a, "r1", "2026-12-08");
    expect(b.counts.r1).toBe(2);
    expect(b.last.r1).toBe("2026-12-08");
  });
  it("does not change the object it was given", () => {
    const start = emptyCooked();
    markCooked(start, "r1", "2026-12-01");
    expect(start).toEqual({ counts: {}, last: {} });
  });
});

describe("localDate", () => {
  it("uses the local date parts, padded", () => {
    expect(localDate(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });
});

describe("sanitizeCooked (damaged data)", () => {
  it("gives empty for wrong shapes", () => {
    for (const bad of [null, undefined, 5, "x", [], { counts: [] }, { counts: "no" }, {}]) {
      expect(sanitizeCooked(bad)).toEqual(emptyCooked());
    }
  });
  it("drops negative, zero, NaN-like and non-number counts; rounds fractions down", () => {
    const c = sanitizeCooked({ counts: { a: -3, b: 0, c: "5", d: 2.7, e: null, f: 4, g: 0.5, h: true } });
    expect(c.counts).toEqual({ d: 2, f: 4 });
  });
  it("clamps huge numbers", () => {
    expect(sanitizeCooked({ counts: { a: 1e12 } }).counts.a).toBe(MAX_COOKED);
  });
  it("ignores bad dates but keeps the count", () => {
    const c = sanitizeCooked({ counts: { a: 1, b: 2 }, last: { a: "yesterday", b: "2026-12-08" } });
    expect(c.counts).toEqual({ a: 1, b: 2 });
    expect(c.last).toEqual({ b: "2026-12-08" });
  });
  it("does not accept __proto__ as an id", () => {
    const c = sanitizeCooked(JSON.parse('{"counts":{"__proto__":3,"ok":1}}'));
    expect(Object.keys(c.counts)).toEqual(["ok"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("saving and loading", () => {
  it("round-trips", () => {
    const s = fakeStorage();
    const c = markCooked(emptyCooked(), "r1", "2026-12-08");
    expect(saveCooked(s, c)).toBe(true);
    expect(loadCooked(s).cooked).toEqual(c);
  });
  it("damaged text gives empty data and does not throw", () => {
    const s = fakeStorage();
    s.data.set(COOKED_KEY, "{not json");
    expect(loadCooked(s)).toEqual({ cooked: emptyCooked(), readable: true });
  });
  it("blocked storage is reported, not thrown", () => {
    expect(loadCooked(fakeStorage({ failRead: true })).readable).toBe(false);
    expect(loadCooked(null).readable).toBe(false);
    expect(saveCooked(fakeStorage({ failWrite: true }), emptyCooked())).toBe(false);
  });
});

describe("createCookedStore", () => {
  it("remembers between visits (a new store reads what was saved)", () => {
    const s = fakeStorage();
    createCookedStore(s).cook("r1", "2026-12-08");
    expect(createCookedStore(s).get().counts).toEqual({ r1: 1 });
  });
  it("picks up a change made by another tab before adding", () => {
    const s = fakeStorage();
    const a = createCookedStore(s);
    const b = createCookedStore(s);
    a.cook("r1", "2026-12-08");
    b.cook("r1", "2026-12-09");
    expect(b.get().counts.r1).toBe(2);
  });
  it("keeps working from memory after a failed save", () => {
    const store = createCookedStore(fakeStorage({ failWrite: true }));
    store.cook("r1", "2026-12-08");
    expect(store.isMemoryOnly()).toBe(true);
    store.cook("r1", "2026-12-09");
    expect(store.get().counts.r1).toBe(2);
  });
  it("works with blocked storage", () => {
    const store = createCookedStore(fakeStorage({ failRead: true }));
    expect(store.isMemoryOnly()).toBe(true);
    expect(store.cook("r1", "2026-12-08").counts.r1).toBe(1);
  });
});

describe("cookedForRecipes", () => {
  it("leaves out recipes that no longer exist", () => {
    const c = markCooked(markCooked(emptyCooked(), "gone", "2026-12-08"), "here", "2026-12-08");
    expect(cookedForRecipes(c, ["here"])).toEqual({ here: 1 });
  });
});
