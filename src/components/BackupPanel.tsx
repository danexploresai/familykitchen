// Export / Import: saves everything to one file and restores it. Messages are on the page (no pop-ups).
import { useRef, useState } from "react";
import { backupFileName, exportBackup, importBackup, importMessage, countWord } from "../backup";
import { sharedCatalogStore } from "../catalogStore";
import { sharedCookedStore } from "../cookedStore";
import { sharedPantryStore } from "../pantryStore";
import { loadRecipes } from "../storage";
import { makeLockout } from "../tapLockout";

type Props = { onImported: () => void }; // called after a good import so every page re-reads

const MAX_FILE_BYTES = 100 * 1024 * 1024; // refuse silly sizes before reading them into memory

export default function BackupPanel({ onImported }: Props) {
  const exportLockout = useRef(makeLockout(1000)); // a double-click on Export gives one download
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const say = (text: string, error = false) => { setMessage(text); setIsError(error); };

  // Save everything to a file the browser downloads.
  async function doExport() {
    if (!exportLockout.current.tryTap()) return;
    setBusy(true);
    try {
      const loaded = await loadRecipes();
      if (!loaded.ok) { say(`Could not read the recipes to export. ${loaded.error}`, true); return; }
      // A list that could not be read is left out, so importing this file never replaces a good one with it.
      const catalogStore = sharedCatalogStore();
      const catalog = catalogStore.refresh();
      const hasList = catalogStore.status() === "ok";
      const text = exportBackup(
        loaded.value.recipes, sharedPantryStore().refresh(), sharedCookedStore().refresh(),
        hasList ? catalog : undefined,
      );
      const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = backupFileName();
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      say(`Saved a backup with ${countWord(loaded.value.recipes.length, "recipe", "recipes")}, your pantry and your cooked history${hasList ? ", and your ingredient list changes" : ". Your ingredient list changes could not be read, so they are not in it"}. Look in your downloads.`, !hasList);
    } catch {
      say("The backup could not be saved. Try again.", true);
    } finally {
      setBusy(false);
    }
  }

  // Read the chosen file and restore it.
  async function doImport(file: File) {
    setBusy(true);
    try {
      if (file.size > MAX_FILE_BYTES) { say("That file is too big to be a backup. Nothing was imported.", true); return; }
      let text: string;
      try {
        text = await file.text();
      } catch {
        say("That file could not be read. Nothing was imported.", true);
        return;
      }
      const result = await importBackup(text, {
        pantry: sharedPantryStore(), cooked: sharedCookedStore(), catalog: sharedCatalogStore(),
      });
      if (!result.ok) { say(result.error, true); return; }
      const v = result.value;
      say(importMessage(v), !v.localSaved);
      onImported();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="page backup" aria-label="Backup">
      <h2>Backup</h2>
      <p className="muted">
        Export saves your recipes, photos, favorites, pantry, ingredient list changes and cooked history to one file.
        Import puts a file back: recipes that are in both are replaced by the file's copy, the pantry and ingredient
        list are replaced, and cooked history is merged. Older backups leave the ingredient list as it is.
      </p>
      <div className="backup-buttons">
        <button type="button" className="btn primary" disabled={busy} onClick={() => void doExport()}>Export recipes</button>
        <button type="button" className="btn primary" disabled={busy} onClick={() => fileInput.current?.click()}>Import backup</button>
        <input
          ref={fileInput}
          className="sr-only"
          type="file"
          accept="application/json,.json"
          tabIndex={-1}
          aria-label="Choose a backup file to import"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = ""; // so choosing the same file again still fires
            if (file) void doImport(file);
          }}
        />
      </div>
      {message && <p className={isError ? "warn" : "ok-note"} role={isError ? "alert" : "status"}>{message}</p>}
    </section>
  );
}
