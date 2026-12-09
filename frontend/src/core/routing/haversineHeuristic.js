import { haversineM } from "../geo.js";

/**
 * Create an admissible haversine heuristic for A* on a RoutingGraph.
 *
 * Admissibility proof:
 * (a) Any road path length between node n and dst is at least the straight-line
 *     great-circle distance haversineM(coords[n], coords[dst]).
 * (b) Traffic multipliers are clamped to >= 1.0, so no edge can be traversed
 *     faster than its free-flow speed, and vMaxMps is the maximum free-flow
 *     speed across all edges in the graph.
 * Therefore h(n) = haversineM(n, dst) / vMaxMps <= true shortest travel time.
 */
export function makeHaversineHeuristic(routingGraph, dst) {
  const dstIdx = Number(dst);
  const dstCoord = routingGraph.coords?.[dstIdx];
  if (!dstCoord) {
    return () => 0;
  }

  let vMaxMps = 0;
  for (const e of routingGraph.undirectedEdges) {
    const mps = e.speedKph / 3.6;
    if (mps > vMaxMps) {
      vMaxMps = mps;
    }
  }

  if (vMaxMps <= 0) {
    return () => 0;
  }

  return (node) => {
    const coord = routingGraph.coords[Number(node)];
    if (!coord) return 0;
    return haversineM(coord, dstCoord) / vMaxMps;
  };
}
