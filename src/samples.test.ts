// Run with: npm test
import { describe, expect, it } from "vitest";
import { INGREDIENTS } from "./ingredients";
import { makeSamples, shouldAddSamples } from "./samples";
import { isRecipe } from "./storage";

describe("sample recipes", () => {
  const samples = makeSamples(1000);

  it("there are 3, all valid and marked Sample", () => {
    expect(samples).toHaveLength(3);
    for (const s of samples) {
      expect(isRecipe(s)).toBe(true);
      expect(s.sample).toBe(true);
    }
  });

  it("ids are unique and every ingredient is in the built-in list", () => {
    expect(new Set(samples.map((s) => s.id)).size).toBe(3);
    const known = new Set(INGREDIENTS.map((i) => i.id));
    for (const s of samples) for (const id of s.ingredients) expect(known.has(id), `${s.id}: ${id}`).toBe(true);
  });

  it("have different created times", () => {
    expect(new Set(samples.map((s) => s.createdAt)).size).toBe(3);
  });
});

describe("shouldAddSamples", () => {
  it("only on a first run with nothing saved", () => {
    expect(shouldAddSamples(0, false)).toBe(true);
    expect(shouldAddSamples(0, true)).toBe(false); // Dan deleted them: don't bring them back
    expect(shouldAddSamples(5, false)).toBe(false);
    expect(shouldAddSamples(5, true)).toBe(false);
  });
});
