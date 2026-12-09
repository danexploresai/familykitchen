// The app shell: loads the saved recipes, picks the screen from the page address (router.ts),
// and passes data down. Real work is in storage.ts, validation.ts and the pages.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CATALOG_KEY, groupedCatalog, sharedCatalogStore } from "./catalogStore";
import BackupPanel from "./components/BackupPanel";
import Header from "./components/Header";
import { toggleFavoriteSaved } from "./home";
import Home from "./pages/Home";
import Pantry from "./pages/Pantry";
import RecipeForm from "./pages/RecipeForm";
import RecipePage from "./pages/RecipePage";
import Shopping from "./pages/Shopping";
import { navigate, paths, searchAllowed, useRoute } from "./router";
import { makeSamples, SAMPLE_PHOTOS_FLAG, SAMPLES_FLAG, samplesNeedingPhotos, shouldAddSamples } from "./samples";
import { loadRecipes, saveRecipes, type Recipe } from "./storage";
import { announceRecipesChanged, onRecipesChanged } from "./sync";

// localStorage can be blocked, so both of these are wrapped in try (patterns.md).
function samplesAlreadyAdded(): boolean {
  try { return localStorage.getItem(SAMPLES_FLAG) !== null; } catch { return false; }
}
function rememberSamplesAdded(): void {
  try { localStorage.setItem(SAMPLES_FLAG, "1"); } catch { /* blocked: nothing more we can do */ }
}

// The one-time photo upgrade for samples saved before they had photos (flag in localStorage).
function samplePhotosDone(): boolean {
  try { return localStorage.getItem(SAMPLE_PHOTOS_FLAG) !== null; } catch { return true; } // blocked: skip, don't repeat
}
function rememberSamplePhotosDone(): void {
  try { localStorage.setItem(SAMPLE_PHOTOS_FLAG, "1"); } catch { /* blocked */ }
}

