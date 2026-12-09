// A tiny "ignore taps for a moment" helper, used so a double-tap on a button counts once.
// tryTap() returns true if this tap should count, and false if it came too soon after the last counted tap.
// Pass your own `now` function in tests so no real waiting is needed.
export function makeLockout(ms: number, now: () => number = Date.now) {
  let lockedUntil = -Infinity; // the time before which taps are ignored
  return {
    tryTap(): boolean {
      const t = now();
      if (t < lockedUntil) return false;
      lockedUntil = t + ms;
      return true;
    },
  };
}
