// The app shell: loads the saved recipes, picks the screen from the page address (router.ts),
// and passes data down. Real work is in storage.ts, validation.ts and the pages.
// The home page here is simple on purpose: milestone 4 gives it the banner, rows and search.
import { useCallback, useEffect, useState } from "react";
import PhotoTile from "./components/PhotoTile";
import RecipeForm from "./pages/RecipeForm";
import RecipePage from "./pages/RecipePage";
import { navigate, paths, useRoute } from "./router";
import { makeSamples, SAMPLES_FLAG, shouldAddSamples } from "./samples";
import { loadRecipes, saveRecipes, type Recipe } from "./storage";
import { collectCustomIngredients } from "./validation";

// localStorage can be blocked, so both of these are wrapped in try (patterns.md).
function samplesAlreadyAdded(): boolean {
  try { return localStorage.getItem(SAMPLES_FLAG) !== null; } catch { return false; }
}
function rememberSamplesAdded(): void {
  try { localStorage.setItem(SAMPLES_FLAG, "1"); } catch { /* blocked: nothing more we can do */ }
}

export default function App() {
  const route = useRoute();
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [dropped, setDropped] = useState(0); // damaged entries that were ignored

  // Read all recipes from storage into the screen. Returns the list it read.
  const reload = useCallback(async (): Promise<Recipe[]> => {
    const r = await loadRecipes();
    if (!r.ok) {
      setLoadError(r.error);
      setLoaded(true);
      return [];
    }
    setLoadError("");
    setRecipes(r.value.recipes);
    setDropped(r.value.dropped);
    setLoaded(true);
    return r.value.recipes;
  }, []);

  // When the page opens: read recipes, and on the very first run add the 3 samples.
  useEffect(() => {
    void (async () => {
      const first = await reload();
      const added = samplesAlreadyAdded();
      if (shouldAddSamples(first.length, added)) {
        const saved = await saveRecipes(makeSamples(Date.now()));
        if (saved.ok) {
          rememberSamplesAdded();
          await reload();
        }
      } else if (first.length > 0 && !added) {
        rememberSamplesAdded(); // there is already data, so never add samples later
      }
    })();
  }, [reload]);

  const extra = collectCustomIngredients(recipes);

  // After a save or delete: re-read first, so the next screen already shows the change.
  async function goAfter(hash: string) {
    const startedOn = window.location.hash;
    await reload();
    if (window.location.hash !== startedOn) return; // the user moved elsewhere meanwhile: stay put
    navigate(hash);
  }

  // After a delete: drop the recipe from the screen's list and go home at once (no "not found" flash),
  // then re-read in the background. If that re-read fails, the deleted recipe is still gone from the list.
  async function goHomeAfterDelete(id: string) {
    setRecipes((list) => list.filter((r) => r.id !== id));
    navigate(paths.home());
    await reload();
  }

  // Pick the screen.
  let screen;
  if (!loaded) {
    screen = <main className="page"><p className="muted">Loading recipes...</p></main>;
  } else if (route.name === "new") {
    screen = <RecipeForm key="new" recipe={null} knownCustom={extra} onSaved={(id) => void goAfter(paths.recipe(id))} />;
  } else if (route.name === "edit" || route.name === "recipe") {
    const recipe = recipes.find((r) => r.id === route.id);
    if (!recipe) {
      screen = <NotFound text="That recipe was not found. It may have been deleted." />;
    } else if (route.name === "edit") {
      screen = <RecipeForm key={recipe.id} recipe={recipe} knownCustom={extra} onSaved={(id) => void goAfter(paths.recipe(id))} />;
    } else {
      screen = <RecipePage key={recipe.id} recipe={recipe} extra={extra} onDeleted={() => void goHomeAfterDelete(recipe.id)} />;
    }
  } else if (route.name === "home") {
    screen = <HomeList recipes={recipes} />;
  } else {
    screen = <NotFound text="That page does not exist." />;
  }

  return (
    <>
      <header className="site-header">
        <a className="logo" href={paths.home()}>Recipe<span>Finder</span></a>
        <a className="btn primary" href={paths.newRecipe()}>Add recipe</a>
      </header>
      {loadError && (
        <p className="warn page" role="alert">
          Saved recipes could not be read. {loadError}
        </p>
      )}
      {dropped > 0 && <p className="warn page">{dropped} damaged saved entries were ignored.</p>}
      {screen}
    </>
  );
}

function NotFound({ text }: { text: string }) {
  return (
    <main className="page">
      <h1>Not found</h1>
      <p>{text}</p>
      <a className="btn" href={paths.home()}>Back to all recipes</a>
    </main>
  );
}

// A plain list of recipe cards, and the "No recipes yet" state.
function HomeList({ recipes }: { recipes: Recipe[] }) {
  if (recipes.length === 0) {
    return (
      <main className="page empty">
        <h1>No recipes yet</h1>
        <p>Add your first recipe to get started.</p>
        <a className="btn primary" href={paths.newRecipe()}>Add recipe</a>
      </main>
    );
  }
  return (
    <main className="page">
      <h1>All recipes</h1>
      <ul className="cards plain">
        {recipes.map((r) => (
          <li key={r.id}>
            <a className="card" href={paths.recipe(r.id)}>
              <div className="card-photo"><PhotoTile photo={r.photo} title={r.title} /></div>
              <div className="card-body">
                {r.sample && <span className="badge">Sample</span>}
                <strong>{r.title}</strong>
              </div>
            </a>
          </li>
        ))}
      </ul>
    </main>
  );
}
