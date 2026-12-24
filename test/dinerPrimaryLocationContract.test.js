/**
 * Diner primary location + Find Diners contract tests (no network).
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

test("PrimaryLocationPicker uses canonical location reference API", () => {
  const picker = read("src/components/consumer/PrimaryLocationPicker.jsx");
  assert.match(picker, /searchUsCities/);
  assert.match(picker, /fetchUsStates/);
});

test("Find Connects page integrates search + connections", () => {
  const findPage = read("src/pages/consumer/FindDinersPage.jsx");
  assert.match(findPage, /Find Connects/);
  assert.match(findPage, /searchDiners/);
  assert.match(findPage, /requestConnection/);
  assert.match(findPage, /mutual/);
  assert.match(findPage, /location_label/);
  assert.match(findPage, /phone/i);
  assert.match(findPage, /email/i);
  assert.match(findPage, /hometown/i);
  assert.match(findPage, /Connect/);
  assert.match(findPage, /\/account\/diners\//);
  assert.match(findPage, /Review profile/);
  assert.doesNotMatch(findPage, /member ID|#member/i);
  assert.doesNotMatch(findPage, /Who can find me/);
  assert.doesNotMatch(findPage, /navigator\.share/);
});

test("Discoverable diner profile wires Connect End Block Report", () => {
  const page = read("src/pages/consumer/DiscoverableDinerProfilePage.jsx");
  assert.match(page, /getDiscoverableDiner/);
  assert.match(page, /blockDiner/);
  assert.match(page, /reportDinerAbuse/);
  assert.match(page, /End connection|end_connection/);
  assert.match(page, /Block/);
  assert.match(page, /Report abuse/);
  // Anyone can open it, signed in or not (Andre 2026-11-05): guests load the public profile.
  assert.match(page, /getPublicDiner/);
  assert.match(page, /Sign in to Connect/);
  // TikTok-style profile (Andre 2026-11-05): Connects count/list, Invite to Eat, public clips grid.
  assert.match(page, /getPublicDinerClips/);
  assert.match(page, /getPublicDinerConnects/);
  assert.match(page, /can_view_list/);
  // The button is an icon with the word "Invite" (web follows app, Andre 2026-11-06, 77c8e91a).
  assert.match(page, /Invite/);
  assert.match(page, /onInvite/);
  assert.match(page, /viewer_may_invite/);
  assert.doesNotMatch(page, /navigate\(\s*`\/account\/login\?next=\$\{encodeURIComponent\(`\/account\/diners/);
  const app = read("src/App.jsx");
  assert.match(app, /DiscoverableDinerProfilePage/);
  assert.match(app, /\/account\/diners\/:userId/);
});

test("Social & Crew pending incoming can review profile", () => {
  const social = read("src/pages/consumer/accountDashboard/SocialCrewTab.jsx");
  assert.match(social, /\/account\/diners\//);
  assert.match(social, /from=incoming/);
  assert.match(social, /review their profile/i);
});

test("Profile tab exposes location + discoverability", () => {
  const profileTab = read("src/pages/consumer/accountDashboard/ProfileTab.jsx");
  const styles = read("src/pages/consumer/accountDashboard/accountDashboardStyles.js");
  assert.match(profileTab, /Make my profile discoverable by/);
  assert.match(profileTab, /name, phone, email, hometown, or city/);
  assert.match(profileTab, /PrimaryLocationPicker/);
  assert.match(profileTab, /styles\.choiceRow/);
  assert.match(styles, /choiceRow:[\s\S]*color: "#0f172a"/);
  assert.match(styles, /pageInner:[\s\S]*color: "#0f172a"/);
});

test("Social & Crew Find Diners entry mentions contact search + Connect", () => {
  const social = read("src/pages/consumer/accountDashboard/SocialCrewTab.jsx");
  assert.match(social, /find-diners/);
  assert.match(social, /phone/);
  assert.match(social, /email/);
  assert.match(social, /hometown/);
  assert.match(social, /Connect/);
  assert.doesNotMatch(social, /member ID/i);
});

test("Routes and API client wired", () => {
  const api = read("src/lib/consumerApi.js");
  assert.match(api, /updatePrimaryLocation/);
  assert.match(api, /searchDiners/);
  assert.match(api, /getDiscoverableDiner/);
  assert.match(api, /blockDiner/);
  assert.match(api, /reportDinerAbuse/);
  const app = read("src/App.jsx");
  assert.match(app, /FindDinersPage/);
  assert.match(app, /\/account\/find-diners/);
});

test("Onboarding and identity surfaces include primary location", () => {
  const welcome = read("src/pages/consumer/AccountWelcome.jsx");
  assert.match(welcome, /PrimaryLocationPicker/);
  assert.match(welcome, /updatePrimaryLocation/);
  const hero = read("src/pages/consumer/myMenuply/DinerIdentityHero.jsx");
  assert.match(hero, /locationLabel/);
  assert.match(hero, /CatchMePanel/);
  const api = read("src/lib/consumerApi.js");
  assert.match(api, /updateCatchMe/);
});
