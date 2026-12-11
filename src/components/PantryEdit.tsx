// Two small pieces used by the Pantry page while editing the list: a "type a name and add it" box,
// and an "Are you sure?" box shown on the page itself (no browser pop-ups).
import { useEffect, useId, useRef, useState, type FormEvent } from "react";

type AddNameProps = {
  label: string;
  button: string;
  onAdd: (name: string) => string | undefined; // returns the reason when the name is refused
};

export function AddName({ label, button, onAdd }: AddNameProps) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const id = useId();

  function submit(e: FormEvent) {
    e.preventDefault();
    const problem = onAdd(name);
    setError(problem ?? "");
    if (!problem) setName("");
  }

  return (
    <form onSubmit={submit}>
      <div className="row">
        <label className="sr-only" htmlFor={id}>{label}</label>
        <input id={id} value={name} placeholder={label} maxLength={60} autoComplete="off"
          aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined}
          onChange={(e) => { setName(e.target.value); setError(""); }} />
        <button type="submit" className="narrow">{button}</button>
      </div>
      {error && <p id={`${id}-error`} className="field-error" role="alert">{error}</p>}
    </form>
  );
}

// "question" is the bold first line; it stays "Are you sure?" unless a caller gives its own.
type ConfirmProps = { question?: string; text: string; yes: string; onYes: () => void; onCancel: () => void };

export function ConfirmBox({ question = "Are you sure?", text, yes, onYes, onCancel }: ConfirmProps) {
  const id = useId();
  const cancel = useRef<HTMLButtonElement>(null);
  // Start on Cancel (the safe choice); this also brings the box into view.
  useEffect(() => { cancel.current?.focus(); }, []);

  return (
    <div className="confirm" role="alertdialog" aria-labelledby={id}>
      <p id={id}><strong>{question}</strong> {text}</p>
      <div className="row">
        <button type="button" className="danger" onClick={onYes}>{yes}</button>
        <button type="button" ref={cancel} onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
