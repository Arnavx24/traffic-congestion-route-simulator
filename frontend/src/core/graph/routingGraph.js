/**
 * Derive an immutable routing graph from a base graph and traffic state.
 * Base graph is never mutated.
 *
 * @param {object} baseGraph - Validated Pune-format graph
 * @param {object} trafficState - { multipliers?: Map<edgeId, number>, closed?: Set<edgeId> }
 * @returns {object} RoutingGraph { nodeCount, adj, coords, undirectedEdges }
 */
export function deriveRoutingGraph(baseGraph, trafficState = {}) {
  const multipliers = trafficState.multipliers ?? new Map();
  const closed = trafficState.closed ?? new Set();
  const nodeCount = baseGraph.nodes.length;

  const adj = Array.from({ length: nodeCount }, () => []);
  const coords = baseGraph.nodes.map((n) => ({ lat: n.lat, lng: n.lng }));
  const undirectedEdges = [];

  for (const e of baseGraph.edges) {
    if (closed.has(e.id)) {
      continue;
    }

    const rawMult = multipliers.get(e.id) ?? 1.0;
    const multiplier = Math.max(1.0, rawMult);
    const baseTimeSec = e.lengthM / (e.speedKph / 3.6);
    const w = baseTimeSec * multiplier;

    adj[e.u].push({ to: e.v, edgeId: e.id, w });
    adj[e.v].push({ to: e.u, edgeId: e.id, w });
    undirectedEdges.push({ ...e, multiplier, w });
  }

  return { nodeCount, adj, coords, undirectedEdges };
}

/**
 * Convert a RoutingGraph into the legacy adjacency-list object
 * { [nodeId]: Array<{ node: string, weight: number, edgeId: string }> }
 * so existing algorithms (bfs, dijkstra, astar, floydWarshall, prim) work unchanged.
 */
export function toLegacyAdjacency(routingGraph) {
  const legacy = {};
  for (let i = 0; i < routingGraph.nodeCount; i += 1) {
    const key = String(i);
    legacy[key] = routingGraph.adj[i].map((arc) => ({
      node: String(arc.to),
      weight: arc.w,
      edgeId: arc.edgeId
    }));
  }
  return legacy;
}
