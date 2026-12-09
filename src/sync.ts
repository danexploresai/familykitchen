// Keeps two open tabs in step. IndexedDB (recipes) sends no "storage" event like localStorage does,
// so a tab that changes recipes says so on a BroadcastChannel and other tabs re-read. Every use is in try:
// some browsers have no BroadcastChannel or block it, and then the focus re-read in App.tsx still works.
const CHANNEL = "recipe-finder-sync";

// Tell the other tabs that the saved recipes changed.
export function announceRecipesChanged(): void {
  try {
    if (typeof BroadcastChannel === "undefined") return;
    const ch = new BroadcastChannel(CHANNEL);
    ch.postMessage("recipes-changed");
    ch.close();
  } catch {
    /* no channel: other tabs catch up when they get focus */
  }
}

// Call `onChange` when another tab announces a change. Returns a function that stops listening.
export function onRecipesChanged(onChange: () => void): () => void {
  try {
    if (typeof BroadcastChannel === "undefined") return () => {};
    const ch = new BroadcastChannel(CHANNEL);
    ch.onmessage = (e: MessageEvent) => {
      if (e.data === "recipes-changed") onChange();
    };
    return () => ch.close();
  } catch {
    return () => {};
  }
}