export default function App() {
  const route = useRoute();
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [dropped, setDropped] = useState(0); // damaged entries that were ignored
  const [query, setQuery] = useState(""); // the text in the search box
  const [favError, setFavError] = useState("");
  const [dataVersion, setDataVersion] = useState(0); // goes up after an import; used as a key so pages re-read
  const togglingIds = useRef(new Set<string>()); // recipes whose heart is being saved right now

  // Dan's changes to the ingredient list. Re-read when another tab saves them.
  const catalogStore = sharedCatalogStore();
  const [catalog, setCatalog] = useState(() => catalogStore.refresh());
  const catalogChanged = () => setCatalog(catalogStore.get());
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === CATALOG_KEY || e.key === null) setCatalog(catalogStore.refresh());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [catalogStore]);

  // Read all recipes from storage into the screen. Returns the list it read.
  const reload = useCallback(async (): Promise<Recipe[]> => {
    const r = await loadRecipes();
    if (!r.ok) {
      setLoadError(r.error);
      setLoaded(true);
      return [];
    }
    setLoadError("");
    // Keep older recipe-only ingredients in the list (done here, where the recipes are freshly read).
    catalogStore.absorb(r.value.recipes);
    setCatalog(catalogStore.get());
    setRecipes(r.value.recipes);
    setDropped(r.value.dropped);
    setLoaded(true);
    return r.value.recipes;
  }, [catalogStore]);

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
      // One time: give old samples (saved without a photo) their new photo. Read fresh right before saving.
      if (!samplePhotosDone()) {
        const fresh = await loadRecipes();
        if (fresh.ok) {
          const upgraded = samplesNeedingPhotos(fresh.value.recipes);
          if (upgraded.length === 0 || (await saveRecipes(upgraded)).ok) {
            rememberSamplePhotosDone();
            if (upgraded.length > 0) {
              await reload();
              announceRecipesChanged(); // other open tabs re-read
            }
          }
        }
      }
    })();
  }, [reload]);

  // Keep two open tabs in step: re-read recipes when another tab says it changed them, and when this tab
  // comes back to the front (the fallback if BroadcastChannel is missing). Pantry and cooked pages listen
  // for the "storage" event themselves.
  useEffect(() => {
    const again = () => { void reload(); };
    const onVisible = () => { if (document.visibilityState === "visible") again(); };
    const stopChannel = onRecipesChanged(again);
    window.addEventListener("focus", again);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopChannel();
      window.removeEventListener("focus", again);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [reload]);

  // After an import: re-read recipes, make the pages re-read the pantry and cooked history, tell other tabs.
  async function afterImport() {
    await reload();
    setDataVersion((n) => n + 1);
    announceRecipesChanged();
  }

  // The one ingredient list every screen uses: by category, and flat.
  const groups = useMemo(() => groupedCatalog(catalog, recipes), [catalog, recipes]);
  const ingredients = useMemo(() => groups.flatMap((g) => g.items), [groups]);

  // After a save or delete: re-read first, so the next screen already shows the change.
  async function goAfter(hash: string) {
    const startedOn = window.location.hash;
    await reload();
    announceRecipesChanged();
    if (window.location.hash !== startedOn) return; // the user moved elsewhere meanwhile: stay put
    navigate(hash);
  }

  // After a delete: drop the recipe from the screen's list and go home at once (no "not found" flash),
  // then re-read in the background. If that re-read fails, the deleted recipe is still gone from the list.
  async function goHomeAfterDelete(id: string) {
    setQuery(""); // show the normal home page, not old search results
    setRecipes((list) => list.filter((r) => r.id !== id));
    navigate(paths.home());
    await reload();
    announceRecipesChanged();
  }

  // Heart tapped. Saves with toggleFavoriteSaved (it re-reads, flips, saves), then updates the screen
  // from the saved copy. A second tap on the same recipe while it is saving is ignored (no double save).
  async function toggleFavorite(id: string) {
    if (togglingIds.current.has(id)) return;
    togglingIds.current.add(id);
    try {
      const result = await toggleFavoriteSaved(id);
      if (result.ok) {
        setFavError("");
        setRecipes((list) => list.map((r) => (r.id === id ? result.value : r)));
        announceRecipesChanged();
      } else {
        setFavError(result.error);
      }
    } finally {
      togglingIds.current.delete(id);
    }
  }

  // Typing in the search box always shows the home page, where the results are.
  function changeQuery(text: string) {
    if (!searchAllowed(route)) return; // never leave an unsaved form (the box is disabled there too)
    setQuery(text);
    if (route.name !== "home") navigate(paths.home());
  }

  // Pick the screen.
  let screen;
  if (!loaded) {
    screen = <main className="page"><p className="muted">Loading recipes...</p></main>;
  } else if (route.name === "new") {
    screen = <RecipeForm key="new" recipe={null} recipes={recipes} groups={groups} onCatalogChange={catalogChanged} onSaved={(id) => void goAfter(paths.recipe(id))} />;
  } else if (route.name === "edit" || route.name === "recipe") {
    const recipe = recipes.find((r) => r.id === route.id);
    if (!recipe) {
      screen = <NotFound text="That recipe was not found. It may have been deleted." />;
    } else if (route.name === "edit") {
      screen = <RecipeForm key={recipe.id} recipe={recipe} recipes={recipes} groups={groups} onCatalogChange={catalogChanged} onSaved={(id) => void goAfter(paths.recipe(id))} />;
    } else {
      screen = <RecipePage key={`${recipe.id}-${dataVersion}`} recipe={recipe} extra={ingredients} onToggleFavorite={(id) => void toggleFavorite(id)} onDeleted={() => void goHomeAfterDelete(recipe.id)} />;
    }
  } else if (route.name === "pantry") {
    screen = <Pantry key={dataVersion} recipes={recipes} groups={groups} onCatalogChange={catalogChanged} onToggleFavorite={(id) => void toggleFavorite(id)} />;
  } else if (route.name === "shopping") {
    screen = <Shopping key={dataVersion} recipes={recipes} ingredients={ingredients} />;
  } else if (route.name === "home") {
    screen = <Home recipes={recipes} query={query} onToggleFavorite={(id) => void toggleFavorite(id)} />;
  } else {
    screen = <NotFound text="That page does not exist." />;
  }

  return (
    <>
      <Header query={query} onQuery={changeQuery} searchEnabled={searchAllowed(route)} onLogo={() => setQuery("")} />
      {loadError && (
        <p className="warn page" role="alert">
          Saved recipes could not be read. {loadError}
        </p>
      )}
      {favError && <p className="warn page" role="alert">{favError}</p>}
      {dropped > 0 && <p className="warn page">{dropped} damaged saved entries were ignored.</p>}
      {screen}
      {loaded && route.name === "home" && <BackupPanel onImported={() => void afterImport()} />}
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
