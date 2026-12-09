// The pantry page: tick what you have (grouped by category, each group opens and closes),
// flag items that are Running low, and see which recipes you can make now or nearly make.
// The matching is in logic.ts and the saving is in pantryStore.ts; this file only connects them to buttons.
import { useEffect, useMemo, useState } from "react";
import RecipeCard from "../components/RecipeCard";
import { groupByCategory, INGREDIENTS, isAssumed } from "../ingredients";
import { matchRecipes } from "../logic";
import { PANTRY_KEY, sharedPantryStore, visiblePantry } from "../pantryStore";
import type { Recipe } from "../storage";
import type { Ingredient } from "../types";

type Props = {
  recipes: Recipe[];
  extra: Ingredient[]; // ingredients Dan added to recipes himself
  onToggleFavorite: (id: string) => void;
};

export default function Pantry({ recipes, extra, onToggleFavorite }: Props) {
  const groups = useMemo(() => groupByCategory([...INGREDIENTS, ...extra]), [extra]);
  const validIds = useMemo(() => new Set(groups.flatMap((g) => g.items.map((i) => i.id))), [groups]);

  // One store for the whole session (see pantryStore.ts), so a failed save is remembered across pages.
  // refresh() picks up changes made while this page was closed (it does nothing once saving has failed).
  const store = sharedPantryStore();
  const [full, setFull] = useState(() => store.refresh());
  // Show and match only ingredients this page knows; others stay saved untouched.
  const pantry = visiblePantry(full, validIds);
  const setPantry = (p: typeof full) => setFull(p);
  // Which categories are open: the first one, plus any that already have ticked items.
  const [open, setOpen] = useState<Set<string>>(() => {
    const start = new Set<string>();
    if (groups[0]) start.add(groups[0].category);
    for (const g of groups) if (g.items.some((i) => pantry.have.includes(i.id))) start.add(g.category);
    return start;
  });

  // If the pantry is changed in another open tab, show that change here.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === PANTRY_KEY || e.key === null) setFull(store.refresh());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [store]);

  function toggleCategory(name: string) {
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name); else next.add(name);
      return next;
    });
  }

  const nothingTicked = pantry.have.filter((id) => !isAssumed(id)).length === 0;
  const results = matchRecipes(recipes, pantry.have, extra);
  const byId = new Map(recipes.map((r) => [r.id, r]));
  const near = results.missing1or2.map((n) => ({ ...n, recipe: byId.get(n.recipe.id) ?? n.recipe }));

  return (
    <main className="page">
      <div className="pantry-top">
        <h1>My pantry</h1>
        <button type="button" disabled={pantry.have.length === 0} onClick={() => setPantry(store.clear())}>
          Clear pantry
        </button>
      </div>
      <p className="muted">Tick what you have. Salt, pepper and water are always assumed.</p>
      {store.isMemoryOnly() && (
        <p className="warn" role="alert">
          Your pantry cannot be saved in this browser, so it will be forgotten when you close the page.
        </p>
      )}

      <div className="pantry-cats">
        {groups.map((g) => {
          const isOpen = open.has(g.category);
          const ticked = g.items.filter((i) => pantry.have.includes(i.id)).length;
          const listId = `cat-${g.category.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`;
          return (
            <section className="cat" key={g.category}>
              <h2 className="sr-only">{g.category}</h2>
              <button
                type="button"
                className="cat-head"
                aria-expanded={isOpen}
                aria-controls={listId}
                onClick={() => toggleCategory(g.category)}
              >
                <span>{isOpen ? "▾" : "▸"} {g.category}</span>
                <span className="count">{ticked > 0 ? `${ticked} ticked` : `${g.items.length} items`}</span>
              </button>
              {isOpen && (
                <ul className="pantry-items" id={listId}>
                  {g.items.map((item) => {
                    const have = pantry.have.includes(item.id);
                    const low = pantry.low.includes(item.id);
                    return (
                      <li className="pantry-item" key={item.id}>
                        <label>
                          <input type="checkbox" checked={have} onChange={() => setPantry(store.toggleHave(item.id))} />
                          <span>{item.name}</span>
                        </label>
                        {have && (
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
