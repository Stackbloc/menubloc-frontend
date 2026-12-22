/** Shared bits for the Circles pages (Public Circles, Andre 2026-12-20). */

export const CIRCLES_ROWS = [
  { key: "my", title: "My Circles", line: "Every Circle you belong to", to: "/account/circles/my" },
  { key: "public", title: "Public Circles", line: "Browse, join or create a Circle", to: "/account/circles/public", needsFlag: true },
  { key: "private", title: "Private Circles", line: "Invite-only groups you eat with", to: "/account/circles/private" },
];

export const circlePath = (crew) =>
  crew?.visibility === "public" ? `/account/circles/${crew.id}` : `/account/dining-crews/${crew?.id}`;

/** "Member of X Circle", without doubling the word Circle. The server sends the exact label; this is a fallback. */
export function memberOfLabel(m) {
  if (m?.label) return m.label;
  const name = String(m?.name || "").trim();
  return /\bcircle$/i.test(name) ? `Member of ${name}` : `Member of ${name} Circle`;
}

/** Plain-language messages for the server's Circle rule codes. */
export function circleErrorMessage(err) {
  const code = err?.payload?.code;
  if (code === "operator_required") return "This Circle has members. To delete it, please ask Menuply.";
  if (code === "transfer_required") return "You are the Administrator. Transfer administration to another member before you leave.";
  if (code === "delete_instead") return "You are the only member. Delete this Circle instead of leaving it.";
  if (code === "minor_not_eligible") return "Public Circles are not available for your account.";
  if (code === "administrator_only") return "Only the Circle Administrator can do this.";
  if (code === "feature_off") return "Public Circles are not available yet.";
  return err?.message || "Something went wrong. Please try again.";
}

export const crewKindLabel = (crew) => (crew?.visibility === "public" ? "Public" : "Private");
