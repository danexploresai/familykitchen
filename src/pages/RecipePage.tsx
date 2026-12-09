// One recipe: photo banner, ingredients, amounts, steps, and Edit / Delete.
// Delete asks "Are you sure?" on the page itself (no browser pop-ups).
import { useEffect, useRef, useState } from "react";
import FavoriteButton from "../components/FavoriteButton";
import PhotoTile from "../components/PhotoTile";
import { COOKED_KEY, sharedCookedStore } from "../cookedStore";
import { ingredientName } from "../ingredients";
import { navigate, paths } from "../router";
import { deleteRecipe, type Recipe } from "../storage";
import { makeLockout } from "../tapLockout";
import type { Ingredient } from "../types";

type Props = {
  recipe: Recipe;
  extra: Ingredient[]; // ingredients Dan added (to show their names)
  onToggleFavorite: (id: string) => void;
  onDeleted: () => void; // called after the recipe is really gone
};

// Split typed text into its non-empty lines.
function lines(text: string): string[] {
  return text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l !== "");
}

// "2026-12-08" -> a readable local date such as "Dec 8, 2026". Built from the parts so no time zone shifts it.
function showDate(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export default function RecipePage({ recipe, extra, onToggleFavorite, onDeleted }: Props) {
  const [asking, setAsking] = useState(false); // showing "Are you sure?"
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // "I cooked this": the count and last date live in cookedStore.ts. This button never changes the pantry.
  const cookedStore = sharedCookedStore();
  const [cooked, setCooked] = useState(() => cookedStore.refresh());
  // If another open tab changes the cooked history, show that change here.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === COOKED_KEY || e.key === null) setCooked(cookedStore.refresh());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [cookedStore]);
  // Ignore taps for 800 ms after "I cooked this" (the button looks disabled), so a double-tap counts once.
  const cookLock = useRef(makeLockout(800));
  const [cookLocked, setCookLocked] = useState(false);
  useEffect(() => {
    if (!cookLocked) return;
    const timer = setTimeout(() => setCookLocked(false), 800);
    return () => clearTimeout(timer);
  }, [cookLocked]);
  const cookIt = () => {
    if (!cookLock.current.tryTap()) return;
    setCookLocked(true);
    setCooked(cookedStore.cook(recipe.id));
  };
  const timesCooked = Object.hasOwn(cooked.counts, recipe.id) ? cooked.counts[recipe.id] : 0;
  const lastCooked = Object.hasOwn(cooked.last, recipe.id) ? cooked.last[recipe.id] : "";

  async function doDelete() {
    setBusy(true);
    const result = await deleteRecipe(recipe.id);
    setBusy(false);
    if (!result.ok) {
      setError(result.error); // the recipe is still saved, so stay on the page
      setAsking(false);
      return;
    }
    onDeleted();
  }

  const stepLines = lines(recipe.steps);
  const amountLines = lines(recipe.amounts);
  const facts = [
    recipe.category,
    recipe.minutes != null ? `${recipe.minutes} min` : "",
    recipe.servings != null ? `Serves ${recipe.servings}` : "",
  ].filter(Boolean);

  return (
    <main>
      <section className="banner">
        <PhotoTile photo={recipe.photo} title={recipe.title} />
        <div className="banner-text">
          {recipe.sample && <span className="badge">Sample</span>}
          {/* React shows the title as plain text, never as HTML. */}
          <h1>{recipe.title}</h1>
          {facts.length > 0 && <p>{facts.join("  |  ")}</p>}
        </div>
      </section>

      <div className="page narrow-page">
        {error && <p className="warn" role="alert">{error}</p>}

        <div className="row">
          <button type="button" className="primary" onClick={() => navigate(paths.edit(recipe.id))}>Edit</button>
          <FavoriteButton recipe={recipe} onToggle={onToggleFavorite} withLabel />
          {!asking && (
            <button type="button" onClick={() => { setAsking(true); setError(""); }}>Delete</button>
          )}
        </div>

        <div className="cooked-box">
          <button type="button" className="primary" disabled={cookLocked} onClick={cookIt}>
            I cooked this
          </button>
          <p className="muted" aria-live="polite">
            {timesCooked === 0
              ? "Not cooked yet."
              : `Cooked ${timesCooked} ${timesCooked === 1 ? "time" : "times"}${lastCooked ? `, last on ${showDate(lastCooked)}` : ""}.`}
          </p>
          {cookedStore.isMemoryOnly() && (
            <p className="warn" role="alert">This cannot be saved in this browser, so it will be forgotten when you close the page.</p>
          )}
        </div>

        {asking && (
          <div className="confirm" role="alertdialog" aria-labelledby="sure">
            <p id="sure"><strong>Are you sure?</strong> "{recipe.title}" will be deleted for good.</p>
            <div className="row">
              <button type="button" className="danger" disabled={busy} onClick={() => void doDelete()}>Yes, delete</button>
              <button type="button" disabled={busy} onClick={() => setAsking(false)}>Cancel</button>
            </div>
          </div>
        )}

        <h2>Ingredients</h2>
        {recipe.ingredients.length === 0 ? (
          <p className="muted">No ingredients listed. Press Edit to add some.</p>
        ) : (
          <ul className="plain bullets">
            {recipe.ingredients.map((id) => <li key={id}>{ingredientName(id, extra)}</li>)}
          </ul>
        )}

        {amountLines.length > 0 && (
          <>
            <h2>Amounts</h2>
            <ul className="plain bullets">{amountLines.map((a, i) => <li key={i}>{a}</li>)}</ul>
          </>
        )}

        <h2>Steps</h2>
        {stepLines.length === 0 ? (
          <p className="muted">No steps written yet.</p>
        ) : (
          <ol className="steps">{stepLines.map((s, i) => <li key={i}>{s}</li>)}</ol>
        )}

        <p><a className="text-link" href={paths.home()}>Back to all recipes</a></p>
      </div>
    </main>
  );
}
