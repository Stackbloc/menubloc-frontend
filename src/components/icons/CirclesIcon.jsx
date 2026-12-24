/**
 * Circles icon (Andre 2026-12-20, approved image): two concentric incomplete circles, each an upper and a
 * lower arc with rounded ends, nothing inside; accent green since 2026-12-21 (as in the app). Vectorised from the approved image.
 * Never reuse the Connects icon for Circles, and never change this one into it.
 */
export const CIRCLES_ICON_COLOR = "#0f7a24";
/** Kept so imports of the old name keep working; it is the accent green now. */
export const CIRCLES_ICON_GRAY = CIRCLES_ICON_COLOR;

export default function CirclesIcon({ size = 24, color = CIRCLES_ICON_COLOR }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={1.7}
      strokeLinecap="round"
      aria-hidden="true"
      data-testid="circles-icon"
    >
      <path d="M4.1 9.8A8.2 8.2 0 0 1 19.9 9.8" />
      <path d="M4.1 14.2A8.2 8.2 0 0 0 19.9 14.2" />
      <path d="M7.3 9.8A5.2 5.2 0 0 1 16.7 9.8" />
      <path d="M7.3 14.2A5.2 5.2 0 0 0 16.7 14.2" />
    </svg>
  );
}
