import { describe, it, expect } from "vitest";
import puneGraph from "../data/pune/graph.json";
import { deriveRoutingGraph } from "../core/graph/routingGraph.js";
import { primForest } from "../core/planning/prim.js";
import { findBridgesAndArticulation } from "../core/planning/bridges.js";
import { quickSelectTopK } from "../core/ds/quickSelect.js";
import { mulberry32 } from "../core/ds/prng.js";

function kruskalTotal(routingGraph) {
  const parent = Array.from({ length: routingGraph.nodeCount }, (_, i) => i);
  const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  const edges = [...routingGraph.undirectedEdges].sort((a, b) => a.lengthM - b.lengthM);
  let total = 0;
  for (const e of edges) {
    const ru = find(e.u);
    const rv = find(e.v);
    if (ru !== rv) {
      parent[ru] = rv;
      total += e.lengthM;
    }
  }
  return total;
}

describe("Phase 5: City Planner algorithms", () => {
  it("primForest total length equals Kruskal on Pune graph and handles disconnected graphs", () => {
    const routing = deriveRoutingGraph(puneGraph);
    const primRes = primForest(routing);
    const kruskalRes = kruskalTotal(routing);

    expect(primRes.componentCount).toBe(1);
    expect(Math.abs(primRes.totalLengthM - kruskalRes)).toBeLessThan(1e-6);

    // Disconnect node 0 by closing all its incident edges
    const incident = new Set(
      puneGraph.edges.filter((e) => e.u === 0 || e.v === 0).map((e) => e.id)
    );
    const disconnected = deriveRoutingGraph(puneGraph, { closed: incident });
    const forest = primForest(disconnected);
    expect(forest.componentCount).toBeGreaterThan(1);
  });

  it("findBridgesAndArticulation matches brute-force on a small multigraph", () => {
    // 4-node graph: 0-1 (parallel e0, e1), 1-2 (cut-edge e2), 2-3 (cut-edge e3)
    const multigraph = {
      nodeCount: 4,
      adj: [
        [{ to: 1, edgeId: "e0", w: 1 }, { to: 1, edgeId: "e1", w: 2 }],
        [{ to: 0, edgeId: "e0", w: 1 }, { to: 0, edgeId: "e1", w: 2 }, { to: 2, edgeId: "e2", w: 1 }],
        [{ to: 1, edgeId: "e2", w: 1 }, { to: 3, edgeId: "e3", w: 1 }],
        [{ to: 2, edgeId: "e3", w: 1 }]
      ]
    };

    const { cutEdges, articulationPoints } = findBridgesAndArticulation(multigraph);
    const cutIds = cutEdges.map((c) => c.edgeId).sort();
    expect(cutIds).toEqual(["e2", "e3"]);
    expect(articulationPoints.sort()).toEqual([1, 2]);
  });

  it("quickSelectTopK matches full sort and is deterministic with seed", () => {
    const rng = mulberry32(77);
    const items = Array.from({ length: 100 }, (_, i) => ({ id: i, score: rng() * 100 }));
    const cmp = (a, b) => b.score - a.score;

    const top10a = quickSelectTopK(items, 10, cmp, 42);
    const top10b = quickSelectTopK(items, 10, cmp, 42);
    const sorted10 = [...items].sort(cmp).slice(0, 10);

    expect(top10a).toEqual(top10b);
    expect(top10a.map((x) => x.id)).toEqual(sorted10.map((x) => x.id));
  });
});
