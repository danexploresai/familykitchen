// The pantry page: tick what you have (grouped by category, each group opens and closes),
// flag items that are Running low, and see which recipes you can make now or nearly make.
// "Edit pantry" shows the controls for adding and deleting categories and items.
// The matching is in logic.ts and the saving is in pantryStore.ts and catalogStore.ts; this file only
// connects them to buttons.
import { useEffect, useMemo, useRef, useState } from "react";
import { CATALOG_KEY, deleteCategory, deleteItem, forgetIfSaved, resetToDefault, sharedCatalogStore } from "../catalogStore";
import { AddName, ConfirmBox } from "../components/PantryEdit";
import RecipeCard from "../components/RecipeCard";
import { isAssumed } from "../ingredients";
import { matchRecipes } from "../logic";
import { PANTRY_KEY, sharedPantryStore, visiblePantry } from "../pantryStore";
import { pin } from "../pinned";
import { sharedOpenStore } from "../openStore";
import { loadRecipes, type Recipe } from "../storage";
import type { CategoryGroup, Ingredient, ResetResult } from "../types";

type Props = {
  recipes: Recipe[];
  groups: CategoryGroup[]; // the ingredient list by category
  onCatalogChange: () => void; // called after the ingredient list changed
  onToggleFavorite: (id: string) => void;
};

// A waiting "Are you sure?". "where" says which spot on the page shows it.
type Pending = {
  where: string;
  text: string;
  yes: string;
  run: (fresh: Recipe[]) => { ok: true; removedIds: string[] } | { ok: false; error: string };
};

