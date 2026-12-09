import { describe, it, expect } from "vitest";
import { graph } from "../graph/graphData.js";
import { applyTraffic, getRoadId } from "../utils/applyTraffic.js";
import { bfs } from "../algorithms/bfs.js";
import { dijkstra } from "../algorithms/dijkstra.js";
import { astar } from "../algorithms/astar.js";
import { MinHeap } from "../core/ds/minHeap.js";
import { mulberry32 } from "../core/ds/prng.js";
import { haversineM } from "../core/geo.js";

describe("Phase 0: existing routing characterization", () => {
  it("BFS finds a minimum-hop path", () => {
    const res = bfs(graph, "A", "H");
    expect(res.path.length - 1).toBe(3); // A -> C -> F -> H or A -> B -> E -> H
    expect(res.path[0]).toBe("A");
    expect(res.path[res.path.length - 1]).toBe("H");
  });

  it("Dijkstra and A* (default hop heuristic) return equal optimal cost", () => {
    const d = dijkstra(graph, "A", "H");
    const a = astar(graph, "A", "H");
    expect(a.cost).toBe(d.cost);
    expect(a.cost).toBe(8); // A(0)->C(2)->D(5)->G(7)->H(8)
  });

  it("astar supports an injected custom heuristic", () => {
    const d = dijkstra(graph, "A", "H");
    const aZero = astar(graph, "A", "H", { heuristic: () => 0 });
    expect(aZero.cost).toBe(d.cost);
    expect(aZero.preprocessingNodes).toBe(0);
    expect(aZero.preprocessingEdges).toBe(0);
  });

  it("closed roads are excluded by applyTraffic", () => {
    const constraints = {
      [getRoadId("G", "H")]: { availability: "Closed", congestion: "Normal", reason: "Test" }
    };
    const routing = applyTraffic(graph, constraints);
    expect(routing.G.some((e) => e.node === "H")).toBe(false);
    expect(routing.H.some((e) => e.node === "G")).toBe(false);
    const d = dijkstra(routing, "A", "H");
    expect(d.cost).toBe(8); // A->C(2)->F(6)->H(8)
  });

  it("unreachable destination returns empty path and infinite cost", () => {
    const constraints = {
      [getRoadId("E", "H")]: { availability: "Closed", congestion: "Normal", reason: "Test" },
      [getRoadId("F", "H")]: { availability: "Closed", congestion: "Normal", reason: "Test" },
      [getRoadId("G", "H")]: { availability: "Closed", congestion: "Normal", reason: "Test" }
    };
    const routing = applyTraffic(graph, constraints);
    const d = dijkstra(routing, "A", "H");
    const a = astar(routing, "A", "H");
    const b = bfs(routing, "A", "H");
    expect(d.path).toEqual([]);
    expect(d.cost).toBe(Infinity);
    expect(a.path).toEqual([]);
    expect(a.cost).toBe(Infinity);
    expect(b.path).toEqual([]);
  });
});

describe("Phase 0: core foundation utilities", () => {
  it("MinHeap pops items in ascending order", () => {
    const heap = new MinHeap((a, b) => a.k - b.k);
    heap.push({ k: 5 });
    heap.push({ k: 1 });
    heap.push({ k: 3 });
    heap.push({ k: 2 });
    expect(heap.size).toBe(4);
    expect([heap.pop().k, heap.pop().k, heap.pop().k, heap.pop().k]).toEqual([1, 2, 3, 5]);
    expect(heap.size).toBe(0);
    expect(heap.pop()).toBeUndefined();
  });

  it("mulberry32 is deterministic for the same seed", () => {
    const r1 = mulberry32(42);
    const r2 = mulberry32(42);
    const seq1 = [r1(), r1(), r1()];
    const seq2 = [r2(), r2(), r2()];
    expect(seq1).toEqual(seq2);
    for (const v of seq1) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it("haversineM computes reasonable distance", () => {
    const a = { lat: 18.5204, lng: 73.8567 };
    expect(haversineM(a, a)).toBe(0);
    const b = { lat: 18.5304, lng: 73.8567 };
    const dist = haversineM(a, b);
    expect(dist).toBeGreaterThan(1000);
    expect(dist).toBeLessThan(1200);
  });
});
