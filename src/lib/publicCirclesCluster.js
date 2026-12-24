/**
 * Which cluster Public Circle discovery and creation use (Andre 2026-12-20).
 * There is no saved "active cluster" on the website or the app, and none is added here. The existing rule for
 * "the diner's cluster" is the Clusters-tab rule: the diner's market (stored discovery location, else detected
 * location) and `pickPrimaryClusterForMarket` over the public cluster directory. An explicit ?cluster_id= (for
 * example from a cluster page) wins. With neither, nothing is sent and the server's launch default (USC) applies.
 */
import { fetchClustersDirectory } from "./clusterApi.js";
import { pickPrimaryClusterForMarket, resolveClusterMarketFromStoredLocation } from "./clusterLocation.js";

export async function resolveCircleClusterId(explicit = null) {
  if (explicit != null && /^\d+$/.test(String(explicit))) return Number(explicit);
  try {
    const market = resolveClusterMarketFromStoredLocation();
    if (!market) return null;
    const json = await fetchClustersDirectory({ limit: 200 });
    const primary = pickPrimaryClusterForMarket(json?.clusters || [], market);
    return primary?.id != null ? Number(primary.id) : null;
  } catch {
    return null;
  }
}
