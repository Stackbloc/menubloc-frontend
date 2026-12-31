/**
 * My Month in Food — About Me icon link + model shaping + routes.
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildMonthInFoodModel, shiftYm } from "../src/pages/consumer/monthInFood/buildMonthInFoodModel.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

test("About Me uses Month in Food icon with hover title", () => {
  const hero = read("src/pages/consumer/myMenuply/DinerIdentityHero.jsx");
  assert.match(hero, /monthInFoodHref/);
  assert.match(hero, /data-testid="month-in-food-link"/);
  assert.match(hero, /title="My Month in Food"/);
  assert.match(hero, /aria-label="My Month in Food"/);
  assert.match(hero, /monthInFoodIconLink/);
  assert.doesNotMatch(hero, />\s*My Month in Food\s*</);
});

test("self and peer hubs wire Month in Food hrefs", () => {
  const mine = read("src/pages/consumer/MyMenuplyPage.jsx");
  const peer = read("src/pages/consumer/ConsumerConnectionPeerPage.jsx");
  assert.match(mine, /monthInFoodHref=\{MY_MENUPLY_MONTH_IN_FOOD_PATH\}/);
  assert.match(peer, /\/account\/connections\/\$\{encodeURIComponent\(String\(peerId\)\)\}\/month-in-food/);
});

test("App routes Month in Food self and peer pages", () => {
  const app = read("src/App.jsx");
  assert.match(app, /MonthInFoodPage/);
  assert.match(app, /path="\/my-menuply\/month-in-food"/);
  assert.match(app, /path="\/account\/connections\/:peerId\/month-in-food"/);
});

test("consumerApi exposes month-in-food helpers", () => {
  const api = read("src/lib/consumerApi.js");
  assert.match(api, /export const getMonthInFood/);
  assert.match(api, /export const getPeerMonthInFood/);
  assert.match(api, /\/api\/consumer\/month-in-food/);
  assert.match(api, /\/api\/consumer\/connections\/.*month-in-food/);
});

test("footer Copy Link keeps placement; shareUtils + ShareModal for menuply.com URL", () => {
  const footer = read("src/pages/consumer/monthInFood/MonthInFoodFooter.jsx");
  assert.match(footer, /buildConsumerPathShareData/);
  assert.match(footer, /ShareModal/);
  assert.match(footer, /Copy [Ll]ink/);
  assert.match(footer, /data-testid="month-in-food-footer-share"/);
  assert.doesNotMatch(footer, /buildMenuplyPathShareData/);
  assert.doesNotMatch(footer, /diningCrewInviteShare/);
});

test("share icon stays next to Month in Food title only (not sticky header)", () => {
  const page = read("src/pages/consumer/monthInFood/MonthInFoodPage.jsx");
  const sections = read("src/pages/consumer/monthInFood/MonthInFoodSections.jsx");
  assert.match(page, /buildConsumerPathShareData/);
  assert.match(page, /from "\.\.\/\.\.\/\.\.\/components\/share\/shareUtils\.js"/);
  assert.match(page, /<StickyPageHeader title="My Month in Food" \/>/);
  assert.doesNotMatch(page, /titleAccessory=\{shareAccessory\}/);
  assert.doesNotMatch(page, /data-testid="month-in-food-share"/);
  assert.doesNotMatch(page, /buildMenuplyPathShareData/);
  assert.doesNotMatch(page, /diningCrewInviteShare/);
  assert.match(sections, /shareData/);
  assert.match(sections, /data-testid="month-in-food-title-share"/);
  assert.match(sections, /ShareButton/);
});

test("My Menuply surfaces Account settings without drawer-only path", () => {
  const mine = read("src/pages/consumer/MyMenuplyPage.jsx");
  const header = read("src/components/StickyPageHeader.jsx");
  assert.match(mine, /data-testid="my-menuply-account-settings"/);
  assert.match(mine, /to="\/account"/);
  assert.match(mine, /feed-profile-settings-row/);
  assert.doesNotMatch(mine, /stickyTitleAndFeed|my-menuply-sticky-head/);
  assert.doesNotMatch(mine, /SeeWhosEatingSurface/);
  assert.match(header, /titleAccessory/);
  assert.match(header, /sticky-header-account-settings/);
  assert.match(header, /MY_MENUPLY_PROFILE_PATH/);
});

test("shiftYm walks calendar months", () => {
  assert.equal(shiftYm("2025-05", -1), "2025-04");
  assert.equal(shiftYm("2025-01", -1), "2024-12");
  assert.equal(shiftYm("2025-12", 1), "2026-01");
});

test("buildMonthInFoodModel empty month hides cuisine and mood", () => {
  const model = buildMonthInFoodModel({
    ym: "2025-05",
    month_label: "May 2025",
    diary_visible: true,
    is_self: true,
    diary: [],
    wants: [],
    plans: [],
    events: [],
    profile_media: [],
    likes_in_month: 0,
    food_activity_count: 0,
    new_restaurants_count: 0,
  });
  assert.equal(model.totalMeals, 0);
  assert.equal(model.mood, null);
  assert.deepEqual(model.cuisineSlices, []);
  assert.equal(model.showEmptyHint, true);
  assert.deepEqual(model.stats, []);
});

test("buildMonthInFoodModel counts multi-item meal as one Meals Logged occasion", () => {
  const model = buildMonthInFoodModel({
    ym: "2026-09",
    month_label: "September 2026",
    diary_visible: true,
    is_self: true,
    meals_count: 1,
    home_meals_count: 1,
    restaurant_dishes_count: 0,
    homemade_dishes_count: 0,
    diary: [
      {
        id: 1,
        meal_id: 42,
        food_name: "Pasta",
        where_type: "home",
        is_home: true,
        meal_period: "dinner",
        eaten_on: "2026-09-10",
      },
      {
        id: 2,
        meal_id: 42,
        food_name: "Salad",
        where_type: "home",
        is_home: true,
        meal_period: "dinner",
        eaten_on: "2026-09-10",
      },
    ],
    meals: [
      {
        id: 42,
        is_home: true,
        meal_period: "dinner",
        eaten_on: "2026-09-10",
        items: [
          { id: 1, food_name: "Pasta", where_type: "home", is_home: true },
          { id: 2, food_name: "Salad", where_type: "home", is_home: true },
        ],
      },
    ],
    wants: [],
    dining_intents: [],
    plans: [],
    events: [],
    profile_media: [],
  });
  assert.equal(model.totalMeals, 1);
  assert.ok(model.stats.some((s) => s.id === "meals" && s.value === 1));
  assert.equal(model.homeMealsCount, 1);
  assert.equal(model.homeMeals.length, 1);
  assert.match(model.homeMeals[0].food_name, /Pasta/);
  assert.match(model.homeMeals[0].food_name, /Salad/);
});

test("buildMonthInFoodModel counts @home meals and Take Me Out status", () => {
  const model = buildMonthInFoodModel({
    ym: "2025-05",
    month_label: "May 2025",
    diary_visible: true,
    is_self: true,
    take_me_out_open: true,
    invite_me_out_audience: "connections",
    diner_social_defaults: {
      plans_join_me: { open: true, audience: "connections", allowed_user_ids: [] },
      crews_join_me: { open: false, audience: "none", allowed_user_ids: [] },
    },
    diary: [
      {
        id: 1,
        food_name: "Pasta",
        where_type: "home",
        homemade_dish_id: 9,
        portion_amount: 1,
        portion_unit: "serving",
        meal_period: "dinner",
        photo_url: "https://example.com/home.jpg",
      },
      {
        id: 2,
        food_name: "Burger",
        restaurant_id: 10,
        restaurant_name: "Fixins",
        restaurant_city: "LA",
        where_type: "restaurant",
        meal_period: "snack",
      },
    ],
    wants: [],
    dining_intents: [],
    plans: [],
    events: [],
    profile_media: [],
    home_meals_count: 1,
    restaurant_dishes_count: 1,
    homemade_dishes_count: 0,
  });
  assert.equal(model.homeMealsCount, 1);
  assert.equal(model.homeMeals.length, 1);
  assert.equal(model.homeMeals[0].food_name, "Pasta");
  assert.equal(model.visited.length, 1);
  assert.ok(model.miniStats.some((s) => s.id === "snack_other" && s.value === 1));
  assert.equal(model.moments[0].url, "https://example.com/home.jpg");
  assert.ok(model.stats.some((s) => s.id === "restaurants" && s.value === 1));
  assert.ok(!model.stats.some((s) => s.id === "spend"));
});

test("Month in Food surfaces @home; old Take Me Out and Join Crew lines are gone", () => {
  const sections = read("src/pages/consumer/monthInFood/MonthInFoodSections.jsx");
  const page = read("src/pages/consumer/monthInFood/MonthInFoodPage.jsx");
  assert.match(sections, /MonthInFoodHomeMeals/);
  assert.match(sections, /Moments to remember/);
  assert.doesNotMatch(page, /MonthInFoodHighlights/);
  assert.doesNotMatch(sections, /Top Highlights/);
  assert.match(page, /MonthInFoodHomeMeals/);
  assert.doesNotMatch(page, /month-in-food-columns/);
  assert.match(sections, /month-in-food-restaurant-spend/);
  assert.match(sections, /Restaurants I visited/);
});

test("Eating compose enforces Where before What for ate", () => {
  const compose = read("src/pages/consumer/myMenuply/EatingCompose.jsx");
  assert.match(compose, /ate-where-step/);
  assert.match(compose, /ate-where-restaurant/);
  assert.match(compose, /ate-where-happy-hour/);
  assert.match(compose, /ate-where-home/);
  assert.match(compose, /whereType/);
  assert.match(compose, /portionAmount/);
  assert.match(compose, /ate-add-item/);
  assert.match(compose, /extraItemNames/);
});

test("buildMonthInFoodModel hides cuisine chart with single cuisine", () => {
  const model = buildMonthInFoodModel({
    ym: "2025-05",
    month_label: "May 2025",
    diary_visible: true,
    is_self: true,
    diary: [
      {
        id: 1,
        food_name: "Ramen",
        restaurant_id: 10,
        restaurant_name: "Daikoku",
        restaurant_city: "LA",
        cuisine: "Japanese",
        photo_url: "https://example.com/a.jpg",
      },
      {
        id: 2,
        food_name: "Udon",
        restaurant_id: 10,
        restaurant_name: "Daikoku",
        cuisine: "Japanese",
      },
      {
        id: 3,
        food_name: "Iced Latte",
        restaurant_id: 11,
        restaurant_name: "Cafe",
        cuisine: "Japanese",
      },
    ],
    wants: [],
    plans: [],
    events: [],
    profile_media: [],
    likes_in_month: 2,
    food_activity_count: 1,
    new_restaurants_count: 1,
  });
  assert.equal(model.totalMeals, 3);
  assert.equal(model.cuisineSlices.length, 0);
  assert.ok(model.mood);
  assert.equal(model.mood.drinkOfChoice, "Iced Latte");
  assert.ok(!model.stats.some((s) => s.id === "favorites"));
  assert.ok(model.moments.length >= 1);
});

test("hidden diary yields no meal stats for peer", () => {
  const model = buildMonthInFoodModel({
    ym: "2025-05",
    month_label: "May 2025",
    diary_visible: false,
    is_self: false,
    diary: [{ id: 1, food_name: "Secret", cuisine: "Mexican" }],
    wants: [{ id: 9, food_name: "Tacos" }],
    plans: [],
    events: [],
    profile_media: [],
    likes_in_month: 5,
    food_activity_count: 5,
  });
  assert.equal(model.diaryVisible, false);
  assert.equal(model.totalMeals, 0);
  assert.deepEqual(model.stats, []);
});

test("Wish List and Social Calendar are gone from the report (Andre 2026-12-31)", () => {
  const sections = read("src/pages/consumer/monthInFood/MonthInFoodSections.jsx");
  assert.doesNotMatch(sections, /Wish List|Social Calendar|Connects can join/);
  assert.match(sections, /People I ate with/);
  assert.match(sections, /Plans we made/);
  assert.match(sections, /Not counted as meals/);
});

test("buildMonthInFoodModel uses the month diary for Moments, not profile pins", () => {
  const model = buildMonthInFoodModel({
    ym: "2025-05",
    month_label: "May 2025",
    diary_visible: true,
    is_self: true,
    diary: [
      {
        id: 1,
        food_name: "Burger",
        restaurant_name: "Fixins",
        restaurant_id: 10,
        restaurant_billboard_image_url: "https://example.com/billboard.jpg",
        restaurant_logo_url: "https://example.com/logo.jpg",
        photo_url: "https://example.com/diary.jpg",
      },
    ],
    wants: [{ id: 2, food_name: "Tacos", restaurant_name: "Place" }],
    dining_intents: [
      {
        id: 7,
        kind: "dining_intent",
        food_name: "In-N-Out",
        restaurant_name: "In-N-Out",
        restaurant_slug: "in-n-out-la",
        city: "Los Angeles",
        state: "CA",
        photo_url: "https://example.com/ino.jpg",
        badge: "Wanna Go!",
      },
    ],
    plans: [{ id: 3, title: "Lunch", plan_date: "2025-05-20", joinable: true }],
    events: [{ id: 4, kind: "diner_social", title: "Brunch", event_date: "2025-05-22", join_me_open: true }],
    profile_media: [
      {
        id: 99,
        media_kind: "photo",
        media_url: "https://example.com/pin.jpg",
        is_highlight: true,
      },
    ],
    restaurant_spend_dollars: 12.5,
  });
  assert.equal(model.moments[0].url, "https://example.com/diary.jpg");
  assert.ok(!model.moments.some((m) => m.url === "https://example.com/pin.jpg"));
  assert.equal(model.visited[0].monogram, "F");
  assert.equal(model.visited[0].image, "https://example.com/billboard.jpg");
  assert.ok(!model.stats.some((s) => s.id === "spend"));
  assert.equal(model.heroCollage.length, 0);
});

test("Month in Food redesign: even stats, spend on mood, no giant hero", () => {
  const sections = read("src/pages/consumer/monthInFood/MonthInFoodSections.jsx");
  const styles = read("src/pages/consumer/monthInFood/monthInFoodStyles.js");
  const page = read("src/pages/consumer/monthInFood/MonthInFoodPage.jsx");
  assert.match(styles, /maxWidth: 600/);
  assert.match(styles, /Fraunces/);
  assert.match(styles, /Public Sans/);
  assert.match(sections, /month-in-food-hero-collage/);
  assert.match(sections, /Restaurant spend/);
  assert.doesNotMatch(sections, /heroImg/);
});

test("Month in Food refreshes when profile mutates (no stale cache)", () => {
  const page = read("src/pages/consumer/monthInFood/MonthInFoodPage.jsx");
  const api = read("src/lib/consumerApi.js");
  const freshness = read("src/lib/monthInFoodFreshness.js");
  const profile = read("src/pages/consumer/MyMenuplyPage.jsx");
  assert.match(freshness, /notifyMonthInFoodStale/);
  assert.match(freshness, /subscribeMonthInFoodStale/);
  assert.match(page, /subscribeMonthInFoodStale/);
  assert.match(page, /visibilitychange/);
  assert.match(page, /pageshow/);
  assert.match(page, /quiet:\s*true|load\(\{\s*quiet:\s*true/);
  assert.match(api, /getMonthInFood[\s\S]*cache:\s*[\"']no-store[\"']/);
  assert.match(profile, /notifyMonthInFoodStale\("plan-delete"\)/);
  assert.match(profile, /notifyMonthInFoodStale\("event-delete"\)/);
  assert.match(profile, /notifyMonthInFoodStale\("diary-delete"\)/);
  assert.match(profile, /notifyMonthInFoodStale\("want-delete"\)/);
});

const socialPayload = {
  ym: "2026-12",
  month_label: "December 2026",
  diary_visible: true,
  is_self: true,
  meals_count: 0,
  total_meals_count: 1,
  social: {
    shared_meals: [
      {
        key: "meal-1",
        date: "2026-12-05",
        restaurant_id: 10,
        restaurant_name: "Fixins",
        companions: [{ id: 2, name: "Sam" }, { id: null, name: "A diner" }],
        dishes: [],
        entry_ids: [],
      },
    ],
    companions: [{ id: 2, name: "Sam", meals: 1, new_connect: true }, { id: null, name: "A diner", meals: 1 }],
    new_connects: [{ id: 2, name: "Sam", connected_on: "2026-12-05" }],
    past_plans: [{ key: "invite:3", date: "2026-12-08", place_name: "Cafe", companions: [{ name: "Lee" }] }],
  },
};

test("people come first, and past plans are not counted as meals", () => {
  const model = buildMonthInFoodModel(socialPayload);
  assert.deepEqual(
    model.stats.map((s) => [s.label, s.value]),
    [["Shared meals", 1], ["Dining companions", 2], ["New Connects", 1], ["Total meals", 1], ["Restaurants visited", 1]]
  );
  assert.equal(model.experiences[0].withLabel, "Sam and A diner");
  assert.equal(model.pastPlans.length, 1);
  assert.equal(model.mood, null);
  assert.equal(model.showEmptyHint, false);
  const page = read("src/pages/consumer/monthInFood/MonthInFoodPage.jsx");
  assert.ok(page.indexOf("<MonthInFoodPeople") < page.indexOf("<MonthInFoodStatsBar"));
});

test("someone else's report never shows companions, plans or new Connects", () => {
  const model = buildMonthInFoodModel({ ...socialPayload, is_self: false });
  assert.deepEqual([model.companions, model.newConnects, model.experiences, model.pastPlans], [[], [], [], []]);
});

test("public page and picture show counts, never companions", () => {
  const publicPage = read("src/pages/consumer/monthInFood/MonthInFoodPublicPage.jsx");
  const picture = read("src/lib/monthInFoodShareImage.js");
  for (const src of [publicPage, picture]) assert.doesNotMatch(src, /companions\b\.|\.social\b|avatar/);
});
