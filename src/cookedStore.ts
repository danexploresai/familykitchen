// "I cooked this": how many times each recipe was cooked and the date of the last time.
// Plain functions, no React, so Vitest can check them. Saved in localStorage under its own key.
// It follows pantryStore.ts: the storage object is passed in, every read and write is in try,
// damaged data gives a safe value, and one shared store lives for the whole session.
import { browserStorage, type KeyValueStorage } from "./pantryStore";
import type { CookedCounts } from "./types";

export const COOKED_KEY = "recipe-finder-cooked";

// The biggest count we accept. Bigger saved numbers are treated as damaged and clamped to this.
export const MAX_COOKED = 100000;

export type Cooked = {
  counts: CookedCounts; // recipe id -> times cooked (whole numbers, at least 1)
  last: Record<string, string>; // recipe id -> date last cooked, "YYYY-MM-DD" (the phone's local date)
};

export function emptyCooked(): Cooked {
  return { counts: {}, last: {} };
}

// Today's date on this phone, as "YYYY-MM-DD". Local date, never UTC (patterns.md).
export function localDate(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// Add 1 to a recipe's count and record the date. Gives a new object; the old one is not changed.
export function markCooked(c: Cooked, id: string, today: string): Cooked {
  const before = Object.hasOwn(c.counts, id) ? c.counts[id] : 0;
  return {
    counts: { ...c.counts, [id]: Math.min(before + 1, MAX_COOKED) },
    last: { ...c.last, [id]: today },
  };
}

// Only cooked entries for recipes that still exist. Used before scoring, so a deleted recipe's
// cooked history can never push an ingredient up the shopping list.
export function cookedForRecipes(c: Cooked, recipeIds: Iterable<string>): CookedCounts {
  const out: CookedCounts = {};
  for (const id of recipeIds) {
    if (Object.hasOwn(c.counts, id)) out[id] = c.counts[id];
  }
  return out;
}

// Merge for import: start from what is saved, then for every recipe in `incoming` the file's count and date
// replace the saved ones (file copy wins, same as recipes). Recipes not in the file keep their saved history.
export function mergeCooked(base: Cooked, incoming: Cooked): Cooked {
  return {
    counts: { ...base.counts, ...incoming.counts },
    last: { ...base.last, ...incoming.last },
  };
}

// Turn anything (for example damaged saved text) into a safe Cooked.
// Rules for each count: not a number, NaN, Infinity, negative or zero -> the entry is dropped;
// a fraction (2.7) is rounded down; a huge number is cut to MAX_COOKED.
// A date that is not "YYYY-MM-DD" is ignored (the count stays). "__proto__" is never accepted as an id.
export function sanitizeCooked(raw: unknown): Cooked {
  const result = emptyCooked();
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return result;
  const obj = raw as Record<string, unknown>;
  const counts = obj.counts;
  if (typeof counts !== "object" || counts === null || Array.isArray(counts)) return result;
  const dates = typeof obj.last === "object" && obj.last !== null && !Array.isArray(obj.last)
    ? (obj.last as Record<string, unknown>)
    : {};

  for (const [id, value] of Object.entries(counts as Record<string, unknown>)) {
    if (id === "__proto__" || id.length === 0 || id.length > 200) continue;
    if (typeof value !== "number" || !Number.isFinite(value)) continue;
    const whole = Math.min(Math.floor(value), MAX_COOKED);
    if (whole < 1) continue;
    result.counts[id] = whole;
    const date = Object.hasOwn(dates, id) ? dates[id] : undefined;
    if (typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)) result.last[id] = date;
  }
  return result;
}

// Read the saved data. Missing, blocked or damaged data gives an empty Cooked; it never throws.
export function loadCooked(storage: KeyValueStorage | null): { cooked: Cooked; readable: boolean } {
  if (!storage) return { cooked: emptyCooked(), readable: false };
  let text: string | null;
  try {
    text = storage.getItem(COOKED_KEY);
  } catch {
    return { cooked: emptyCooked(), readable: false };
  }
  if (text === null) return { cooked: emptyCooked(), readable: true };
  try {
    return { cooked: sanitizeCooked(JSON.parse(text)), readable: true };
  } catch {
    return { cooked: emptyCooked(), readable: true }; // not valid JSON
  }
}

// Save. Returns false when saving failed (blocked or full).
export function saveCooked(storage: KeyValueStorage | null, c: Cooked): boolean {
  if (!storage) return false;
  try {
    storage.setItem(COOKED_KEY, JSON.stringify(c));
    return true;
  } catch {
    return false;
  }
}

// Holds the current data for the screen. Same idea as the pantry store:
// re-read before each change (another tab may have changed it); after a failed save, work from memory.
export function createCookedStore(storage: KeyValueStorage | null) {
  const first = loadCooked(storage);
  let current = first.cooked;
  let memoryOnly = !first.readable;
  let saveFailed = false;

  return {
    get: (): Cooked => current,
    isMemoryOnly: (): boolean => memoryOnly || saveFailed,
    // "I cooked this" pressed: count + 1 and today's date.
    cook: (id: string, today: string = localDate()): Cooked => {
      if (!memoryOnly) current = loadCooked(storage).cooked;
      current = markCooked(current, id, today);
      if (!saveCooked(storage, current)) {
        memoryOnly = true;
        saveFailed = true;
      }
      return current;
    },
    // Import: merge a whole (already checked) Cooked into the saved one with mergeCooked.
    merge: (incoming: Cooked): Cooked => {
      if (!memoryOnly) current = loadCooked(storage).cooked;
      current = mergeCooked(current, incoming);
      if (!saveCooked(storage, current)) {
        memoryOnly = true;
        saveFailed = true;
      }
      return current;
    },
    // Called when the "storage" event says another tab changed the data.
    refresh: (): Cooked => {
      if (!memoryOnly) current = loadCooked(storage).cooked;
      return current;
    },
  };
}

export type CookedStore = ReturnType<typeof createCookedStore>;

// One store for the whole session, made on first use (so a failed save is remembered across pages).
let shared: CookedStore | null = null;
export function sharedCookedStore(): CookedStore {
  if (!shared) shared = createCookedStore(browserStorage());
  return shared;
}
