/**
 * Shape Month in Food API payload into a view model. Never invent stats.
 * People first, then food, then places (Andre 2026-12-31). The server sends companions, shared
 * meals, past plans and new Connects to the diner only.
 */

import { restaurantPathFromRow } from "../../../lib/canonicalUrl.js";

const DEFAULT_MEDIA_BASE = "https://menubloc-backend-production.up.railway.app";

const DRINK_RE =
  /\b(latte|coffee|espresso|cappuccino|matcha|tea|smoothie|juice|cola|soda|beer|wine|cocktail|coolatta|refresher)\b/i;
const COFFEE_RE = /\b(latte|coffee|espresso|cappuccino|americano|mocha)\b/i;

export function mediaUrl(raw) {
  const value = String(raw || "").trim();
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  return `${DEFAULT_MEDIA_BASE}${value.startsWith("/") ? value : `/${value}`}`;
}

function modeCount(values) {
  const map = new Map();
  for (const v of values) {
    const key = String(v || "").trim();
    if (!key) continue;
    map.set(key, (map.get(key) || 0) + 1);
  }
  let best = null;
  let bestN = 0;
  for (const [k, n] of map) {
    if (n > bestN) {
      best = k;
      bestN = n;
    }
  }
  return best;
}

function shiftYm(ym, delta) {
  const m = String(ym || "").match(/^(\d{4})-(\d{2})$/);
  if (!m) return ym;
  let year = Number(m[1]);
  let month = Number(m[2]) + delta;
  while (month < 1) {
    month += 12;
    year -= 1;
  }
  while (month > 12) {
    month -= 12;
    year += 1;
  }
  return `${year}-${String(month).padStart(2, "0")}`;
}

function restaurantHref(row) {
  return restaurantPathFromRow(row) || (row?.restaurant_id ? `/restaurants/${row.restaurant_id}` : null);
}

export function isHomeMeal(row = {}) {
  if (row.is_home === true) return true;
  if (String(row.where_type || "").toLowerCase() === "home") return true;
  if (row.homemade_dish_id != null) return true;
  if (row.restaurant_id != null) return false;
  const blob = `${row.food_name || ""} ${row.comment || ""} ${row.homemade_dish_name || ""}`;
  return /\bhomemade\b|\b@home\b|\bat home\b/i.test(blob);
}

/** Group flat diary items into meal occasions (legacy null meal_id = singleton). */
export function groupDiaryMealsForModel(diary = []) {
  const list = Array.isArray(diary) ? diary : [];
  const byMeal = new Map();
  const meals = [];
  for (const entry of list) {
    const mid = entry?.meal_id != null ? Number(entry.meal_id) : null;
    if (mid && Number.isFinite(mid)) {
      if (!byMeal.has(mid)) {
        const meal = {
          id: mid,
          eaten_on: entry.eaten_on,
          meal_period: entry.meal_period || null,
          where_type: entry.where_type || null,
          is_home: isHomeMeal(entry),
          restaurant_id: entry.restaurant_id || null,
          items: [],
        };
        byMeal.set(mid, meal);
        meals.push(meal);
      }
      const meal = byMeal.get(mid);
      meal.items.push(entry);
      if (isHomeMeal(entry)) meal.is_home = true;
      continue;
    }
    meals.push({
      id: null,
      singleton_entry_id: entry.id,
      eaten_on: entry.eaten_on,
      meal_period: entry.meal_period || null,
      where_type: entry.where_type || null,
      is_home: isHomeMeal(entry),
      restaurant_id: entry.restaurant_id || null,
      items: [entry],
    });
  }
  return meals;
}

/** Prefer existing restaurant visuals — billboard, then logo, then menu-item / meal photo. */
function visitedRestaurantImage(row) {
  return mediaUrl(
    row.restaurant_billboard_image_url ||
      row.restaurant_logo_url ||
      row.item_photo_url ||
      row.photo_url
  );
}

function formatRestaurantSpend(dollars) {
  const n = Number(dollars);
  if (!Number.isFinite(n) || n <= 0) return null;
  if (n >= 100) return `$${Math.round(n)}`;
  return `$${n.toFixed(n % 1 === 0 ? 0 : 2)}`;
}

