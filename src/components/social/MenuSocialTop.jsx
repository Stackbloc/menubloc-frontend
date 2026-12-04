/**
 * 2026-12-04 · Plan 85: the top of a public menu. Opened at a dish (?highlightItem= from search, a deal,
 * a post, a shared link): that dish in a box with the open social strip. Otherwise the restaurant strip.
 * The dish also stays in its place in the list, highlighted as before.
 */
import { getNormalizedMenuItemId } from "../../lib/menuItemIdentity.js";
import { formatMenuItemName } from "../../utils/formatMenuItemName.js";
import { PLUM } from "../../lib/onTheWay.js";
import { findMenuDish, stripSourceFrom } from "../../lib/socialStrip.js";
import SocialStrip from "./SocialStrip.jsx";

export default function MenuSocialTop({ restaurant, sections, dishId = null, from = null, priceOf = null }) {
  const item = findMenuDish(sections, dishId);
  if (!item) return dishId && !sections?.length ? null : <SocialStrip restaurant={restaurant} source="menu" style={{ margin: "10px 0" }} />;
  const name = formatMenuItemName(item.name || item.item_name || "") || "This dish";
  const description = String(item.description || "").trim();
  const price = priceOf ? priceOf(item) : null;
  const source = stripSourceFrom(from);
  return (
    <section aria-label={source === "search" ? "Matches your search" : "Your dish"} data-testid="menu-social-dish" style={st.box}>
      <p style={st.kicker}>{source === "search" ? "Matches your search" : "Your dish"}</p>
      <div style={st.head}>
        <h2 style={st.name}>{name}</h2>
        {price ? <span style={st.price}>{price}</span> : null}
      </div>
      {description ? <p style={st.description}>{description}</p> : null}
      <SocialStrip restaurant={restaurant} dish={{ ...item, id: getNormalizedMenuItemId(item), name }} source={source} style={{ marginTop: 8 }} />
    </section>
  );
}

const st = {
  box: { margin: "10px 0", padding: 10, borderRadius: 14, border: `1px solid ${PLUM.border}`, background: "#fff", color: "#101828", textAlign: "left" },
  kicker: { margin: "0 0 4px", fontSize: 11, fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase", color: PLUM.fill },
  head: { display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 },
  name: { margin: 0, fontSize: 16, lineHeight: "22px", fontWeight: 800, color: "#101828", overflowWrap: "anywhere", textTransform: "none", letterSpacing: 0 },
  price: { fontSize: 15, fontWeight: 700, color: "#101828", whiteSpace: "nowrap" },
  description: { margin: "2px 0 0", fontSize: 13, lineHeight: "18px", color: "#475467" },
};
