import { describe, it, expect } from "vitest";
import puneGraph from "../data/pune/graph.json";
import { deriveRoutingGraph } from "../core/graph/routingGraph.js";
import { nodesInRadius } from "../core/flow/zones.js";
import { edmondsKarpZoneFlow } from "../core/flow/edmondsKarp.js";

describe("Phase 6: Edmonds-Karp Max-Flow & Min-Cut", () => {
  it("computes exact max-flow = min-cut on a small textbook graph", () => {
    const tiny = {
      nodeCount: 4,
      undirectedEdges: [
        { id: "e0", u: 0, v: 1, capacityVph: 10, multiplier: 1 },
        { id: "e1", u: 0, v: 2, capacityVph: 5, multiplier: 1 },
        { id: "e2", u: 1, v: 2, capacityVph: 15, multiplier: 1 },
        { id: "e3", u: 1, v: 3, capacityVph: 5, multiplier: 1 },
        { id: "e4", u: 2, v: 3, capacityVph: 10, multiplier: 1 }
      ]
    };

    const res = edmondsKarpZoneFlow(tiny, [0], [3]);
    expect(res.maxFlowVph).toBe(15);
    expect(res.minCutCapacityVph).toBe(res.maxFlowVph);
  });

  it("returns zero flow when zones are empty or disconnected", () => {
    const routing = deriveRoutingGraph(puneGraph);
    const emptyRes = edmondsKarpZoneFlow(routing, [], [0]);
    expect(emptyRes.maxFlowVph).toBe(0);
    expect(emptyRes.minCutCapacityVph).toBe(0);
  });

  it("max-flow equals min-cut capacity on Pune landmarks", () => {
    const routing = deriveRoutingGraph(puneGraph);
    const lmA = puneGraph.landmarks[0];
    const lmB = puneGraph.landmarks[2];
    const zoneA = nodesInRadius(puneGraph.nodes, lmA, 300);
    const zoneB = nodesInRadius(puneGraph.nodes, lmB, 300);

    const res = edmondsKarpZoneFlow(routing, zoneA, zoneB);
    expect(res.maxFlowVph).toBeGreaterThan(0);
    expect(res.minCutCapacityVph).toBe(res.maxFlowVph);
  });
});
