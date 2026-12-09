// Run with: npm test
// Only the maths and the checks are tested here. The canvas part needs a real browser,
// so it is checked by hand (see the README).
import { afterEach, describe, expect, it, vi } from "vitest";
import { dataUrlBytes, shrinkPhoto, shrunkSize } from "./photos";

describe("shrunkSize", () => {
  it("shrinks a wide photo to 1200 px and keeps the shape", () => {
    expect(shrunkSize(4000, 3000)).toEqual({ width: 1200, height: 900 });
  });

  it("shrinks a tall photo by width too", () => {
    expect(shrunkSize(3000, 4000)).toEqual({ width: 1200, height: 1600 });
  });

  it("leaves a small photo alone", () => {
    expect(shrunkSize(800, 600)).toEqual({ width: 800, height: 600 });
    expect(shrunkSize(1200, 700)).toEqual({ width: 1200, height: 700 });
  });

  it("never gives a height of 0", () => {
    expect(shrunkSize(12000, 1).height).toBe(1);
  });

  it("caps a very tall photo so the longest side is 2400 at most", () => {
    const size = shrunkSize(1080, 20000);
    expect(size.height).toBe(2400);
    expect(size.width).toBe(130);
    expect(shrunkSize(1000, 3000)).toEqual({ width: 800, height: 2400 });
  });

  it("refuses a photo with no size", () => {
    expect(() => shrunkSize(0, 100)).toThrow();
    expect(() => shrunkSize(100, NaN)).toThrow();
  });
});

describe("dataUrlBytes", () => {
  it("estimates the photo size from a data URL", () => {
    expect(dataUrlBytes("data:image/jpeg;base64," + "A".repeat(400))).toBe(300);
    expect(dataUrlBytes("nonsense")).toBe(0);
  });
});

describe("shrinkPhoto", () => {
  it("refuses a file that is not a picture", async () => {
    const notPicture = new File(["hello"], "notes.txt", { type: "text/plain" });
    await expect(shrinkPhoto(notPicture)).rejects.toThrow("not a picture");
  });
});

describe("shrinkPhoto with a bad canvas", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("rejects a canvas result that is not a JPEG (too-big canvases give 'data:,')", async () => {
    vi.stubGlobal("createImageBitmap", async () => ({ width: 1080, height: 20000, close() {} }));
    vi.stubGlobal("document", {
      createElement: () => ({
        getContext: () => ({ drawImage() {} }),
        toDataURL: () => "data:,",
      }),
    });
    const pic = new File(["x"], "tall.jpg", { type: "image/jpeg" });
    await expect(shrinkPhoto(pic)).rejects.toThrow("could not shrink");
  });
});
