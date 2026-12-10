// Remembers which Pantry categories are open. This is only how the page looks, so it is not in backups.
// Names are lowercase category names. null means "nothing chosen yet", which is different from [] (all closed).
import type { KeyValueStorage } from "./pantryStore";

export const OPEN_KEY = "recipe-finder-open-categories";
const MAX_NAMES = 500; // far more categories than anyone will have

// Turn whatever was saved into a clean list, or null if it is damaged.
export function sanitizeOpen(raw: unknown): string[] | null {
  if (!Array.isArray(raw)) return null;
  const names = raw.filter((n): n is string => typeof n === "string").map((n) => n.toLowerCase());
  return [...new Set(names)].slice(-MAX_NAMES);
}

export function createOpenStore(storage: KeyValueStorage | null) {
  let memory: string[] | null = null;
  let failed = false; // saving failed once: from then on, trust memory over the old saved value

  return {
    load(): string[] | null {
      if (failed || !storage) return memory;
      try {
        const text = storage.getItem(OPEN_KEY);
        memory = text === null ? null : sanitizeOpen(JSON.parse(text));
      } catch {
        // blocked storage or damaged text: keep what is in memory
      }
      return memory;
    },
    save(names: Iterable<string>) {
      memory = sanitizeOpen([...names]);
      try {
        storage?.setItem(OPEN_KEY, JSON.stringify(memory));
      } catch {
        failed = true; // blocked or full: remembered until the page is closed
      }
    },
  };
}

let shared: ReturnType<typeof createOpenStore> | null = null;

// One store for the whole session, so the choice is kept between pages even if it cannot be saved.
export function sharedOpenStore() {
  if (!shared) {
    let storage: KeyValueStorage | null = null;
    try {
      storage = window.localStorage; // even reading this can throw when storage is blocked
    } catch {
      storage = null;
    }
    shared = createOpenStore(storage);
  }
  return shared;
}
