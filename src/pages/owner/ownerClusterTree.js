/** Parents first, each followed by its branch clusters, with a depth for indenting. */
export function orderClusterTree(clusters) {
  const ids = new Set(clusters.map((c) => c.id));
  const children = new Map();
  for (const c of clusters) {
    const parent = ids.has(c.parent_cluster_id) ? c.parent_cluster_id : null;
    if (!children.has(parent)) children.set(parent, []);
    children.get(parent).push(c);
  }
  const out = [];
  const seen = new Set();
  const walk = (parent, depth) => {
    for (const c of children.get(parent) || []) {
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      out.push({ ...c, depth });
      walk(c.id, depth + 1);
    }
  };
  walk(null, 0);
  // A parent loop in the data must not hide clusters.
  for (const c of clusters) if (!seen.has(c.id)) out.push({ ...c, depth: 0 });
  return out;
}
