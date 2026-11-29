/** 2026-11-29 (Andre): "Social" — three people. Distinct from the two-person Invite to Eat icon. */
export default function SocialIcon({ size = 22, color = "currentColor" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="7.5" r="3.2" />
      <path d="M6.8 20v-1.2a5.2 5.2 0 0 1 10.4 0V20" />
      <circle cx="4.6" cy="10" r="2.1" />
      <path d="M1.6 18.4v-.6a3.6 3.6 0 0 1 4.6-3.45" />
      <circle cx="19.4" cy="10" r="2.1" />
      <path d="M22.4 18.4v-.6a3.6 3.6 0 0 0-4.6-3.45" />
    </svg>
  );
}
