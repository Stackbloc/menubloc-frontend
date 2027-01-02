/** Shared bits for the Circles pages (Public Circles, Andre 2026-12-20). */

/** The two permanent types, shown when a Circle is created (Andre 2027-01-01). */
export const CIRCLE_TYPE_EXPLAINER = Object.freeze({
  private: "Private Circle: only members can find it or see who is in it and what is said. People join by invitation, and you can use it for dining plans and I'm Hungry.",
  public: "Public Circle: anyone 18 or older can find and join it, wherever they are. It is not used for personal dining plans or I'm Hungry.",
  permanent: "The type can't be changed after the Circle is created.",
});

export const CIRCLE_TABS = [
  { key: "private", title: "Private Circles", line: "Private groups based on shared interests or communities." },
  { key: "public", title: "Public Circles", line: "Public groups based on shared interests or communities.", needsFlag: true },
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
