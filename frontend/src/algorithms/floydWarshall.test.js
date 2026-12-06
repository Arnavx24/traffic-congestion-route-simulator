import assert from "node:assert/strict";
import test from "node:test";
import { floydWarshall, reconstructFloydWarshallPath } from "./floydWarshall.js";
import { applyTraffic, getRoadId } from "../utils/applyTraffic.js";

test("computes all-pairs costs and reconstructs a minimum-cost path", () => {
  const graph = {
    A: [
      { node: "B", weight: 5 },
      { node: "C", weight: 10 }
    ],
    B: [{ node: "C", weight: 2 }],
    C: [{ node: "D", weight: 1 }],
    D: [],
    X: []
  };
  const originalGraph = structuredClone(graph);

  const result = floydWarshall(graph);

  assert.equal(result.distances.A.D, 8);
  assert.deepEqual(
    reconstructFloydWarshallPath(result, "A", "D"),
    ["A", "B", "C", "D"]
  );
  assert.equal(result.distances.A.X, Infinity);
  assert.deepEqual(reconstructFloydWarshallPath(result, "A", "X"), []);
  assert.deepEqual(reconstructFloydWarshallPath(result, "X", "X"), ["X"]);
  assert.deepEqual(graph, originalGraph);
});

test("uses the supplied traffic-adjusted graph, including closed roads", () => {
  const graph = {
    A: [{ node: "B", weight: 1 }, { node: "C", weight: 10 }],
    B: [{ node: "A", weight: 1 }, { node: "C", weight: 2 }],
    C: [{ node: "A", weight: 10 }, { node: "B", weight: 2 }]
  };
  const routingGraph = applyTraffic(graph, {
    [getRoadId("B", "C")]: {
      availability: "Closed",
      congestion: "Normal",
      reason: ""
    }
  });

  const result = floydWarshall(routingGraph);

  assert.equal(result.distances.A.C, 10);
  assert.deepEqual(
    reconstructFloydWarshallPath(result, "A", "C"),
    ["A", "C"]
  );
});

test("rejects negative edge weights", () => {
  assert.throws(
    () => floydWarshall({ A: [{ node: "B", weight: -1 }], B: [] }),
    /finite and non-negative/
  );
});
