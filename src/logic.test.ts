// Run with: npm test
import { describe, expect, it } from "vitest";
import { add, chooseState, loadState, newState, total, undo } from "./logic";

describe("logic", () => {
  it("add puts an action on the list and the total goes up", () => {
    const s = add(add(newState(), "first"), "second");
    expect(s.actions.length).toBe(2);
    expect(total(s)).toBe(2);
  });

  it("add does not change the old state", () => {
    const before = newState();
    add(before, "x");
    expect(before.actions.length).toBe(0);
  });

  it("undo removes the last action", () => {
    const s = undo(add(add(newState(), "a"), "b"));
    expect(s.actions.map((a) => a.note)).toEqual(["a"]);
  });

  it("undo on an empty list is safe", () => {
    const s = undo(newState());
    expect(s.actions.length).toBe(0);
    expect(total(s)).toBe(0);
  });

  it("loadState keeps good data", () => {
    const raw = JSON.stringify({ actions: [{ note: "ok", amount: 1 }] });
    expect(total(loadState(raw))).toBe(1);
  });

  it("loadState survives bad values", () => {
    const empty = { actions: [] };
    expect(loadState(null)).toEqual(empty);
    expect(loadState("not json {")).toEqual(empty);
    expect(loadState("42")).toEqual(empty);
    expect(loadState('{"actions":"nope"}')).toEqual(empty);
  });

  it("loadState drops bad entries but keeps good ones", () => {
    const raw = JSON.stringify({
      actions: [null, 5, { note: "good", amount: 1 }, { note: 7, amount: 1 }, { note: "x", amount: "1" }],
    });
    expect(loadState(raw).actions).toEqual([{ note: "good", amount: 1 }]);
  });

  it("chooseState uses the saved copy when storage works", () => {
    const saved = add(newState(), "saved");
    expect(chooseState(newState(), saved, true)).toBe(saved);
  });

  it("chooseState keeps memory once saving has failed or reading is blocked", () => {
    const stale = add(newState(), "old");
    let mem = add(add(newState(), "a"), "b");
    // Writes fail, reads still give the stale copy: three Adds must reach 5, not 2.
    for (let i = 0; i < 3; i++) mem = add(chooseState(mem, stale, false), "x");
    expect(total(mem)).toBe(5);
    // Blocked storage: no readable copy, the list must not be wiped.
    expect(total(chooseState(mem, null, true))).toBe(5);
  });
});
