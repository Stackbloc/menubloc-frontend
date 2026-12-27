import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { orderClusterTree } from "../src/pages/owner/ownerClusterTree.js";

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("Clusters is routed for the owner and listed under Restaurant Manager", () => {
  const app = read("src/App.jsx");
  assert.match(app, /path="\/owner\/clusters" element=\{.*<OwnerRoute><OwnerClusters \/>/);
  assert.match(app, /path="\/owner\/clusters\/:clusterId" element=\{.*<OwnerRoute><OwnerClusters \/>/);
  assert.match(read("src/pages/owner/OwnerLayout.jsx"), /\{ to: "\/owner\/clusters", label: "Clusters" \}/);
});

test("restaurant rows open the existing manager; removal asks first", () => {
  const page = read("src/pages/owner/OwnerClusters.jsx");
  assert.match(page, /\/owner\/restaurant-manager\?restaurant=/);
  assert.match(page, /window\.confirm\(`Remove /);
  for (const label of ["Restaurant", "Menu", "Hours", "Prices", "Address", "Consumer visibility", "Actions"]) {
    assert.ok(page.includes(`"${label}"`), label);
  }
});

test("branch clusters follow their parent and none are lost", () => {
  const out = orderClusterTree([
    { id: 2, parent_cluster_id: 1 },
    { id: 1, parent_cluster_id: null },
    { id: 3, parent_cluster_id: 99 },
    { id: 4, parent_cluster_id: 5 },
    { id: 5, parent_cluster_id: 4 },
  ]);
  assert.deepEqual(out.map((c) => [c.id, c.depth]), [[1, 0], [2, 1], [3, 0], [4, 0], [5, 0]]);
});
