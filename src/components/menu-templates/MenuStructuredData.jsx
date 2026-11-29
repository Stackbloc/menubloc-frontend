/**
 * 2026-11-29 · machine-readable menus: schema.org Menu JSON-LD on the rendered page, for composed and
 * standard menus alike. Search crawlers already get it from the server (middleware.js); then nothing is added.
 */
import { useEffect } from "react";
import { buildMenuJsonLd } from "../../lib/seo/jsonLdBuilders.js";

export default function MenuStructuredData({ data, sections, restaurantId, restaurantName }) {
  useEffect(() => {
    const served = [...document.querySelectorAll('script[type="application/ld+json"]:not([data-menuply-jsonld])')];
    if (served.some((s) => /"@type":\s*"Menu"/.test(s.textContent))) return undefined;
    const menu = buildMenuJsonLd(sections, { id: restaurantId, name: restaurantName, slug: data?.slug, city: data?.city, state: data?.state },
      { maxItems: 5000, maxSections: 300 }); // the whole menu, not the crawler cap
    if (!menu) return undefined;
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.dataset.menuplyJsonld = "";
    script.textContent = JSON.stringify({ "@context": "https://schema.org", ...menu });
    document.head.appendChild(script);
    return () => script.remove();
  }, [sections, restaurantId, restaurantName, data?.slug, data?.city, data?.state]);
  return null;
}
