import { describe, it, expect } from "vitest";
import puneGraph from "../data/pune/graph.json";
import { validateGraph } from "../core/graph/graphModel.js";
import { deriveRoutingGraph, toLegacyAdjacency } from "../core/graph/routingGraph.js";
import { nearestNode } from "../core/graph/spatialIndex.js";
import { dijkstra } from "../algorithms/dijkstra.js";
import { astar } from "../algorithms/astar.js";

describe("Phase 1c: graphModel, routingGraph, spatialIndex", () => {
  it("validates the bundled Pune graph.json", () => {
    const g = validateGraph(puneGraph);
    expect(g.nodes.length).toBeGreaterThan(0);
    expect(g.edges.length).toBeGreaterThan(0);
  });

  it("throws on dangling node IDs", () => {
    const bad = {
      nodes: [{ id: 0, lat: 18.5, lng: 73.8 }],
      edges: [{ id: "e0", u: 0, v: 99, lengthM: 100, speedKph: 30 }]
    };
    expect(() => validateGraph(bad)).toThrow(/dangling node/i);
  });

  it("throws on non-positive edge length", () => {
    const bad = {
      nodes: [
        { id: 0, lat: 18.5, lng: 73.8 },
        { id: 1, lat: 18.51, lng: 73.81 }
      ],
      edges: [{ id: "e0", u: 0, v: 1, lengthM: 0, speedKph: 30 }]
    };
    expect(() => validateGraph(bad)).toThrow(/non-positive lengthM/i);
  });

  it("deriveRoutingGraph does not mutate baseGraph, excludes closed edges, and clamps multipliers >= 1", () => {
    const base = {
      nodes: [
        { id: 0, lat: 18.5, lng: 73.8 },
        { id: 1, lat: 18.51, lng: 73.81 },
        { id: 2, lat: 18.52, lng: 73.82 }
      ],
      edges: [
        { id: "e0", u: 0, v: 1, lengthM: 300, speedKph: 36 },
        { id: "e1", u: 1, v: 2, lengthM: 300, speedKph: 36 }
      ]
    };
    const snapshot = JSON.stringify(base);
    const routing = deriveRoutingGraph(base, {
      multipliers: new Map([["e0", 0.5]]),
      closed: new Set(["e1"])
    });

    expect(JSON.stringify(base)).toBe(snapshot);
    expect(routing.undirectedEdges.length).toBe(1);
    expect(routing.undirectedEdges[0].id).toBe("e0");
    expect(routing.undirectedEdges[0].multiplier).toBe(1.0);
    expect(routing.adj[1].length).toBe(1); // only e0 back to 0
  });

  it("nearestNode finds the closest node", () => {
    const lm = puneGraph.landmarks[0];
    const { node } = nearestNode(puneGraph.nodes, lm.lat, lm.lng);
    expect(node.id).toBe(lm.nodeId);
  });

  it("existing dijkstra and astar run on Pune graph via toLegacyAdjacency", () => {
    const routing = deriveRoutingGraph(puneGraph);
    const legacy = toLegacyAdjacency(routing);
    const src = String(puneGraph.landmarks[0].nodeId);
    const dst = String(puneGraph.landmarks[1].nodeId);
    const d = dijkstra(legacy, src, dst);
    const a = astar(legacy, src, dst);
    expect(d.path.length).toBeGreaterThan(1);
    expect(Math.abs(d.cost - a.cost)).toBeLessThan(1e-9);
  });
});