/** "Sept 16" short date for @home / Moments captions. */
export function formatShortMonthDay(raw) {
  const value = String(raw || "").trim();
  if (!value) return null;
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return value;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sept", "Oct", "Nov", "Dec"];
  const monthIdx = Number(m[2]) - 1;
  const day = Number(m[3]);
  if (monthIdx < 0 || monthIdx > 11 || !Number.isFinite(day)) return value;
  return `${months[monthIdx]} ${day}`;
}

const PERSON_COLORS = ["#16302A", "#4B6F55", "#DE9E33", "#B6472F", "#5B5548", "#2F4A3E"];

function shapePerson(p, idx) {
  const name = p.name || "A diner";
  return {
    key: p.id != null ? `u-${p.id}` : `a-${idx}`,
    name,
    avatar: mediaUrl(p.avatar_url),
    initial: name.trim().charAt(0).toUpperCase() || "?",
    color: PERSON_COLORS[idx % PERSON_COLORS.length],
    meals: Number(p.meals) || 0,
    newConnect: p.new_connect === true,
  };
}

/** "Sam", "Sam and Lee", "Sam, Lee and 2 others". */
export function namesLabel(people = []) {
  const names = people.map((p) => p.name || "A diner");
  if (names.length <= 1) return names[0] || "";
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  if (names.length === 3) return `${names[0]}, ${names[1]} and ${names[2]}`;
  return `${names[0]}, ${names[1]} and ${names.length - 2} others`;
}

/**
 * @param {object} payload - API response from getMonthInFood
 */