// "1 item", "3 items".
function count(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

// What "Reset to default pantry" will do, in words.
function resetText(r: ResetResult): string {
  const kept = [
    r.keptItemNames.length > 0 ? ` Kept because a recipe uses them: ${r.keptItemNames.join(", ")}.` : "",
    r.keptCategoryNames.length > 0 ? ` Categories kept for them: ${r.keptCategoryNames.join(", ")}.` : "",
  ].join("");
  return `${count(r.removedCategoryCount, "added category", "added categories")} and ${count(r.removedItemCount, "added item")} will be removed. All built-in items come back.${kept}`;
}

export default function Pantry({ recipes, groups, onCatalogChange, onToggleFavorite }: Props) {
  const ingredients = useMemo(() => groups.flatMap((g) => g.items), [groups]);
  const validIds = useMemo(() => new Set(ingredients.map((i) => i.id)), [ingredients]);
  const catalogStore = sharedCatalogStore();

  // One store for the whole session (see pantryStore.ts), so a failed save is remembered across pages.
  // refresh() picks up changes made while this page was closed (it does nothing once saving has failed).
  const store = sharedPantryStore();
  const [full, setFull] = useState(() => store.refresh());
  // Show and match only ingredients this page knows; others stay saved untouched.
  const pantry = visiblePantry(full, validIds);
  const setPantry = (p: typeof full) => setFull(p);
  // Editing the list: the waiting question, and the latest message with the spot it belongs to.
  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [message, setMessage] = useState<{ where: string; text: string; bad: boolean } | null>(null);
  // The title area and the edit tools stay under the header while the categories scroll.
  const pinnedRef = useRef<HTMLDivElement>(null);
  useEffect(() => pin(pinnedRef.current!, "optional"), []);
  const toolsRef = useRef<HTMLDivElement>(null);
  // The tools only exist while editing, so pin them each time they appear.
  useEffect(() => (editing ? pin(toolsRef.current!, "keep") : undefined), [editing]);
  const working = useRef(false); // blocks a second tap while the recipes are being read

  // Which categories are open (lowercase names). The last choice is remembered (openStore.ts). Before any
  // choice is made: the first one, plus any that already have ticked items.
  const openStore = sharedOpenStore();
  const [open, setOpen] = useState<Set<string>>(() => {
    const saved = openStore.load();
    if (saved) return new Set(saved);
    const start = new Set<string>();
    if (groups[0]) start.add(groups[0].category.toLowerCase());
    for (const g of groups) if (g.items.some((i) => pantry.have.includes(i.id))) start.add(g.category.toLowerCase());
    return start;
  });

  // If the pantry is changed in another open tab, show that change here.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === PANTRY_KEY || e.key === null) setFull(store.refresh());
      if (e.key === CATALOG_KEY || e.key === null) setPending(null); // the question may be out of date
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [store]);

  function toggleCategory(name: string) {
    const next = new Set(open);
    if (next.has(name)) next.delete(name); else next.add(name);
    remember(next);
  }

  function remember(next: Set<string>) {
    setOpen(next);
    openStore.save(next);
  }

  function say(where: string, text: string, bad = false) {
    setMessage({ where, text, bad });
  }

  // Deletes and reset must see the latest saved recipes (another tab may have added one), so read them first.
  // If they can't be read, nothing is changed.
  async function withRecipes(where: string, action: (fresh: Recipe[]) => void) {
    if (working.current) return;
    working.current = true;
    const result = await loadRecipes();
    working.current = false;
    setPending(null);
    setMessage(null);
    if (result.ok) action(result.value.recipes);
    else say(where, `Your saved recipes could not be read, so nothing was changed. ${result.error}`, true);
  }

  function askDeleteItem(item: Ingredient) {
    const where = `item:${item.id}`;
    void withRecipes(where, (fresh) => {
      // Only a trial run: it changes nothing, but tells us if the delete is allowed.
      const trial = deleteItem(catalogStore.refresh(), fresh, item.id);
      onCatalogChange();
      if (!trial.ok) return say(where, trial.error, true);
      setPending({
        where, yes: "Yes, delete",
        text: `"${item.name}" will be removed from your ingredient list.`,
        run: (latest) => catalogStore.deleteItem(latest, item.id),
      });
    });
  }

  function askDeleteCategory(category: string) {
    const where = `cat:${category}`;
    void withRecipes(where, (fresh) => {
      const trial = deleteCategory(catalogStore.refresh(), fresh, category);
      onCatalogChange();
      if (!trial.ok) return say(where, trial.error, true);
      setPending({
        where, yes: "Yes, delete",
        text: `The category "${category}" and its ${count(trial.removedIds.length, "item")} will be removed.`,
        run: (latest) => catalogStore.deleteCategory(latest, category),
      });
    });
  }

  function askReset() {
    void withRecipes("top", (fresh) => {
      const trial = resetToDefault(catalogStore.refresh(), fresh);
      onCatalogChange();
      setPending({
        where: "top", yes: "Yes, reset", text: resetText(trial),
        run: (latest) => ({ ok: true, removedIds: catalogStore.resetToDefault(latest).removedIds }),
      });
    });
  }

  // "Yes" pressed.
  function confirm(question: Pending) {
    void withRecipes(question.where, (fresh) => {
      const result = question.run(fresh);
      onCatalogChange();
      if (!result.ok) return say(question.where, result.error, true);
      setFull(forgetIfSaved(catalogStore, store, result.removedIds)); // removed items lose tick and Running low
      say("top", "Done. Your ingredient list was updated.");
    });
  }

  function restore() {
    catalogStore.restoreDefaults();
    onCatalogChange();
    setPending(null);
    say("top", "All built-in items are back.");
  }

  function addCategory(name: string): string | undefined {
    const result = catalogStore.addCategory(recipes, name);
    if (!result.ok) return result.error;
    onCatalogChange();
    const added = name.trim().replace(/\s+/g, " ");
    remember(new Set(open).add(added.toLowerCase()));
    say("top", `Added the category "${added}" at the bottom.`);
  }

  function addItem(category: string, name: string): string | undefined {
    const result = catalogStore.addItem(recipes, category, name);
    if (!result.ok) return result.error;
    onCatalogChange();
    say(`cat:${category}`, `Added "${name.trim()}".`);
  }

  // The question or message that belongs to one spot on the page.
  function notice(where: string) {
    return (
      <>
        {pending?.where === where && (
          <ConfirmBox text={pending.text} yes={pending.yes} onYes={() => confirm(pending)} onCancel={() => setPending(null)} />
        )}
        {message?.where === where && (
          <p className={message.bad ? "field-error" : "muted"} role={message.bad ? "alert" : "status"}>{message.text}</p>
        )}
      </>
    );
  }

  const nothingTicked = pantry.have.filter((id) => !isAssumed(id)).length === 0;
  const results = matchRecipes(recipes, pantry.have, ingredients);
  const byId = new Map(recipes.map((r) => [r.id, r]));
  const near = results.missing1or2.map((n) => ({ ...n, recipe: byId.get(n.recipe.id) ?? n.recipe }));

  const hint = <p className="muted">Tick what you have. Salt, pepper and water are always assumed.</p>;

  return (
    <main className="page">
      <div className="pantry-pinned" ref={pinnedRef}>
        <div className="pantry-top">
          <h1>My pantry</h1>
          <div className="header-actions">
            <button type="button" aria-pressed={editing}
              onClick={() => { setEditing(!editing); setPending(null); setMessage(null); }}>
              {editing ? "Done editing" : "Edit pantry"}
            </button>
            <button type="button" disabled={pantry.have.length === 0} onClick={() => setPantry(store.clear())}>
              Clear pantry
            </button>
          </div>
        </div>
        {!editing && hint}
      </div>
      {editing && (
        <div className="pantry-keep" ref={toolsRef}>
          <section className="pantry-tools" aria-label="Edit the ingredient list">
            <div className="row">
              <button type="button" onClick={restore}>Restore defaults</button>
              <button type="button" onClick={askReset}>Reset to default pantry</button>
            </div>
            <AddName label="New category name" button="Add category" onAdd={addCategory} />
            {notice("top")}
          </section>
        </div>
      )}
      {editing && (
        <>
          {hint}
          <p className="muted">Restore defaults brings back deleted built-ins and keeps what you added. Reset also removes what you added, unless a recipe uses it.</p>
        </>
      )}
      {store.isMemoryOnly() && (
        <p className="warn" role="alert">
          Your pantry cannot be saved in this browser, so it will be forgotten when you close the page.
        </p>
      )}

      {catalogStore.isMemoryOnly() && (
        <p className="warn" role="alert">
          {catalogStore.status() === "damaged"
            ? "Your saved ingredient list could not be read, so it was left untouched. Changes you make to the list now will be forgotten when you close the page."
            : "Changes to the ingredient list cannot be saved in this browser, so they will be forgotten when you close the page."}
        </p>
      )}

      <div className="pantry-cats">
        {groups.map((g, index) => {
          const key = g.category.toLowerCase();
          const isOpen = open.has(key);
          const ticked = g.items.filter((i) => pantry.have.includes(i.id)).length;
          const listId = `cat-list-${index}`;
          return (
            <section className="cat" key={g.category}>
              <h2 className="sr-only">{g.category}</h2>
              <button
                type="button"
                className="cat-head"
                aria-expanded={isOpen}
                aria-controls={listId}
                onClick={() => toggleCategory(key)}
              >
                <span>{isOpen ? "▾" : "▸"} {g.category}</span>
                <span className="count">{ticked > 0 ? `${ticked} ticked` : count(g.items.length, "item")}</span>
              </button>
              {isOpen && (
                <div className="cat-body" id={listId}>
                  {g.items.length === 0 && (
                    <p className="muted">No items yet.</p>
                  )}
                  {g.items.length === 0 && !editing && (
                    <button type="button" onClick={() => setEditing(true)}>Add items</button>
                  )}
                  <ul className="pantry-items">
                  {g.items.map((item) => {
                    const have = pantry.have.includes(item.id);
                    const low = pantry.low.includes(item.id);
                    return (
                      <li className="pantry-item" key={item.id}>
                        <label>
                          <input type="checkbox" checked={have} onChange={() => setPantry(store.toggleHave(item.id))} />
                          <span>{item.name}</span>
                        </label>
                        {editing && (isAssumed(item.id) ? (
                          <span className="muted">Always kept</span>
                        ) : (
                          <button type="button" className="low-btn" aria-label={`Delete: ${item.name}`}
                            onClick={() => askDeleteItem(item)}>
                            Delete
                          </button>
                        ))}
                        {editing && notice(`item:${item.id}`)}
                        {!editing && have && (
                          <button
                            type="button"
                            className="low-btn"
                            aria-pressed={low}
                            aria-label={`Running low: ${item.name}`}
                            onClick={() => setPantry(store.toggleLow(item.id))}
                          >
                            Running low
                          </button>
                        )}
                      </li>
                    );
                  })}
                  </ul>
                  {editing && (
                    <>
                      <AddName label={`New item in ${g.category}`} button="Add item" onAdd={(name) => addItem(g.category, name)} />
                      <button type="button" onClick={() => askDeleteCategory(g.category)}>Delete category</button>
                      {notice(`cat:${g.category}`)}
                    </>
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {nothingTicked ? (
        <section className="empty" aria-live="polite">
          <h2>Tick what you have to see recipes</h2>
        </section>
      ) : (
        <div aria-live="polite">
          <section className="row-section">
            <h2>You can make now</h2>
            {results.canMakeNow.length === 0 ? (
              <p className="muted">Nothing yet. Tick more items, or look under Missing 1 or 2.</p>
            ) : (
              <ul className="cards plain">
                {results.canMakeNow.map((r) => (
                  <RecipeCard key={r.id} recipe={byId.get(r.id) ?? r} onToggleFavorite={onToggleFavorite} />
                ))}
              </ul>
            )}
          </section>
          <section className="row-section">
            <h2>Missing 1 or 2</h2>
            {near.length === 0 ? (
              <p className="muted">No recipes are just one or two items away.</p>
            ) : (
              <ul className="cards plain">
                {near.map((n) => (
                  <RecipeCard
                    key={n.recipe.id}
                    recipe={n.recipe}
                    onToggleFavorite={onToggleFavorite}
                    note={`Missing: ${n.missingNames.join(", ")}`}
                  />
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
