import CirclesIcon from "../../../components/icons/CirclesIcon.jsx";

/** Default Circle image (Andre 2026-12-20): the approved gray Circles icon. Custom image upload is deferred (no image moderation). */
export default function CircleImage({ size = 44 }) {
  return (
    <span data-testid="circle-image" style={{ width: size, height: size, borderRadius: size / 2, background: "#eceef0", display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
      <CirclesIcon size={Math.round(size * 0.65)} />
    </span>
  );
}
