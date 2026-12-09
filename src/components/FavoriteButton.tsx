// The heart button. Filled heart = favorite. Used on cards and on the recipe page.
import { isFavorite } from "../home";
import type { Recipe } from "../storage";

type Props = {
  recipe: Recipe;
  onToggle: (id: string) => void;
  withLabel?: boolean; // true on the recipe page: show words next to the heart
};

export default function FavoriteButton({ recipe, onToggle, withLabel = false }: Props) {
  const fav = isFavorite(recipe);
  const label = fav ? "Remove from favorites" : "Add to favorites";
  return (
    <button
      type="button"
      className={`fav-btn${fav ? " is-fav" : ""}${withLabel ? " with-label" : ""}`}
      aria-pressed={fav}
      aria-label={withLabel ? undefined : `${label}: ${recipe.title}`}
      title={label}
      onClick={() => onToggle(recipe.id)}
    >
      <span aria-hidden="true">{fav ? "♥" : "♡"}</span>
      {withLabel && <span>{fav ? "Favorite" : "Add to favorites"}</span>}
    </button>
  );
}
