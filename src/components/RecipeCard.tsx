// One recipe card: photo, title, and a heart button. The card link and the heart are separate
// elements (a button can't sit inside a link), the heart is placed over the photo corner.
import { paths } from "../router";
import type { Recipe } from "../storage";
import FavoriteButton from "./FavoriteButton";
import PhotoTile from "./PhotoTile";

type Props = {
  recipe: Recipe;
  onToggleFavorite: (id: string) => void;
  note?: string; // optional extra line under the title (the pantry page uses it for "Missing: ...")
};

export default function RecipeCard({ recipe, onToggleFavorite, note }: Props) {
  return (
    <li className="card-wrap">
      <a className="card" href={paths.recipe(recipe.id)}>
        <div className="card-photo"><PhotoTile photo={recipe.photo} title={recipe.title} /></div>
        <div className="card-body">
          {recipe.sample && <span className="badge">Sample</span>}
          {/* The title is shown as plain text. */}
          <strong>{recipe.title}</strong>
          {note && <span className="card-note">{note}</span>}
        </div>
      </a>
      <FavoriteButton recipe={recipe} onToggle={onToggleFavorite} />
    </li>
  );
}
