import { describe, expect, it } from "vitest";
import { groupClustersByArea } from "../../../lib/clusterNavigation.js";

describe("groupClustersByArea", () => {
  const usc = { id: 2, slug: "usc", parent_cluster_id: null };
  const laLive = { id: 1, slug: "la-live", parent_cluster_id: 40 };
  const tokyo = { id: 37, slug: "little-tokyo", parent_cluster_id: null };
  const southPark = { id: 40, slug: "south-park", parent_cluster_id: null };

  it("nests a branch under its area, at the branch's place in the order", () => {
    const groups = groupClustersByArea([usc, laLive, tokyo, southPark]);
    expect(groups.map((g) => g.cluster.slug)).toEqual(["usc", "south-park", "little-tokyo"]);
    expect(groups[1].branches.map((c) => c.slug)).toEqual(["la-live"]);
  });

  it("lists a branch on its own when its area is not published", () => {
    expect(groupClustersByArea([laLive]).map((g) => g.cluster.slug)).toEqual(["la-live"]);
  });
});
