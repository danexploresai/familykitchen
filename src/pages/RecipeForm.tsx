// The add / edit recipe form. It only collects what is typed, asks validation.ts if it is OK,
// and then saves with storage.ts. If the save fails, everything typed stays on screen.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { sharedCatalogStore } from "../catalogStore";
import IngredientPicker from "../components/IngredientPicker";
import { dataUrlBytes, shrinkPhoto } from "../photos";
import { navigate, paths } from "../router";
import { saveRecipes, type Recipe } from "../storage";
import { INGREDIENTS } from "../ingredients";
import type { CategoryGroup, Ingredient } from "../types";
import { recipeFromForm } from "../recipeFromForm";
import { RECIPE_CATEGORIES, validateRecipe, type FormErrors } from "../validation";

type Props = {
  recipe: Recipe | null; // null = adding a new recipe
  recipes: Recipe[]; // saved recipes (their ingredients are part of the list)
  groups: CategoryGroup[]; // the ingredient list by category
  onCatalogChange: () => void; // called after an ingredient was added to the list
  onSaved: (id: string) => void; // called after a successful save
};

export default function RecipeForm({ recipe, recipes, groups, onCatalogChange, onSaved }: Props) {
  // Each box starts from the recipe being edited (or empty for a new one).
  const [title, setTitle] = useState(recipe?.title ?? "");
  const [photo, setPhoto] = useState<string | null>(recipe?.photo ?? null);
  const [ingredients, setIngredients] = useState<string[]>(recipe?.ingredients ?? []);
  // Added ingredients this recipe may need to remember by name: its own, plus any added in this form.
  const [custom, setCustom] = useState<Ingredient[]>(recipe?.customIngredients ?? []);
  const catalogStore = sharedCatalogStore();
  const [amounts, setAmounts] = useState(recipe?.amounts ?? "");
  const [steps, setSteps] = useState(recipe?.steps ?? "");
  const [minutes, setMinutes] = useState(recipe?.minutes != null ? String(recipe.minutes) : "");
  const [servings, setServings] = useState(recipe?.servings != null ? String(recipe.servings) : "");
  const [category, setCategory] = useState(recipe?.category || "Dinner");

  const [errors, setErrors] = useState<FormErrors>({});
  const [saveError, setSaveError] = useState(""); // the save itself failed
  const [photoNote, setPhotoNote] = useState(""); // photo problem or size info
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0); // counts failed submits so we can move focus to the summary
  const summary = useRef<HTMLDivElement>(null);
  const saving = useRef(false); // true from the first Save press until a failure; blocks a second save
  // The id is made once when the form opens, so even a second save would replace the same recipe.
  const [recipeId] = useState(() => recipe?.id ?? crypto.randomUUID());

  // True while this form is on screen. A slow save must not move the user on after they have left.
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  // After a refused or failed save, move focus to the message box so it is seen and read out.
  useEffect(() => {
    if (attempt > 0) summary.current?.focus();
  }, [attempt]);

  // The user picked a photo: shrink it in the browser and keep the small version.
  async function onPickPhoto(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setPhotoNote("");
    try {
      const small = await shrinkPhoto(file);
      setPhoto(small);
      setPhotoNote(`Photo ready (${(file.size / 1_000_000).toFixed(1)} MB shrunk to ${(dataUrlBytes(small) / 1000).toFixed(0)} KB).`);
    } catch (err) {
      setPhotoNote(err instanceof Error ? err.message : "That photo could not be used.");
    }
    setBusy(false);
  }

  // Every added (not built-in) ingredient we know of. The recipe keeps a copy of the ones it uses.
  const builtInIds = new Set(INGREDIENTS.map((i) => i.id));
  const known = new Map<string, Ingredient>();
  for (const i of [...groups.flatMap((g) => g.items), ...custom]) {
    if (!builtInIds.has(i.id) && !known.has(i.id)) known.set(i.id, i);
  }

  // "Add new ingredient": save it to the ingredient list and remember it for this recipe.
  function addIngredient(name: string) {
    const result = catalogStore.addFromForm(recipes, name);
    if (result.ok) {
      const added = result.ingredient;
      setCustom((list) => (list.some((x) => x.id === added.id) ? list : [...list, added]));
      onCatalogChange();
    }
    return result;
  }

  // The Save button.
  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSaveError("");
    const found = validateRecipe({ title, ingredients, minutes, servings });
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setAttempt((n) => n + 1);
      return; // nothing is saved
    }
    if (saving.current) return; // a save is already running or finished: never save twice
    saving.current = true;
    const saved = recipeFromForm(
      { title, photo, ingredients, custom: [...known.values()], amounts, steps, minutes, servings, category },
      recipeId, recipe, Date.now(),
    );
    setBusy(true);
    const result = await saveRecipes([saved]);
    if (!mounted.current) return; // the user already left this form: the save is done, but don't navigate
    if (!result.ok) {
      saving.current = false;
      setBusy(false);
      setSaveError(result.error); // the form stays exactly as typed
      setAttempt((n) => n + 1);
      return;
    }
    // Saved: stay locked (busy) until the app moves on to the recipe page.
    onSaved(saved.id);
  }

  const problems = [errors.title, errors.ingredients, errors.minutes, errors.servings, saveError].filter(Boolean);

  return (
    <main className="page narrow-page">
      <h1>{recipe ? "Edit recipe" : "Add recipe"}</h1>

      {/* noValidate: our own messages (validation.ts) are shown instead of the browser's pop-up bubbles. */}
      <form onSubmit={onSubmit} noValidate>
        {problems.length > 0 && (
          <div className="warn" role="alert" tabIndex={-1} ref={summary}>
            <strong>{saveError ? "The recipe was not saved." : "The recipe was not saved. Please fix this:"}</strong>
            <ul className="plain">{problems.map((p) => <li key={p}>{p}</li>)}</ul>
          </div>
        )}

        <div className="field">
          <label htmlFor="title">Title (required)</label>
          <input id="title" name="title" value={title} maxLength={200} autoComplete="off"
            aria-invalid={errors.title ? true : undefined} aria-describedby={errors.title ? "title-error" : undefined}
            onChange={(e) => { setTitle(e.target.value); if (errors.title) setErrors({ ...errors, title: undefined }); }} />
          {errors.title && <p id="title-error" className="field-error">{errors.title}</p>}
        </div>

        <div className="field">
          <label htmlFor="photo">Photo (any size, it is shrunk for you)</label>
          {photo && (
            <div className="photo-preview"><img src={photo} alt="Chosen photo" /></div>
          )}
          <input id="photo" name="photo" type="file" accept="image/*" disabled={busy}
            onChange={(e) => { void onPickPhoto(e.target.files?.[0]); e.target.value = ""; }} />
          {photoNote && <p className="muted" role="status">{photoNote}</p>}
          {photo && (
            <button type="button" className="narrow" onClick={() => { setPhoto(null); setPhotoNote("Photo removed."); }}>
              Remove photo
            </button>
          )}
        </div>

        <IngredientPicker selected={ingredients} groups={groups} extra={custom} error={errors.ingredients}
          onChange={(ids) => { setIngredients(ids); if (errors.ingredients) setErrors({ ...errors, ingredients: undefined }); }}
          onAdd={addIngredient} unsaved={catalogStore.isMemoryOnly()} />

        <div className="field">
          <label htmlFor="amounts">Amounts (for example "2 cups flour", one per line)</label>
          <textarea id="amounts" name="amounts" rows={4} value={amounts} onChange={(e) => setAmounts(e.target.value)} />
        </div>

        <div className="field">
          <label htmlFor="steps">Steps (one step per line)</label>
          <textarea id="steps" name="steps" rows={6} value={steps} onChange={(e) => setSteps(e.target.value)} />
        </div>

        <div className="three">
          <div className="field">
            <label htmlFor="minutes">Time (minutes)</label>
            <input id="minutes" name="minutes" inputMode="numeric" autoComplete="off" value={minutes}
              aria-invalid={errors.minutes ? true : undefined} aria-describedby={errors.minutes ? "minutes-error" : undefined}
              onChange={(e) => { setMinutes(e.target.value); if (errors.minutes) setErrors({ ...errors, minutes: undefined }); }} />
            {errors.minutes && <p id="minutes-error" className="field-error">{errors.minutes}</p>}
          </div>
          <div className="field">
            <label htmlFor="servings">Servings</label>
            <input id="servings" name="servings" inputMode="numeric" autoComplete="off" value={servings}
              aria-invalid={errors.servings ? true : undefined} aria-describedby={errors.servings ? "servings-error" : undefined}
              onChange={(e) => { setServings(e.target.value); if (errors.servings) setErrors({ ...errors, servings: undefined }); }} />
            {errors.servings && <p id="servings-error" className="field-error">{errors.servings}</p>}
          </div>
          <div className="field">
            <label htmlFor="category">Category</label>
            <select id="category" name="category" value={category} onChange={(e) => setCategory(e.target.value)}>
              {/* A category from an older recipe that is not in the list is still shown. */}
              {!RECIPE_CATEGORIES.includes(category) && <option value={category}>{category}</option>}
              {RECIPE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </div>

        <div className="row">
          <button type="submit" className="primary" disabled={busy}>{busy ? "Saving..." : "Save recipe"}</button>
          <button type="button" disabled={busy}
            onClick={() => navigate(recipe ? paths.recipe(recipe.id) : paths.home())}>Cancel</button>
        </div>
      </form>
    </main>
  );
}
