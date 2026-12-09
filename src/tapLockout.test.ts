import { describe, expect, it } from "vitest";
import { makeLockout } from "./tapLockout";

describe("makeLockout", () => {
  it("counts the first tap and ignores a second tap 200 ms later", () => {
    let t = 1000;
    const lock = makeLockout(600, () => t);
    expect(lock.tryTap()).toBe(true);
    t += 200;
    expect(lock.tryTap()).toBe(false);
  });
  it("counts a tap again once the lockout has passed", () => {
    let t = 1000;
    const lock = makeLockout(600, () => t);
    expect(lock.tryTap()).toBe(true);
    t += 600;
    expect(lock.tryTap()).toBe(true);
  });
  it("does not extend the lockout when a tap is ignored", () => {
    let t = 0;
    const lock = makeLockout(600, () => t);
    lock.tryTap();
    t = 500;
    lock.tryTap(); // ignored
    t = 650;
    expect(lock.tryTap()).toBe(true);
  });
  it("works at time zero", () => {
    const lock = makeLockout(600, () => 0);
    expect(lock.tryTap()).toBe(true);
  });
});
