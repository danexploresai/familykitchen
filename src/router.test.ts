// Run with: npm test
import { describe, expect, it } from "vitest";
import { parseRoute, paths, searchAllowed } from "./router";

describe("parseRoute", () => {
  it("knows the home page", () => {
    for (const h of ["", "#", "#/", "#//"]) expect(parseRoute(h)).toEqual({ name: "home" });
  });
  it("knows add, view and edit", () => {
    expect(parseRoute("#/new")).toEqual({ name: "new" });
    expect(parseRoute("#/pantry")).toEqual({ name: "pantry" });
    expect(paths.pantry()).toBe("#/pantry");
    expect(parseRoute("#/recipe/abc")).toEqual({ name: "recipe", id: "abc" });
    expect(parseRoute("#/edit/abc")).toEqual({ name: "edit", id: "abc" });
  });
  it("ignores a trailing slash and a query", () => {
    expect(parseRoute("#/recipe/abc/")).toEqual({ name: "recipe", id: "abc" });
    expect(parseRoute("#/recipe/abc?x=1")).toEqual({ name: "recipe", id: "abc" });
  });
  it("gives not-found for unknown or incomplete addresses", () => {
    for (const h of ["#/nope", "#/recipe", "#/edit", "#/recipe/a/b", "#/new/x", "#/recipe/%E0%A4%A"]) {
      expect(parseRoute(h)).toEqual({ name: "not-found" });
    }
  });
  it("round-trips ids with odd characters", () => {
    const id = "a b/c#d?e";
    expect(parseRoute(paths.recipe(id))).toEqual({ name: "recipe", id });
    expect(parseRoute(paths.edit(id))).toEqual({ name: "edit", id });
  });
});

describe("searchAllowed", () => {
  it("is off on the add and edit forms, on elsewhere", () => {
    expect(searchAllowed({ name: "new" })).toBe(false);
    expect(searchAllowed({ name: "edit", id: "a" })).toBe(false);
    expect(searchAllowed({ name: "home" })).toBe(true);
    expect(searchAllowed({ name: "recipe", id: "a" })).toBe(true);
    expect(searchAllowed({ name: "not-found" })).toBe(true);
  });
});

describe("shopping route", () => {
  it("knows the shopping list page", () => {
    expect(parseRoute("#/shopping")).toEqual({ name: "shopping" });
    expect(paths.shopping()).toBe("#/shopping");
    expect(parseRoute("#/shopping/x")).toEqual({ name: "not-found" });
  });
});
