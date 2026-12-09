// A titled group of recipe cards.
import type { ReactNode } from "react";
import type { Recipe } from "../storage";
import RecipeCard from "./RecipeCard";

type Props = {
  title: string;
  recipes: Recipe[];
  onToggleFavorite: (id: string) => void;
  empty?: ReactNode; // shown instead of cards when the list is empty
};

export default function Row({ title, recipes, onToggleFavorite, empty }: Props) {
  return (
    <section className="row-section">
      <h2>{title}</h2>
      {recipes.length === 0 ? (
        empty ?? null
      ) : (
        <ul className="cards plain">
          {recipes.map((r) => <RecipeCard key={r.id} recipe={r} onToggleFavorite={onToggleFavorite} />)}
        </ul>
      )}
    </section>
  );
}
