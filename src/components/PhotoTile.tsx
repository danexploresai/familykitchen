// Shows a recipe's photo, or (when there is none) a coloured tile with the title's first letter.
const COLOURS = ["#c0392b", "#d35400", "#b7791f", "#2f855a", "#2b6cb0", "#6b46c1", "#b83280", "#2c7a7b"];

// The same title always gets the same colour.
export function tileColour(title: string): string {
  let sum = 0;
  for (const ch of title) sum = (sum * 31 + ch.charCodeAt(0)) % 1000;
  return COLOURS[sum % COLOURS.length];
}

export default function PhotoTile({ photo, title }: { photo: string | null; title: string }) {
  if (photo) return <img className="photo-fill" src={photo} alt="" />;
  const letter = title.trim().charAt(0).toUpperCase() || "?";
  return (
    <div className="photo-fill tile" style={{ background: tileColour(title) }} aria-hidden="true">
      {letter}
    </div>
  );
}