export function buildMonthInFoodModel(payload = {}) {
  const diaryVisible = payload.diary_visible !== false;
  const diary = diaryVisible ? payload.diary || [] : [];
  const mealsFromApi = diaryVisible && Array.isArray(payload.meals) ? payload.meals : null;
  const mealOccasions = mealsFromApi || groupDiaryMealsForModel(diary);
  const profileMedia = payload.profile_media || [];
  const isSelf = payload.is_self === true;
  const ym = payload.ym || "";
  const monthLabel = payload.month_label || ym;
  const social = isSelf ? payload.social || {} : {};
  const sharedMeals = social.shared_meals || [];
  // Entries already shown with a shared meal aren't repeated in the photo grid.
  const sharedEntryIds = new Set(sharedMeals.flatMap((m) => m.entry_ids || []));

  const mealsLogged = Number.isFinite(Number(payload.meals_count))
    ? Number(payload.meals_count)
    : mealOccasions.length;
  const restaurantIds = new Set();
  const restaurantMap = new Map();
  const homeMeals = [];
  let mediaMealCount = 0;
  const momentUrls = [];
  const foodNames = [];
  const drinkNames = [];
  const cuisineCounts = new Map();
  let mealsWithCuisine = 0;
  let coffeeCups = 0;
  let snackOtherCount = 0;

  for (const meal of mealOccasions) {
    const items = Array.isArray(meal.items) && meal.items.length ? meal.items : [meal];
    const home = meal.is_home === true || items.some((row) => isHomeMeal(row));
    const period = String(meal.meal_period || items[0]?.meal_period || "").toLowerCase();
    if (period === "snack" || period === "other") snackOtherCount += 1;
    if (items.some((row) => String(row.cuisine || "").trim())) mealsWithCuisine += 1;

    if (home) {
      const names = items
        .map((row) => row.food_name || row.item_name || row.homemade_dish_name || "")
        .filter(Boolean);
      const first = items[0] || {};
      const eatenOn = meal.eaten_on || first.eaten_on || null;
      const periodRaw = String(meal.meal_period || first.meal_period || "").trim();
      homeMeals.push({
        key: `home-${meal.id || first.id || names.join("-")}`,
        food_name: names.join(" · ") || "Home meal",
        portion_amount: first.portion_amount ?? null,
        portion_unit: first.portion_unit || null,
        meal_period: periodRaw ? periodRaw.toLowerCase() : null,
        photo_url: mediaUrl(
          items.find((r) => r.photo_url || r.item_photo_url)?.photo_url ||
            items.find((r) => r.item_photo_url)?.item_photo_url
        ),
        href: first.href || null,
        eaten_on: eatenOn,
        eaten_on_label: formatShortMonthDay(eatenOn),
      });
    } else if (meal.restaurant_id || items.some((r) => r.restaurant_id)) {
      const restRow = items.find((r) => r.restaurant_id) || meal;
      restaurantIds.add(Number(restRow.restaurant_id));
      if (!restaurantMap.has(Number(restRow.restaurant_id))) {
        restaurantMap.set(Number(restRow.restaurant_id), {
          restaurant_id: Number(restRow.restaurant_id),
          name: restRow.restaurant_name || "Restaurant",
          place: [restRow.restaurant_city, restRow.restaurant_state].filter(Boolean).join(", "),
          image: visitedRestaurantImage(restRow),
          slug: restRow.restaurant_slug || null,
        });
      } else {
        const existing = restaurantMap.get(Number(restRow.restaurant_id));
        const nextImage = visitedRestaurantImage(restRow);
        if (existing && nextImage && !existing.image) {
          existing.image = nextImage;
        } else if (existing && nextImage && existing.image) {
          // Prefer billboard when a later meal row carries one
          const billboard = mediaUrl(restRow.restaurant_billboard_image_url);
          if (billboard) existing.image = billboard;
        }
      }
    }

    for (const row of items) {
      const name = row.food_name || row.item_name || row.homemade_dish_name || "";
      if (name) foodNames.push(name);
      if (DRINK_RE.test(name)) drinkNames.push(name);
      if (COFFEE_RE.test(name)) coffeeCups += 1;
      const cuisine = String(row.cuisine || "").trim();
      if (cuisine) {
        cuisineCounts.set(cuisine, (cuisineCounts.get(cuisine) || 0) + 1);
      }
      const img = mediaUrl(row.photo_url || row.item_photo_url);
      const clip = row.video_url ? mediaUrl(row.video_url) : null;
      if (img || clip) {
        mediaMealCount += 1;
        if (!sharedEntryIds.has(row.id)) {
          const place =
            row.restaurant_name ||
            (isHomeMeal(row) ? "@home" : null) ||
            name ||
            null;
          momentUrls.push({
            key: `d-${row.id}`,
            url: img,
            video: img ? null : clip,
            label: name,
            place,
            date: formatShortMonthDay(row.eaten_on || meal.eaten_on),
            caption: [place, formatShortMonthDay(row.eaten_on || meal.eaten_on)]
              .filter(Boolean)
              .join(" · "),
          });
        }
      }
    }
  }

  // A shared meal nobody logged is still a restaurant visited.
  for (const meal of sharedMeals) {
    const id = Number(meal.restaurant_id);
    if (!id) continue;
    restaurantIds.add(id);
    if (!restaurantMap.has(id)) {
      restaurantMap.set(id, {
        restaurant_id: id,
        name: meal.restaurant_name || "Restaurant",
        place: [meal.restaurant_city, meal.restaurant_state].filter(Boolean).join(", "),
        image: mediaUrl(meal.restaurant_logo_url),
        slug: meal.restaurant_slug || null,
      });
    }
  }

  // Moments To Remember = this month's diary photos only (profile My Highlights stays on profile).
  // Do not mix in profile gallery pins — that duplicated Top Highlights / My Highlights.

  const momentsShared = Number(payload.food_activity_count) || 0;
  const likesInMonth = Number(payload.likes_in_month) || 0;
  const newRestaurants = Number(payload.new_restaurants_count) || 0;
  const homemadeDishesCount = Number(payload.homemade_dishes_count) || 0;
  const homeMealsCount = Number.isFinite(Number(payload.home_meals_count))
    ? Number(payload.home_meals_count)
    : mealOccasions.filter((m) => m.is_home === true || (m.items || []).some((r) => isHomeMeal(r)))
        .length;
  const restaurantDishesCount = Number.isFinite(Number(payload.restaurant_dishes_count))
    ? Number(payload.restaurant_dishes_count)
    : mealOccasions.filter(
        (m) =>
          !(m.is_home === true || (m.items || []).some((r) => isHomeMeal(r))) &&
          (m.restaurant_id != null || (m.items || []).some((r) => r.restaurant_id != null))
      ).length;

  const restaurantSpendLabel = formatRestaurantSpend(payload.restaurant_spend_dollars);

  const totalMeals =
    payload.total_meals_count != null ? Number(payload.total_meals_count) : mealsLogged;
  const companions = (social.companions || []).map((p, idx) => shapePerson(p, idx));
  const newConnects = (social.new_connects || []).map((p, idx) => ({
    ...shapePerson(p, idx),
    date: formatShortMonthDay(p.connected_on),
  }));
  const experiences = sharedMeals.map((m) => ({
    key: m.key,
    restaurant: m.restaurant_name || "A shared meal",
    href: m.restaurant_id ? restaurantHref(m) : null,
    date: formatShortMonthDay(m.date),
    people: (m.companions || []).map((p, idx) => shapePerson(p, idx)),
    withLabel: namesLabel(m.companions),
    dishes: m.dishes || [],
    photo: mediaUrl(m.photo_url),
    video: m.photo_url ? null : mediaUrl(m.video_url),
  }));
  const pastPlans = (social.past_plans || []).map((p) => ({
    key: p.key,
    place: p.place_name || "Plans together",
    date: formatShortMonthDay(p.date),
    withLabel: namesLabel(p.companions),
  }));

  // A number the month has nothing for is left out rather than shown as zero.
  const stats = [
    ["shared", "Shared meals", sharedMeals.length],
    ["companions", "Dining companions", companions.length],
    ["connects", "New Connects", newConnects.length],
    ["meals", "Total meals", diaryVisible ? totalMeals : 0],
    ["restaurants", "Restaurants visited", diaryVisible ? restaurantIds.size : 0],
    ["new_restaurants", "New restaurants", diaryVisible ? newRestaurants : 0],
  ]
    .filter(([, , value]) => value > 0)
    .map(([id, label, value]) => ({ id, label, value }));

  const visited = [...restaurantMap.values()].slice(0, 12).map((r, idx) => ({
    ...r,
    monogram: String(r.name || "?").trim().charAt(0).toUpperCase() || "?",
    monogramColor: ["#16302A", "#4B6F55", "#DE9E33", "#B6472F", "#5B5548", "#2F4A3E"][idx % 6],
  }));
  const momentsVisible = momentUrls.slice(0, 8);
  const momentsOverflow = Math.max(0, momentUrls.length - momentsVisible.length);
  const photos = [...experiences.map((e) => ({ url: e.photo })), ...momentUrls].filter((m) => m.url);
  const heroCollage = photos.length >= 2 ? photos.slice(0, 2) : [];

  // A mood needs enough meals with a known cuisine to mean something.
  let mood = null;
  if (mealsWithCuisine >= 3) {
    const distinctCuisines = cuisineCounts.size;
    mood = {
      label: distinctCuisines >= 3 ? "Adventurous" : distinctCuisines >= 2 ? "Curious" : "Comfort",
      mostLogged: modeCount(foodNames.filter((n) => !DRINK_RE.test(n))) || modeCount(foodNames),
      drinkOfChoice: modeCount(drinkNames),
      goToSpot: modeCount([...restaurantMap.values()].map((r) => r.place || r.name)),
      restaurantSpend: restaurantSpendLabel,
    };
  }

  const cuisineTotal = [...cuisineCounts.values()].reduce((a, b) => a + b, 0);
  let cuisineSlices = [];
  if (cuisineTotal > 0 && cuisineCounts.size >= 2) {
    cuisineSlices = [...cuisineCounts.entries()]
      .map(([name, count]) => ({
        name,
        count,
        pct: Math.round((count / cuisineTotal) * 100),
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }

  const miniStats = [];
  if (coffeeCups > 0) miniStats.push({ id: "coffee", label: "Cups", value: coffeeCups, hint: "coffee" });
  if (newRestaurants > 0) miniStats.push({ id: "new_r", label: "New Restaurants", value: newRestaurants });
  if (homeMealsCount > 0) miniStats.push({ id: "home_m", label: "@home", value: homeMealsCount });
  if (snackOtherCount > 0) {
    miniStats.push({ id: "snack_other", label: "Snacks & Other", value: snackOtherCount });
  }

  return {
    ym,
    monthLabel,
    prevYm: shiftYm(ym, -1),
    nextYm: shiftYm(ym, 1),
    isSelf,
    diaryVisible,
    subject: payload.subject || null,
    tagline: "Great food. Good people. Better together.",
    heroCollage,
    mealsLogged,
    companions,
    newConnects,
    experiences,
    pastPlans,
    stats,
    visited,
    homeMeals: homeMeals.slice(0, 8),
    moments: momentsVisible,
    momentsOverflow,
    mood,
    cuisineSlices,
    totalMeals,
    homemadeDishesCount,
    homeMealsCount,
    restaurantDishesCount: Number.isFinite(restaurantDishesCount) ? restaurantDishesCount : null,
    restaurantSpendLabel,
    likesInMonth,
    miniStats,
    showEmptyHint:
      diaryVisible && totalMeals === 0 && newConnects.length === 0 && pastPlans.length === 0,
  };
}

export { shiftYm };
