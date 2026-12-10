// Run with: npm test
import { describe, expect, it } from "vitest";
import { createOpenStore, OPEN_KEY, sanitizeOpen } from "./openStore";

// A fake storage that lives in memory. Options make it fail like a blocked or full browser.
function fakeStorage(opts: { failRead?: boolean; failWrite?: boolean } = {}) {
  const data = new Map<string, string>();
  return {
    data,
    getItem(k: string) {
      if (opts.failRead) throw new Error("blocked");
      return data.get(k) ?? null;
    },
    setItem(k: string, v: string) {
      if (opts.failWrite) throw new Error("full");
      data.set(k, v);
    },
  };
}

describe("open categories", () => {
  it("has no choice when nothing is saved", () => {
    expect(createOpenStore(fakeStorage()).load()).toBeNull();
  });

  it("is still there after a reload", () => {
    const storage = fakeStorage();
    createOpenStore(storage).save(["fruit", "dairy"]);
    expect(createOpenStore(storage).load()).toEqual(["fruit", "dairy"]);
  });

  it("remembers that everything is closed", () => {
    const storage = fakeStorage();
    createOpenStore(storage).save([]);
    expect(createOpenStore(storage).load()).toEqual([]);
  });

  it("falls back to the default when the saved text is damaged", () => {
    for (const text of ["not json", "{}", "5", "null"]) {
      const storage = fakeStorage();
      storage.data.set(OPEN_KEY, text);
      expect(createOpenStore(storage).load()).toBeNull();
    }
  });

  it("drops entries that are not names, and doubles", () => {
    expect(sanitizeOpen(["Fruit", "fruit", 3, null, {}])).toEqual(["fruit"]);
  });

  it("keeps the choice for the session when storage is blocked, full or missing", () => {
    for (const storage of [fakeStorage({ failRead: true, failWrite: true }), fakeStorage({ failWrite: true }), null]) {
      const store = createOpenStore(storage);
      store.save(["fruit"]);
      expect(store.load()).toEqual(["fruit"]);
    }
  });
});
