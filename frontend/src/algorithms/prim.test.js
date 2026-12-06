import assert from "node:assert/strict";
import test from "node:test";
import { prim } from "./prim.js";
import { applyTraffic, getRoadId } from "../utils/applyTraffic.js";

test("returns a minimum spanning tree without mutating the graph", () => {
  const graph = {
    A: [
      { node: "B", weight: 1 },
      { node: "C", weight: 4 }
    ],
    B: [
      { node: "A", weight: 1 },
      { node: "C", weight: 2 },
      { node: "D", weight: 5 }
    ],
    C: [
      { node: "A", weight: 4 },
      { node: "B", weight: 2 },
      { node: "D", weight: 3 }
    ],
    D: [
      { node: "B", weight: 5 },
      { node: "C", weight: 3 }
    ]
  };
  const originalGraph = structuredClone(graph);

  const result = prim(graph);

  assert.equal(result.connected, true);
  assert.equal(result.totalCost, 6);
  assert.deepEqual(result.edges, [
    { start: "A", end: "B", weight: 1 },
    { start: "B", end: "C", weight: 2 },
    { start: "C", end: "D", weight: 3 }
  ]);
  assert.deepEqual(graph, originalGraph);
});

test("returns no partial tree when closed roads disconnect the graph", () => {
  const graph = {
    A: [{ node: "B", weight: 1 }],
    B: [{ node: "A", weight: 1 }, { node: "C", weight: 2 }],
    C: [{ node: "B", weight: 2 }]
  };
  const routingGraph = applyTraffic(graph, {
    [getRoadId("B", "C")]: {
      availability: "Closed",
      congestion: "Normal",
      reason: ""
    }
  });

  assert.deepEqual(prim(routingGraph), {
    edges: [],
    totalCost: null,
    connected: false
  });
});

test("returns a zero-cost tree for a single-node graph", () => {
  assert.deepEqual(prim({ A: [] }), {
    edges: [],
    totalCost: 0,
    connected: true
  });
});
