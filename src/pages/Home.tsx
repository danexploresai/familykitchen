// The home page: big banner (newest recipe), a "Newest" row and a "Favorites" row.
// While something is typed in the search box it shows the matching cards instead.
import Row from "../components/Row";
import PhotoTile from "../components/PhotoTile";
import { favoritesOf, filterRecipes, newestFirst } from "../home";
import { paths } from "../router";
import type { Recipe } from "../storage";

type Props = {
  recipes: Recipe[];
  query: string;
  onToggleFavorite: (id: string) => void;
};

export default function Home({ recipes, query, onToggleFavorite }: Props) {
  // Nothing saved at all: the first-run / empty state.
  if (recipes.length === 0) {
    return (
      <main className="page empty">
        <h1>No recipes yet</h1>
        <p>Add your first recipe to get started.</p>
        <a className="btn primary" href={paths.newRecipe()}>Add recipe</a>
      </main>
    );
  }

  // Searching: show matches only.
  if (query.trim() !== "") {
    const matches = newestFirst(filterRecipes(recipes, query));
    return (
      <main className="page">
        {matches.length === 0 ? (
          <>
            <h1>No matches</h1>
            <p className="muted">No recipe title contains "{query.trim()}". Try a shorter word.</p>
          </>
        ) : (
          <Row title={`${matches.length} ${matches.length === 1 ? "match" : "matches"}`} recipes={matches} onToggleFavorite={onToggleFavorite} />
        )}
      </main>
    );
  }

  const newest = newestFirst(recipes);
  const hero = newest[0];
  return (
    <main>
      <section className="banner home-banner">
        <PhotoTile photo={hero.photo} title={hero.title} />
        <div className="banner-text">
          <span className="badge">{hero.sample ? "Sample" : "Newest"}</span>
          <h1>{hero.title}</h1>
          <a className="btn primary" href={paths.recipe(hero.id)}>Open recipe</a>
        </div>
      </section>
      <div className="page">
        <Row title="Newest" recipes={newest.slice(0, 12)} onToggleFavorite={onToggleFavorite} />
        <Row
          title="Favorites"
          recipes={favoritesOf(recipes)}
          onToggleFavorite={onToggleFavorite}
          empty={<p className="muted">No favorites yet. Tap the heart on a recipe to keep it here.</p>}
        />
      </div>
    </main>
  );
}
