// Prototype page for milestone 1: buttons to try saving recipes with photos in IndexedDB.
// All the real work is in storage.ts, photos.ts and backup.ts; this file only wires buttons to them.
import { useEffect, useRef, useState } from "react";
import { exportBackup, importBackup } from "./backup";
import { dataUrlBytes, shrinkPhoto } from "./photos";
import { clearRecipes, loadRecipes, saveRecipes, type Recipe } from "./storage";

type Summary = { count: number; dropped: number; photoBytes: number };

export default function App() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [photo, setPhoto] = useState<string | null>(null); // the shrunk photo chosen by the user
  const [photoInfo, setPhotoInfo] = useState("No photo chosen yet.");
  const [message, setMessage] = useState(""); // green-ish note: what just happened
  const [error, setError] = useState(""); // warning: what went wrong
  const [confirmClear, setConfirmClear] = useState(false);
  const [busy, setBusy] = useState(false);
  const importInput = useRef<HTMLInputElement>(null);

  // Read everything back from IndexedDB and update the numbers on screen.
  async function refresh(): Promise<void> {
    const r = await loadRecipes();
    if (!r.ok) {
      setError(r.error);
      setSummary({ count: 0, dropped: 0, photoBytes: 0 }); // stop showing "Reading..." forever
      return;
    }
    setRecipes(r.value.recipes);
    setSummary({
      count: r.value.recipes.length,
      dropped: r.value.dropped,
      photoBytes: r.value.recipes.reduce((sum, x) => sum + (x.photo ? dataUrlBytes(x.photo) : 0), 0),
    });
  }

  // When the page opens (this is also what a reload does), read the saved recipes.
  useEffect(() => {
    void refresh();
  }, []);

  // Run an action with the buttons switched off, and show any failure as a warning.
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    }
    setBusy(false);
  }

  // The user picked a photo: shrink it in the browser and remember the small version.
  function onPickPhoto(file: File | undefined) {
    if (!file) return;
    void run(async () => {
      const small = await shrinkPhoto(file);
      setPhoto(small);
      setPhotoInfo(
        `Chosen: ${(file.size / 1_000_000).toFixed(1)} MB original, shrunk to ${(dataUrlBytes(small) / 1000).toFixed(0)} KB.`,
      );
    });
  }

  // Save 30 recipes (all with the chosen photo) in one go.
  function addThirty() {
    void run(async () => {
      const now = Date.now();
      const batch: Recipe[] = Array.from({ length: 30 }, (_, i) => ({
        id: crypto.randomUUID(),
        title: `Test recipe ${i + 1}`,
        photo,
        createdAt: now + i,
      }));
      const r = await saveRecipes(batch);
      if (!r.ok) setError(r.error);
      else setMessage(`Saved ${r.value} recipes${photo ? " with photos" : " (no photo chosen)"}.`);
      await refresh();
    });
  }

  // Export everything saved to one JSON file the browser downloads.
  function doExport() {
    void run(async () => {
      const r = await loadRecipes();
      if (!r.ok) {
        setError(r.error);
        return;
      }
      const text = exportBackup(r.value.recipes);
      const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "recipe-finder-backup.json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000); // give the download time to start
      setMessage(`Exported ${r.value.recipes.length} recipes (${(text.length / 1_000_000).toFixed(1)} MB file).`);
    });
  }

  // Import a backup file. A wrong file shows an error and changes nothing.
  function doImport(file: File | undefined) {
    if (!file) return;
    void run(async () => {
      const r = await importBackup(await file.text());
      if (!r.ok) setError(r.error);
      else setMessage(`Imported ${r.value} recipes.`);
      await refresh();
    });
    if (importInput.current) importInput.current.value = ""; // allow picking the same file again
  }

  // Clear needs two taps (no confirm() pop-ups, patterns.md).
  function doClear() {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    setConfirmClear(false);
    void run(async () => {
      const r = await clearRecipes();
      if (!r.ok) setError(r.error);
      else setMessage("All recipes cleared.");
      await refresh();
    });
  }

  return (
    <main>
      <h1>Recipe finder: storage prototype</h1>

      <p className="total" aria-live="polite">
        {summary === null
          ? "Reading saved recipes..."
          : `Saved recipes: ${summary.count} (photos ${(summary.photoBytes / 1_000_000).toFixed(1)} MB)`}
      </p>
      {summary !== null && summary.dropped > 0 && (
        <p className="warn">{summary.dropped} damaged entries were ignored.</p>
      )}
      {error && <p className="warn" role="alert">{error}</p>}
      {message && <p className="note">{message}</p>}

      <label htmlFor="photo">1. Choose a photo (any size, for example 5 MB)</label>
      <input id="photo" type="file" accept="image/*" disabled={busy}
        onChange={(e) => onPickPhoto(e.target.files?.[0])} />
      <p className="muted">{photoInfo}</p>

      <div className="row">
        <button className="primary" disabled={busy} onClick={addThirty}>2. Add 30 recipes</button>
      </div>
      <div className="row">
        <button disabled={busy} onClick={() => window.location.reload()}>3. Reload page</button>
        <button disabled={busy} onClick={doExport}>4. Export</button>
      </div>
      <div className="row">
        <button disabled={busy} onClick={doClear}>
          {confirmClear ? "Sure? Tap again to clear" : "5. Clear"}
        </button>
        {confirmClear && <button disabled={busy} onClick={() => setConfirmClear(false)}>Cancel</button>}
      </div>

      <label htmlFor="import">6. Import a backup file</label>
      <input id="import" type="file" accept=".json,application/json" ref={importInput} disabled={busy}
        onChange={(e) => doImport(e.target.files?.[0])} />

      <h2>Saved</h2>
      <ul>
        {/* React shows titles as plain text, never as HTML. */}
        {recipes.slice(0, 10).map((r) => (
          <li key={r.id}>
            {r.title}
            {r.photo && <img className="thumb" src={r.photo} alt="" />}
          </li>
        ))}
        {recipes.length > 10 && <li>...and {recipes.length - 10} more</li>}
        {recipes.length === 0 && <li>No recipes saved.</li>}
      </ul>
    </main>
  );
}
