import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

test("Dining Crews Phase 3 social entity UI + API client", () => {
  const page = read("src/pages/consumer/DiningCrewsPage.jsx");
  assert.match(page, /CrewSettingsFields/);
  assert.match(page, /membership_approval/);
  assert.match(page, /View all \$\{crew\.member_count\} members/);
  assert.match(page, /Discover public circles/);
  assert.match(page, /Invite to Eat \(circle outing\)|Plan a circle outing/);
  assert.match(page, /data-testid="dining-crew-reader-view"/);
  assert.match(page, /data-testid="dining-crew-member-view"/);
  assert.match(page, /data-testid="dining-crew-request-join"/);
  assert.match(page, /Request to join/);
  assert.match(page, /diningCrewId=\{Number\(crewId\)\}/);
  // Circle chat and its photo upload are removed (Andre 2027-01-02).
  assert.doesNotMatch(page, /dining-crew-food-photo|MenuplyMediaPicker|Share food photo/);
  assert.doesNotMatch(page, /dining-crew-food-photo-input/);
  assert.doesNotMatch(page, /postDiningCrewPhoto/);
  assert.match(page, /ShareModal/);
  assert.match(page, /Share Circle invite/);
  {
    const readerStart = page.indexOf('data-testid="dining-crew-reader-view"');
    const memberStart = page.indexOf('data-testid="dining-crew-member-view"');
    const readerBlock = page.slice(readerStart, memberStart);
    assert.doesNotMatch(readerBlock, /Invite people to join/);
    assert.doesNotMatch(readerBlock, /Invite members/);
  }
  assert.match(page, /dining-crew-organizer/);
  assert.match(page, /Organized by/);
  assert.match(page, /dinerPeerProfilePath/);
  assert.match(page, /data-testid="dining-crew-description"/);
  assert.match(page, /dining-crew-description-input/);
  assert.match(page, /What is this circle about\? \(required\)/);
  assert.match(page, /dining-crew-basics/);
  assert.match(page, /memberAvatar/);
  assert.doesNotMatch(page, /Purpose \(optional\)/);
  assert.doesNotMatch(page, /crew_deal|createCrewDeal|CrewDealModal/);
  assert.doesNotMatch(page, /Share link:\s*<code/);
  assert.doesNotMatch(page, /Member id \(optional\)/);

  const api = read("src/lib/consumerApi.js");
  assert.match(api, /discoverPublicDiningCrews/);
  assert.match(api, /updateDiningCrew/);
  assert.match(api, /requestJoinDiningCrew/);
  assert.match(api, /voteDiningCrewJoinRequest/);
  assert.match(api, /setDiningCrewMemberRole/);
  assert.doesNotMatch(api, /postDiningCrewPhoto/);
  assert.match(api, /method: "PATCH"/);

  const modal = read("src/components/InviteToEatModal.jsx");
  assert.match(modal, /diningCrewId/);
  assert.match(modal, /dining_crew_id/);
});
