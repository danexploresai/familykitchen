// The 3 starter recipes, marked "Sample". Each has a small photo (samplePhotos.ts).
// Dan can edit or delete them. Written from scratch for this app.
import { SAMPLE_PHOTOS } from "./samplePhotos";
import type { Recipe } from "./storage";

// localStorage remembers that samples were added once, so deleted samples never come back.
export const SAMPLES_FLAG = "recipe-finder-samples-added";
// localStorage remembers that the one-time photo upgrade for old samples was done.
export const SAMPLE_PHOTOS_FLAG = "recipe-finder-sample-photos-v1";

// Build the samples. "now" is passed in so the three get different "created" times (and tests are steady).
export function makeSamples(now: number): Recipe[] {
  const base = { customIngredients: [], sample: true };
  return [
    {
      ...base, id: "sample-garlic-pasta", photo: SAMPLE_PHOTOS["sample-garlic-pasta"], title: "Garlic butter pasta", createdAt: now - 2,
      ingredients: ["pasta", "garlic", "butter", "parmesan", "parsley", "salt", "pepper"],
      amounts: "200 g pasta\n3 cloves garlic\n3 tbsp butter\n1/4 cup grated parmesan\nHandful of parsley",
      steps: "Boil the pasta in salted water until tender.\nMelt the butter in a pan and cook the garlic for 1 minute.\nToss the drained pasta in the pan with a splash of pasta water.\nStir in the parmesan and parsley. Season with pepper.",
      minutes: 20, servings: 2, category: "Dinner",
    },
    {
      ...base, id: "sample-veggie-omelette", photo: SAMPLE_PHOTOS["sample-veggie-omelette"], title: "Veggie omelette", createdAt: now - 1,
      ingredients: ["egg", "bell-pepper", "onion", "cheddar", "butter", "salt", "pepper"],
      amounts: "3 eggs\n1/2 bell pepper, diced\n1/4 onion, diced\n1/4 cup grated cheddar\n1 tsp butter",
      steps: "Cook the pepper and onion in butter for 3 minutes.\nBeat the eggs with salt and pepper and pour over the vegetables.\nWhen nearly set, add the cheese and fold the omelette in half.",
      minutes: 10, servings: 1, category: "Breakfast",
    },
    {
      ...base, id: "sample-chicken-fried-rice", photo: SAMPLE_PHOTOS["sample-chicken-fried-rice"], title: "Chicken fried rice", createdAt: now,
      ingredients: ["rice", "chicken-breast", "egg", "carrot", "scallion", "soy-sauce", "vegetable-oil", "garlic"],
      amounts: "2 cups cooked rice (cold)\n1 chicken breast, diced\n2 eggs\n1 carrot, diced\n3 scallions\n3 tbsp soy sauce\n2 cloves garlic",
      steps: "Cook the chicken in hot oil until golden, then set aside.\nScramble the eggs in the same pan and break them up.\nAdd the carrot and garlic and cook for 2 minutes.\nAdd the rice, chicken and soy sauce and fry for 4 minutes.\nTop with sliced scallions.",
      minutes: 25, servings: 3, category: "Dinner",
    },
  ];
}

// Add the samples only on a first run: nothing saved yet and they were never added before.
// (Old prototype data counts as "saved", so those users don't get samples.)
export function shouldAddSamples(savedCount: number, alreadyAdded: boolean): boolean {
  return savedCount === 0 && !alreadyAdded;
}

// One-time upgrade for browsers that saved the samples before they had photos.
// Returns only the recipes that changed (a sample, a known id, photo still null). Samples that already
// have a photo, recipes Dan wrote himself and unknown ids are left alone. Deleted samples are not in the
// list, so they never come back.
export function samplesNeedingPhotos(recipes: Recipe[]): Recipe[] {
  const changed: Recipe[] = [];
  for (const r of recipes) {
    const photo = Object.hasOwn(SAMPLE_PHOTOS, r.id) ? SAMPLE_PHOTOS[r.id] : undefined;
    if (r.sample === true && r.photo === null && photo) changed.push({ ...r, photo });
  }
  return changed;
}
