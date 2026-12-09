// A tiny hash router (no router package). The page address after the # says which screen to show:
//   #/  home      #/pantry  pantry finder      #/shopping  shopping list     #/new  add a recipe      #/recipe/<id>  one recipe      #/edit/<id>  change a recipe
import { useEffect, useState } from "react";

export type Route =
  | { name: "home" }
  | { name: "new" }
  | { name: "pantry" }
  | { name: "shopping" }
  | { name: "recipe"; id: string }
  | { name: "edit"; id: string }
  | { name: "not-found" };

// Pure function (easy to test): turn "#/recipe/abc" into { name: "recipe", id: "abc" }.
export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, "").split("?")[0];
  const parts = path.split("/").filter((p) => p !== "");
  if (parts.length === 0) return { name: "home" };
  if (parts.length === 1 && parts[0] === "new") return { name: "new" };
  if (parts.length === 1 && parts[0] === "pantry") return { name: "pantry" };
  if (parts.length === 1 && parts[0] === "shopping") return { name: "shopping" };
  if (parts.length === 2 && (parts[0] === "recipe" || parts[0] === "edit")) {
    try {
      return { name: parts[0], id: decodeURIComponent(parts[1]) };
    } catch {
      return { name: "not-found" }; // a broken % code in the address
    }
  }
  return { name: "not-found" };
}

// Build the address for a screen. Ids are encoded so odd characters can't break the address.
export const paths = {
  home: () => "#/",
  newRecipe: () => "#/new",
  pantry: () => "#/pantry",
  shopping: () => "#/shopping",
  recipe: (id: string) => `#/recipe/${encodeURIComponent(id)}`,
  edit: (id: string) => `#/edit/${encodeURIComponent(id)}`,
};

// Is the header search box usable on this screen? Not on the add/edit forms: typing there would
// jump home and throw away what the person typed.
export function searchAllowed(route: Route): boolean {
  return route.name !== "new" && route.name !== "edit";
}

// Go to another screen.
export function navigate(hash: string): void {
  window.location.hash = hash;
}

// React hook: gives the current route and re-renders when the address changes.
export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseRoute(window.location.hash));
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return route;
}
