// One recipe: photo banner, ingredients, amounts, steps, and Edit / Delete.
// Delete asks "Are you sure?" on the page itself (no browser pop-ups).
import { useState } from "react";
import FavoriteButton from "../components/FavoriteButton";
import PhotoTile from "../components/PhotoTile";
import { ingredientName } from "../ingredients";
import { navigate, paths } from "../router";
import { deleteRecipe, type Recipe } from "../storage";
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

export default function RecipePage({ recipe, extra, onToggleFavorite, onDeleted }: Props) {
  const [asking, setAsking] = useState(false); // showing "Are you sure?"
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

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

        <p><a href={paths.home()}>Back to all recipes</a></p>
      </div>
    </main>
  );
}
