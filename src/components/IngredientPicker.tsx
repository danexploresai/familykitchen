// Pick a recipe's ingredients from the ingredient list (the same one the Pantry page shows).
// Tick boxes, filter by typing, and "add new ingredient" when something is missing.
import { useState } from "react";
import type { CategoryGroup, FormAddResult, Ingredient } from "../types";
import { revealBelowPinned } from "../pinned";

type Props = {
  selected: string[]; // ids ticked so far
  groups: CategoryGroup[]; // the ingredient list by category
  extra: Ingredient[]; // this recipe's added ingredients (names for ones no longer listed)
  error?: string; // message from validation, shown under the picker
  onChange: (selected: string[]) => void;
  onAdd: (name: string) => FormAddResult;
  unsaved: boolean; // true when the ingredient list cannot be saved
};

export default function IngredientPicker({ selected, groups, extra, error, onChange, onAdd, unsaved }: Props) {
  const [filter, setFilter] = useState("");
  const [newName, setNewName] = useState("");
  const [note, setNote] = useState(""); // problem or news about "add new ingredient"

  const all = [...groups.flatMap((g) => g.items), ...extra];
  const needle = filter.trim().toLowerCase();
  // While filtering, keep only matching items and the categories that have some.
  const shown = needle === "" ? groups : groups
    .map((g) => ({ ...g, items: g.items.filter((i) => i.name.toLowerCase().includes(needle)) }))
    .filter((g) => g.items.length > 0);

  // Tick or untick one ingredient.
  function toggle(id: string) {
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  }

  // "Add ingredient" button (also the Enter key in the name box).
  function addNew() {
    const result = onAdd(newName);
    if (!result.ok) {
      setNote(result.error);
      return;
    }
    const { ingredient, isNew } = result;
    if (!selected.includes(ingredient.id)) onChange([...selected, ingredient.id]);
    setNote(isNew ? "" : `"${ingredient.name}" is already in the list, so it was ticked.`);
    setNewName("");
  }

  const nameOf = (id: string) => all.find((i) => i.id === id)?.name ?? id;

  return (
    <fieldset className="picker" aria-describedby={error ? "ingredients-error" : undefined}>
      <legend>Ingredients (required)</legend>

      {/* What is ticked so far, with a way to remove each one. */}
      <p className="muted" aria-live="polite">
        {selected.length === 0 ? "Nothing picked yet." : `${selected.length} picked:`}
      </p>
      {selected.length > 0 && (
        <ul className="chips">
          {selected.map((id) => (
            <li key={id}>
              {nameOf(id)}
              <button type="button" className="chip-x" aria-label={`Remove ${nameOf(id)}`} onClick={() => toggle(id)}>
                x
              </button>
            </li>
          ))}
        </ul>
      )}

      <label htmlFor="ingredient-filter">Find an ingredient</label>
      <input id="ingredient-filter" type="search" value={filter} placeholder="Type to narrow the list"
        autoComplete="off" onChange={(e) => setFilter(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} />

      <div className="picker-list" tabIndex={0} aria-label="Ingredient list" onFocus={(e) => revealBelowPinned(e.target)}>
        {shown.length === 0 && <p className="muted">No ingredient matches. Add it below.</p>}
        {shown.map((g) => (
          <fieldset key={g.category} className="picker-group">
            <legend>{g.category}</legend>
            {g.items.length === 0 && <p className="muted">No items yet.</p>}
            <div className="picker-items">
              {g.items.map((i) => (
                <label key={i.id} className="check">
                  <input type="checkbox" checked={selected.includes(i.id)} onChange={() => toggle(i.id)} />
                  <span>{i.name}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>

      <label htmlFor="new-ingredient">Not in the list? Add new ingredient</label>
      <div className="row">
        <input id="new-ingredient" value={newName} placeholder="For example: Kimchi" autoComplete="off"
          maxLength={60} onChange={(e) => { setNewName(e.target.value); setNote(""); }}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addNew(); } }} />
        <button type="button" className="narrow" onClick={addNew}>Add ingredient</button>
      </div>
      {note && <p className="field-error" role="status">{note}</p>}
      {unsaved && <p className="warn" role="alert">New ingredients cannot be saved to the list in this browser. Ones used by a saved recipe are still kept with it.</p>}
      {error && <p id="ingredients-error" className="field-error">{error}</p>}
    </fieldset>
  );
}
