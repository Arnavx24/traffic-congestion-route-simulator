import { describe, it, expect } from "vitest";
import puneGraph from "../data/pune/graph.json";
import { deriveRoutingGraph, toLegacyAdjacency } from "../core/graph/routingGraph.js";
import { makeHaversineHeuristic } from "../core/routing/haversineHeuristic.js";
import { mulberry32 } from "../core/ds/prng.js";
import { dijkstra } from "../algorithms/dijkstra.js";
import { astar } from "../algorithms/astar.js";

describe("Phase 2: Haversine A* heuristic correctness", () => {
  it("Dijkstra = A*(hop) = A*(haversine) cost on 200 seeded random pairs", () => {
    const routing = deriveRoutingGraph(puneGraph);
    const legacy = toLegacyAdjacency(routing);
    const rng = mulberry32(20261208);
    const n = routing.nodeCount;

    let totalDijkstraExpanded = 0;
    let totalHaversineExpanded = 0;

    for (let i = 0; i < 200; i += 1) {
      const src = String(Math.floor(rng() * n));
      const dst = String(Math.floor(rng() * n));

      const d = dijkstra(legacy, src, dst);
      const aHop = astar(legacy, src, dst);
      const h = makeHaversineHeuristic(routing, dst);
      const aHav = astar(legacy, src, dst, { heuristic: h });

      if (!Number.isFinite(d.cost)) {
        expect(aHop.cost).toBe(Infinity);
        expect(aHav.cost).toBe(Infinity);
      } else {
        const tol = Math.max(1e-9, d.cost * 1e-9);
        expect(Math.abs(aHop.cost - d.cost)).toBeLessThanOrEqual(tol);
        expect(Math.abs(aHav.cost - d.cost)).toBeLessThanOrEqual(tol);
      }

      totalDijkstraExpanded += d.expandedNodes;
      totalHaversineExpanded += aHav.expandedNodes;
    }

    expect(totalDijkstraExpanded).toBeGreaterThan(0);
    expect(totalHaversineExpanded).toBeGreaterThan(0);
  });
});
