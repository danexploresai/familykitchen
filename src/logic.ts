// The "brain": pure functions with no React and no browser code, so Vitest can check them.
// State is a list of actions. The total is worked out from the list, so Undo just removes the last one.

export type Action = { note: string; amount: number };
export type State = { actions: Action[] };

// A fresh, empty state.
export function newState(): State {
  return { actions: [] };
}

// Add one action. Returns a NEW state (the old one is left alone).
export function add(state: State, note: string): State {
  const clean = String(note || "").trim().slice(0, 40);
  return { ...state, actions: [...state.actions, { note: clean, amount: 1 }] };
}

// Decide which state a change should start from. Normally that is the saved copy (another open tab
// may have changed it). But if saving has failed, or the saved copy couldn't be read (null), keep
// working from memory, or the list would be wiped / new actions lost.
export function chooseState(current: State, saved: State | null, storageOk: boolean): State {
  if (!storageOk || saved === null) return current;
  return saved;
}

// Remove the last action. Does nothing if the list is empty.
export function undo(state: State): State {
  if (state.actions.length === 0) return state;
  return { ...state, actions: state.actions.slice(0, -1) };
}

// Work out the total from the list.
export function total(state: State): number {
  return state.actions.reduce((sum, a) => sum + a.amount, 0);
}

// Turn saved text back into a state. Anything that doesn't fit is dropped; bad data gives an empty state.
export function loadState(raw: string | null): State {
  let data: unknown;
  try {
    data = JSON.parse(raw as string);
  } catch {
    return newState();
  }
  if (!data || typeof data !== "object" || !Array.isArray((data as { actions?: unknown }).actions)) {
    return newState();
  }
  const actions = ((data as { actions: unknown[] }).actions)
    .filter((a): a is Action => {
      if (!a || typeof a !== "object") return false;
      const { note, amount } = a as Record<string, unknown>;
      return typeof note === "string" && typeof amount === "number" && Number.isFinite(amount);
    })
    .map((a) => ({ note: a.note.slice(0, 40), amount: a.amount }));
  return { actions };
}
