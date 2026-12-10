// Run with: npm test
import { describe, expect, it } from "vitest";
import { stack, type Area } from "./pinned";

const header = (height: number): Area => ({ kind: "always", height });
const title = (height: number): Area => ({ kind: "optional", height });
const tools = (height: number): Area => ({ kind: "keep", height });
const tops = (areas: Area[], viewport: number) => stack(areas, viewport).map((p) => p.top);

describe("stack", () => {
  it("stacks the areas under each other when there is room", () => {
    expect(tops([header(68), title(100)], 720)).toEqual([0, 68]);
    expect(tops([header(68), title(60), tools(130)], 720)).toEqual([0, 68, 128]);
  });

  it("lets the title scroll away when it does not fit in 40%", () => {
    expect(tops([header(106), title(110)], 500)).toEqual([0, null]);
  });

  it("never unpins the header or the edit tools, however short the window", () => {
    expect(tops([header(200), title(60), tools(300)], 300)).toEqual([0, null, 200]);
  });

  it("unpins the title first, and the tools move up under the header", () => {
    expect(tops([header(106), title(64), tools(180)], 568)).toEqual([0, null, 106]);
  });

  it("never caps the edit tools below one row of buttons", () => {
    const [, place] = stack([header(106), tools(180)], 120);
    expect(place).toEqual({ top: 106, maxHeight: 60 });
  });

  it("caps tall edit tools at 80% of the window, header included", () => {
    const [, , place] = stack([header(106), title(64), tools(500)], 568);
    expect(place).toEqual({ top: 106, maxHeight: 348 });
  });
});
