import { CANONICAL_ORIGIN } from "./canonicalUrlCore.js";

function page(path, title, description, changefreq = "monthly", priority = 0.5) {
  return {
    path,
    title,
    description,
    canonical: `${CANONICAL_ORIGIN}${path}`,
    ogTitle: title,
    ogDescription: description,
    ogImage: `${CANONICAL_ORIGIN}/menuply-share-default.png`,
    changefreq,
    priority,
  };
}

export const INDEXABLE_STATIC_PAGES = [
  page("/", "Menuply | Discover Local Menus, Deals & Nutrition", "Browse restaurant menus near you. Find dishes, deals, and nutrition insights on Menuply.", "daily", 1),
  page("/foodtrucks", "Food Truck Directory | Menuply", "Discover public food truck profiles and schedules on Menuply.", "weekly", 0.6),
  page("/about", "About Menuply | Find, Explore & Share Food", "Menuply helps people find, explore, share, and experience food together—menus, social dining, and better restaurant economics."),
  page("/contact", "Contact Menuply | Get in Touch", "Contact the Menuply team for support, restaurant partnerships, or general inquiries.", "monthly", 0.4),
  page("/pricing", "Restaurant Pricing | Menuply", "Review Menuply restaurant plans and pricing.", "monthly", 0.4),
  page("/terms", "Terms of Service | Menuply", "Read the Menuply Terms of Service governing use of the platform.", "monthly", 0.3),
  page("/menu-price-integrity", "Menu Price Integrity | Menuply", "How Menuply keeps restaurant prices at or below the regular menu price.", "monthly", 0.3),
  page("/privacy", "Privacy Policy | Menuply", "Read the Menuply Privacy Policy covering how your data is collected and used.", "monthly", 0.3),
  page("/restaurant/onboarding", "List Your Restaurant on Menuply | Get Found Online", "Join Menuply and get your restaurant menu in front of local customers searching for food."),
  page("/signup", "Restaurant Sign Up | Menuply", "Create your Menuply restaurant account and start managing your menu online.", "monthly", 0.4),
  page("/franchises", "Restaurant Franchises | Menuply", "Learn about franchise restaurant participation on Menuply."),
];

export const INDEXABLE_STATIC_META = Object.fromEntries(
  INDEXABLE_STATIC_PAGES.map((entry) => [entry.path, entry])
);

/**
 * Permanent redirects from vercel.json ("redirects"), path → destination.
 * The sitemap lists the destination instead (a sitemap URL that 308s is a Search
 * Console "Page with redirect"). test/sitemapRedirectsContract.test.js keeps this
 * in step with vercel.json.
 */
export const SITEMAP_PATH_REDIRECTS = Object.freeze({
  "/.well-known/change-password": "/account/forgot-password",
  "/wall/usc": "/clusters/california/los-angeles/usc?wall=full",
  "/clusters/california/indio/coachella-2027": "/clusters/california/indio/indio-festival-grounds",
});
