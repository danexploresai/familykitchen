// The built-in ingredient pick list. Written from scratch for this app.
// Recipes and the pantry store the id (lowercase, hyphenated), never the display name.
import type { Ingredient } from "./types";

// Salt, pepper and water are always assumed: they never count as missing and never need ticking.
export const ASSUMED_IDS: readonly string[] = ["salt", "pepper", "water"];

export function isAssumed(id: string): boolean {
  return ASSUMED_IDS.includes(id);
}

// Short helper so the list below stays easy to read: category name, then [id, display name] pairs.
function group(category: string, items: [string, string][]): Ingredient[] {
  return items.map(([id, name]) => ({ id, name, category }));
}

export const INGREDIENTS: Ingredient[] = [
  ...group("Vegetables", [
    ["onion", "Onion"], ["garlic", "Garlic"], ["carrot", "Carrot"], ["potato", "Potato"],
    ["tomato", "Tomato"], ["bell-pepper", "Bell pepper"], ["broccoli", "Broccoli"], ["spinach", "Spinach"],
    ["mushroom", "Mushroom"], ["zucchini", "Zucchini"], ["cucumber", "Cucumber"], ["celery", "Celery"],
    ["lettuce", "Lettuce"], ["cabbage", "Cabbage"], ["cauliflower", "Cauliflower"], ["corn", "Corn"],
    ["green-beans", "Green beans"], ["sweet-potato", "Sweet potato"], ["scallion", "Scallion"],
    ["ginger", "Fresh ginger"],
  ]),
  ...group("Fruit", [
    ["lemon", "Lemon"], ["lime", "Lime"], ["apple", "Apple"], ["banana", "Banana"],
    ["orange", "Orange"], ["strawberry", "Strawberries"], ["blueberry", "Blueberries"], ["avocado", "Avocado"],
  ]),
  ...group("Meat and poultry", [
    ["chicken-breast", "Chicken breast"], ["chicken-thigh", "Chicken thighs"], ["ground-beef", "Ground beef"],
    ["beef-steak", "Beef steak"], ["pork-chop", "Pork chops"], ["bacon", "Bacon"], ["sausage", "Sausage"],
    ["ham", "Ham"], ["ground-turkey", "Ground turkey"],
  ]),
  ...group("Fish and seafood", [
    ["salmon", "Salmon"], ["tuna", "Tuna"], ["shrimp", "Shrimp"], ["white-fish", "White fish fillet"],
  ]),
  ...group("Dairy and eggs", [
    ["egg", "Eggs"], ["milk", "Milk"], ["butter", "Butter"], ["cheddar", "Cheddar cheese"],
    ["parmesan", "Parmesan"], ["mozzarella", "Mozzarella"], ["cream", "Cream"], ["yogurt", "Yogurt"],
    ["sour-cream", "Sour cream"], ["cream-cheese", "Cream cheese"],
  ]),
  ...group("Baking", [
    ["flour", "Flour"], ["sugar", "Sugar"], ["brown-sugar", "Brown sugar"], ["baking-powder", "Baking powder"],
    ["baking-soda", "Baking soda"], ["yeast", "Yeast"], ["vanilla", "Vanilla extract"], ["cocoa", "Cocoa powder"],
    ["chocolate-chips", "Chocolate chips"], ["cornstarch", "Cornstarch"], ["honey", "Honey"],
  ]),
  ...group("Herbs and spices", [
    ["basil", "Basil"], ["parsley", "Parsley"], ["oregano", "Oregano"], ["thyme", "Thyme"],
    ["rosemary", "Rosemary"], ["cilantro", "Cilantro"], ["cinnamon", "Cinnamon"], ["paprika", "Paprika"],
    ["cumin", "Cumin"], ["chili-flakes", "Chili flakes"], ["curry-powder", "Curry powder"],
    ["bay-leaf", "Bay leaf"],
  ]),
  ...group("Pantry staples", [
    ["salt", "Salt"], ["pepper", "Pepper"], ["water", "Water"], ["olive-oil", "Olive oil"],
    ["vegetable-oil", "Vegetable oil"], ["vinegar", "Vinegar"], ["soy-sauce", "Soy sauce"],
    ["tomato-sauce", "Tomato sauce"], ["canned-tomatoes", "Canned tomatoes"], ["chicken-broth", "Chicken broth"],
    ["mustard", "Mustard"], ["mayonnaise", "Mayonnaise"], ["peanut-butter", "Peanut butter"],
  ]),
  ...group("Grains and pasta", [
    ["rice", "Rice"], ["pasta", "Pasta"], ["spaghetti", "Spaghetti"], ["bread", "Bread"],
    ["oats", "Rolled oats"], ["tortilla", "Tortillas"], ["breadcrumbs", "Breadcrumbs"], ["noodles", "Noodles"],
  ]),
  ...group("Beans and nuts", [
    ["black-beans", "Black beans"], ["chickpeas", "Chickpeas"], ["lentils", "Lentils"],
    ["kidney-beans", "Kidney beans"], ["almonds", "Almonds"], ["walnuts", "Walnuts"],
  ]),
];

// Find an ingredient's display name by id. "extra" holds ingredients Dan added himself.
// If the id is unknown, show the id itself so nothing ever displays as blank.
export function ingredientName(id: string, extra: Ingredient[] = []): string {
  const found = [...INGREDIENTS, ...extra].find((i) => i.id === id);
  return found ? found.name : id;
}

// The list grouped by category, in the order the categories first appear (for the pantry screen).
export function groupByCategory(list: Ingredient[] = INGREDIENTS): { category: string; items: Ingredient[] }[] {
  const groups: { category: string; items: Ingredient[] }[] = [];
  for (const item of list) {
    let g = groups.find((x) => x.category === item.category);
    if (!g) {
      g = { category: item.category, items: [] };
      groups.push(g);
    }
    g.items.push(item);
  }
  return groups;
}
