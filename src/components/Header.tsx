// Black header: text logo, search box and the Add recipe button.
import { useEffect, useRef } from "react";
import { pin } from "../pinned";
import { paths } from "../router";

type Props = { query: string; onQuery: (text: string) => void; searchEnabled: boolean; onLogo: () => void };

export default function Header({ query, onQuery, searchEnabled, onLogo }: Props) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => pin(ref.current!, "always"), []); // always stays at the top
  return (
    <header className="site-header" ref={ref}>
      <a className="logo" href={paths.home()} onClick={onLogo}>Family<span>Kitchen</span></a>
      <form className="search" role="search" onSubmit={(e) => e.preventDefault()}>
        <label className="sr-only" htmlFor="search-box">Search recipes by title</label>
        <input
          id="search-box"
          type="search"
          placeholder={searchEnabled ? "Search recipes" : "Search is on the home page"}
          value={searchEnabled ? query : ""}
          disabled={!searchEnabled}
          onChange={(e) => onQuery(e.target.value)}
          autoComplete="off"
        />
      </form>
      <nav className="header-actions" aria-label="Main">
        <a className="btn nav-link" href={paths.pantry()}>Pantry</a>
        <a className="btn nav-link" href={paths.shopping()}>Shopping list</a>
        <a className="btn primary" href={paths.newRecipe()}>Add recipe</a>
      </nav>
    </header>
  );
}
