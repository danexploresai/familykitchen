// Run with: npm test
import { describe, expect, it } from "vitest";
import { INGREDIENTS } from "./ingredients";
import { SAMPLE_PHOTOS } from "./samplePhotos";
import { makeSamples, samplesNeedingPhotos, shouldAddSamples } from "./samples";
import { dataUrlBytes } from "./photos";
import { isRecipe, type Recipe } from "./storage";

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

// Decode the base64 part of a data URL into a "binary string" (one character per byte).
function bytesOf(url: string): string {
  return atob(url.slice(url.indexOf(",") + 1));
}

describe("sample photos", () => {
  const samples = makeSamples(1000);

  it("each sample has a JPEG data URL that passes isRecipe", () => {
    for (const s of samples) {
      expect(s.photo, s.id).toMatch(/^data:image\/jpeg;base64,/);
      expect(isRecipe(s), s.id).toBe(true);
      const bytes = bytesOf(s.photo as string);
      expect(bytes.charCodeAt(0)).toBe(0xff); // real JPEG start marker
      expect(bytes.charCodeAt(1)).toBe(0xd8);
    }
  });

  it("each photo is under 300 KB", () => {
    for (const s of samples) expect(dataUrlBytes(s.photo as string), s.id).toBeLessThan(300 * 1024);
  });

  it("no photo carries EXIF or GPS data (no Exif APP1 segment)", () => {
    for (const s of samples) {
      const b = bytesOf(s.photo as string);
      // Walk the JPEG segments up to the image data: none may be APP1 (0xFFE1) holding "Exif".
      let i = 2;
      while (i + 4 <= b.length && b.charCodeAt(i) === 0xff && b.charCodeAt(i + 1) !== 0xda) {
        const marker = b.charCodeAt(i + 1);
        const len = (b.charCodeAt(i + 2) << 8) | b.charCodeAt(i + 3);
        if (marker === 0xe1) expect(b.slice(i + 4, i + 8), s.id).not.toBe("Exif");
        i += 2 + len;
      }
      expect(b.includes("Exif"), s.id).toBe(false);
      expect(b.includes("GPS"), s.id).toBe(false);
    }
  });

  it("the photo table covers exactly the 3 sample ids", () => {
    expect(Object.keys(SAMPLE_PHOTOS).sort()).toEqual(samples.map((s) => s.id).sort());
  });
});

describe("samplesNeedingPhotos (one-time upgrade)", () => {
  const fresh = makeSamples(1000);
  const noPhoto = (r: Recipe): Recipe => ({ ...r, photo: null });
  const mine: Recipe = { ...noPhoto(fresh[0]), id: "my-own", sample: false, title: "Mine" };

  it("fills a sample whose photo is null", () => {
    const out = samplesNeedingPhotos([noPhoto(fresh[0])]);
    expect(out).toHaveLength(1);
    expect(out[0].photo).toBe(SAMPLE_PHOTOS[fresh[0].id]);
    expect(isRecipe(out[0])).toBe(true);
    expect(out[0].title).toBe(fresh[0].title); // nothing else changes
  });

  it("leaves a sample that already has a photo alone (even your own photo)", () => {
    const own = { ...fresh[1], photo: "data:image/jpeg;base64,AAAA" };
    expect(samplesNeedingPhotos([own, fresh[2]])).toEqual([]);
  });

  it("ignores recipes that are not samples, even with a sample id", () => {
    const sameId = { ...noPhoto(fresh[0]), sample: false };
    expect(samplesNeedingPhotos([mine, sameId])).toEqual([]);
  });

  it("ignores samples with an unknown id (and ids like toString)", () => {
    const unknown = { ...noPhoto(fresh[0]), id: "sample-something-else" };
    const odd = { ...noPhoto(fresh[0]), id: "toString" };
    expect(samplesNeedingPhotos([unknown, odd])).toEqual([]);
  });

  it("a deleted sample is simply absent, so nothing comes back", () => {
    expect(samplesNeedingPhotos([])).toEqual([]);
  });

  it("returns only the changed ones from a mixed list", () => {
    const out = samplesNeedingPhotos([noPhoto(fresh[0]), fresh[1], mine, noPhoto(fresh[2])]);
    expect(out.map((r) => r.id).sort()).toEqual([fresh[0].id, fresh[2].id].sort());
  });
});
