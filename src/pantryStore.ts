// The pantry: which ingredients are ticked ("have") and which of those are "Running low".
// Plain functions, no React, so Vitest can check them. Saved in localStorage as one small JSON value.
// The storage object is passed in, so tests can use a fake one (patterns.md: every read/write is in try).

export const PANTRY_KEY = "recipe-finder-pantry";

export type Pantry = {
  have: string[]; // ticked ingredient ids
  low: string[]; // ticked ids that are also flagged "Running low" (always a subset of have)
};

// The part of localStorage we use.
export type KeyValueStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

export function emptyPantry(): Pantry {
  return { have: [], low: [] };
}

// Tick or untick one item. Unticking also clears its Running low flag.
export function toggleHave(p: Pantry, id: string): Pantry {
  if (p.have.includes(id)) {
    return { have: p.have.filter((x) => x !== id), low: p.low.filter((x) => x !== id) };
  }
  return { have: [...p.have, id], low: p.low };
}

// Flip "Running low". Only allowed on ticked items; for an unticked item nothing changes.
export function toggleLow(p: Pantry, id: string): Pantry {
  if (!p.have.includes(id)) return p;
  return { have: p.have, low: p.low.includes(id) ? p.low.filter((x) => x !== id) : [...p.low, id] };
}

// "Bought" on the shopping list: make sure the item is ticked and clear its Running low flag.
export function markBought(p: Pantry, id: string): Pantry {
  return {
    have: p.have.includes(id) ? p.have : [...p.have, id],
    low: p.low.filter((x) => x !== id),
  };
}

// Clear pantry: untick everything and drop all Running low flags.
export function clearPantry(): Pantry {
  return emptyPantry();
}

// Turn anything (for example damaged saved text) into a safe Pantry.
// Wrong shape gives an empty pantry. Ids that are not (short) strings are dropped, repeats are removed,
// and Running low is kept only for ticked ids. When validIds is given, ids not in it are dropped too.
// The store itself passes no validIds, so ids it does not know (for example a custom ingredient ticked in
// another tab) are kept and never wiped by a save. Ids are only held in arrays and Sets, so names like
// "__proto__" are harmless.
export function sanitizePantry(raw: unknown, validIds?: ReadonlySet<string>): Pantry {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return emptyPantry();
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.have)) return emptyPantry();
  const clean = (list: unknown[]): string[] => [
    ...new Set(list.filter((x): x is string => typeof x === "string" && x.length > 0 && x.length <= 200 && (!validIds || validIds.has(x)))),
  ];
  const have = clean(obj.have);
  const low = Array.isArray(obj.low) ? clean(obj.low).filter((id) => have.includes(id)) : [];
  return { have, low };
}

// Read the saved pantry. Missing, blocked or damaged data gives an empty pantry; it never throws.
export function loadPantry(storage: KeyValueStorage | null, validIds?: ReadonlySet<string>): { pantry: Pantry; readable: boolean } {
  if (!storage) return { pantry: emptyPantry(), readable: false };
  let text: string | null;
  try {
    text = storage.getItem(PANTRY_KEY);
  } catch {
    return { pantry: emptyPantry(), readable: false };
  }
  if (text === null) return { pantry: emptyPantry(), readable: true };
  try {
    return { pantry: sanitizePantry(JSON.parse(text), validIds), readable: true };
  } catch {
    return { pantry: emptyPantry(), readable: true }; // not valid JSON
  }
}

// Save the pantry. Returns false when saving failed (blocked or full).
export function savePantry(storage: KeyValueStorage | null, p: Pantry): boolean {
  if (!storage) return false;
  try {
    storage.setItem(PANTRY_KEY, JSON.stringify(p));
    return true;
  } catch {
    return false;
  }
}

// The browser's localStorage, or null when even touching it throws (blocked).
export function browserStorage(): KeyValueStorage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

// What the screen shows and matches: only ids that are in the ingredient list it knows about.
// (Unknown ids stay saved, they are just not shown.)
export function visiblePantry(p: Pantry, validIds: ReadonlySet<string>): Pantry {
  return { have: p.have.filter((id) => validIds.has(id)), low: p.low.filter((id) => validIds.has(id)) };
}

// Drop the tick and "Running low" flag of items that were removed from the ingredient list.
export function forgetItems(p: Pantry, ids: string[]): Pantry {
  const gone = new Set(ids);
  return { have: p.have.filter((id) => !gone.has(id)), low: p.low.filter((id) => !gone.has(id)) };
}

// A small object that holds the current pantry for the screen.
// - Before every change it re-reads storage (another open tab may have changed it).
// - Once a save has failed it stops re-reading and works from memory, so changes are not lost.
export function createPantryStore(storage: KeyValueStorage | null) {
  const first = loadPantry(storage);
  let current = first.pantry;
  let memoryOnly = !first.readable; // true when storage can't be used: warn and keep going in memory
  let saveFailed = false;

  // Apply a change, save it, and return the new pantry.
  function change(update: (p: Pantry) => Pantry): Pantry {
    if (!memoryOnly) current = loadPantry(storage).pantry; // pick up changes from another tab
    current = update(current);
    // After one failed save we stop writing: our copy may be missing another tab's changes.
    if (!memoryOnly && !savePantry(storage, current)) {
      memoryOnly = true;
      saveFailed = true;
    }
    return current;
  }

  return {
    get: (): Pantry => current,
    // True when changes are not being remembered (storage blocked or full).
    isMemoryOnly: (): boolean => memoryOnly || saveFailed,
    toggleHave: (id: string) => change((p) => toggleHave(p, id)),
    toggleLow: (id: string) => change((p) => toggleLow(p, id)),
    bought: (id: string) => change((p) => markBought(p, id)),
    clear: () => change(() => clearPantry()),
    // Items deleted from the list. change() re-reads storage first.
    forget: (ids: string[]) => change((p) => forgetItems(p, ids)),
    // Import: put a whole (already checked) pantry in place of the current one.
    replace: (next: Pantry) => change(() => next),
    // Called when the "storage" event says another tab changed the pantry.
    refresh: (): Pantry => {
      if (!memoryOnly) current = loadPantry(storage).pantry;
      return current;
    },
  };
}

export type PantryStore = ReturnType<typeof createPantryStore>;

// One store for the whole session, made on first use. Pages come and go, but the store stays, so after a
// failed save the in-memory pantry and the "cannot be saved" warning survive leaving and returning.
let shared: PantryStore | null = null;
export function sharedPantryStore(): PantryStore {
  if (!shared) shared = createPantryStore(browserStorage());
  return shared;
}
