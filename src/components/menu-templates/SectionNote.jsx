/**
 * The note a restaurant gives for a whole category (allergen guide, ordering or preparation note).
 * Menu design standard 2026-12-24: shown once under the category heading, never copied into each dish.
 * Draws nothing when the category has no note. Colour is inherited, so it follows each layout's theme.
 */
export default function SectionNote({ section, align = "left" }) {
  const note = String(section?.description || "").trim();
  if (!note) return null;
  return (
    <p
      data-testid="menu-section-note"
      style={{ margin: "0 0 12px", fontSize: 13, lineHeight: 1.45, fontWeight: 400, opacity: 0.8, textAlign: align, whiteSpace: "pre-line" }}
    >
      {note}
    </p>
  );
}
