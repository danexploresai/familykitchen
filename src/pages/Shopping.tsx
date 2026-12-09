// The shopping list page: the top 5 things to buy, each with the reason it is listed.
// The list itself is worked out in logic.ts (through shopping.ts) from the pantry, the cooked history and the
// recipes, so it is always up to date and "remembered" because those three things are saved.
// "Bought" ticks the item in the pantry and clears its Running low flag.
import { useEffect, useRef, useState } from "react";
import { COOKED_KEY, sharedCookedStore } from "../cookedStore";
import { PANTRY_KEY, sharedPantryStore } from "../pantryStore";
import { shoppingFor } from "../shopping";
import type { Recipe } from "../storage";
import { makeLockout } from "../tapLockout";
import type { Ingredient } from "../types";

type Props = {
  recipes: Recipe[];
  ingredients: Ingredient[]; // the whole ingredient list
};

export default function Shopping({ recipes, ingredients }: Props) {
  const pantryStore = sharedPantryStore();
  const cookedStore = sharedCookedStore();
  // refresh() picks up changes made while this page was closed (it does nothing once saving has failed).
  const [pantry, setPantry] = useState(() => pantryStore.refresh());
  const [cooked, setCooked] = useState(() => cookedStore.refresh());

  // If another open tab changes the pantry or the cooked history, show that change here.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === PANTRY_KEY || e.key === null) setPantry(pantryStore.refresh());
      if (e.key === COOKED_KEY || e.key === null) setCooked(cookedStore.refresh());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [pantryStore, cookedStore]);

  // After a Bought tap the list shifts up, so a quick second tap would land on the next row. Ignore taps for
  // 600 ms (the buttons also look disabled) so a double-tap buys only one item.
  const lock = useRef(makeLockout(600));
  const [locked, setLocked] = useState(false);
  useEffect(() => {
    if (!locked) return;
    const timer = setTimeout(() => setLocked(false), 600);
    return () => clearTimeout(timer);
  }, [locked]);
  const buy = (id: string) => {
    if (!lock.current.tryTap()) return;
    setLocked(true);
    setPantry(pantryStore.bought(id));
  };

  const list = shoppingFor(recipes, pantry, cooked, ingredients);

  return (
    <main className="page">
      <h1>Shopping list</h1>
      {(pantryStore.isMemoryOnly() || cookedStore.isMemoryOnly()) && (
        <p className="warn" role="alert">
          Your changes cannot be saved in this browser, so they will be forgotten when you close the page.
        </p>
      )}

      {list.status === "no-recipes" && (
        <section className="empty" aria-live="polite">
          <h2>Add some recipes first</h2>
          <p><a className="btn primary" href="#/new">Add recipe</a></p>
        </section>
      )}

      {list.status === "nothing-to-buy" && (
        <section className="empty" aria-live="polite">
          <h2>Nothing to buy right now</h2>
          <p className="muted">Mark items as Running low on the Pantry page, and they show up here.</p>
        </section>
      )}

      {list.status === "ok" && (
        <>
          <p className="muted">The top {list.items.length} {list.items.length === 1 ? "thing" : "things"} to buy. Running low items come first, then the most useful ones.</p>
          <ul className="plain shop-list" aria-live="polite">
            {list.items.map((item) => (
              <li className="shop-item" key={item.id}>
                <div className="shop-text">
                  {/* React shows names as plain text, never as HTML. */}
                  <strong>{item.name}</strong>
                  <span className="card-note">{item.reason}</span>
                </div>
                <button
                  type="button"
                  className="primary"
                  aria-label={`Bought: ${item.name}`}
                  disabled={locked}
                  onClick={() => buy(item.id)}
                >
                  Bought
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
