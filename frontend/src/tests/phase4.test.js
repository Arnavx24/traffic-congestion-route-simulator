import { describe, it, expect } from "vitest";
import puneGraph from "../data/pune/graph.json";
import { deriveRoutingGraph, toLegacyAdjacency } from "../core/graph/routingGraph.js";
import { multiSourceDijkstra, reconstructMultiSourcePath } from "../core/routing/multiSourceDijkstra.js";
import { mulberry32 } from "../core/ds/prng.js";
import { dijkstra } from "../algorithms/dijkstra.js";
import { initTrip, stepTrip, applyTripEvent } from "../core/traffic/tripSim.js";

describe("Phase 4 Stage 1: Multi-source Dijkstra", () => {
  it("matches min over single-source Dijkstra for every facility on seeded nodes", () => {
    const routing = deriveRoutingGraph(puneGraph);
    const legacy = toLegacyAdjacency(routing);
    const fireStations = puneGraph.facilities.filter((f) => f.type === "fire_station");

    const ms = multiSourceDijkstra(routing, fireStations);
    const rng = mulberry32(99);

    for (let i = 0; i < 20; i += 1) {
      const target = Math.floor(rng() * routing.nodeCount);
      let bestCost = Infinity;
      for (const f of fireStations) {
        const res = dijkstra(legacy, String(f.nodeId), String(target));
        if (res.cost < bestCost) bestCost = res.cost;
      }
      const tol = Math.max(1e-9, bestCost * 1e-9);
      expect(Math.abs(ms.dist[target] - bestCost)).toBeLessThanOrEqual(tol);

      if (Number.isFinite(bestCost)) {
        const path = reconstructMultiSourcePath(ms.parent, target);
        expect(path[path.length - 1]).toBe(target);
        expect(fireStations.some((f) => f.nodeId === path[0])).toBe(true);
      }
    }
  });

  it("handles empty facility list and duplicate facilities on one node", () => {
    const routing = deriveRoutingGraph(puneGraph);
    const empty = multiSourceDijkstra(routing, []);
    expect(empty.dist[0]).toBe(Infinity);
    expect(empty.nearestFacilityIdx[0]).toBe(-1);

    const dup = multiSourceDijkstra(routing, [
      { nodeId: 5, name: "First" },
      { nodeId: 5, name: "Second" }
    ]);
    expect(dup.dist[5]).toBe(0);
    expect(dup.nearestFacilityIdx[5]).toBe(0);
  });

  it("keeps distinct hospitals that snap to the same road node", () => {
    const hospitals = puneGraph.facilities.filter((facility) => facility.type === "hospital");
    const gupte = hospitals.find((facility) => facility.name === "Gupte Hospital Of Accurate Diagnostics Pvt Ltd");
    const paranjpe = hospitals.find((facility) => facility.name === "Paranjpe Eye Clinic and Eye Surgery Centre");

    expect(gupte).toBeDefined();
    expect(paranjpe).toBeDefined();
    expect(gupte.nodeId).toBe(paranjpe.nodeId);
    expect(hospitals.filter((facility) => facility.name === "Umarji Hospital")).toHaveLength(1);
  });

  it("finds the minimum road time across all hospitals", () => {
    const routing = deriveRoutingGraph(puneGraph);
    const legacy = toLegacyAdjacency(routing);
    const hospitals = puneGraph.facilities.filter((facility) => facility.type === "hospital");
    const result = multiSourceDijkstra(routing, hospitals);

    for (const target of [0, 459, 951]) {
      const bestCost = Math.min(
        ...hospitals.map((facility) => dijkstra(legacy, String(facility.nodeId), String(target)).cost)
      );
      const tolerance = Math.max(1e-9, bestCost * 1e-9);
      expect(Math.abs(result.dist[target] - bestCost)).toBeLessThanOrEqual(tolerance);
    }
  });
});

describe("Phase 4 Stage 4: Deterministic trip simulation", () => {
  it("reroutes when current edge is closed and marks blocked when no route remains", () => {
    const routing = deriveRoutingGraph(puneGraph);
    const legacy = toLegacyAdjacency(routing);
    const src = String(puneGraph.landmarks[0].nodeId);
    const dst = String(puneGraph.landmarks[1].nodeId);
    const res = dijkstra(legacy, src, dst);

    const trip0 = initTrip({ path: res.path, routingGraph: routing, dstNode: dst });
    expect(trip0.status).toBe("running");

    // Advance 5 seconds
    const trip1 = stepTrip(trip0, 5, routing);
    expect(trip1.totalElapsed).toBe(5);

    // Close the current edge
    const u = trip1.path[trip1.edgeIndex];
    const v = trip1.path[trip1.edgeIndex + 1];
    const edgeToClose = puneGraph.edges.find(
      (e) => (e.u === u && e.v === v) || (e.u === v && e.v === u)
    );
    const closedRouting = deriveRoutingGraph(puneGraph, { closed: new Set([edgeToClose.id]) });
    const trip2 = applyTripEvent(trip1, closedRouting, { hysteresisPct: 10 });
    expect(trip2.rerouted).toBe(true);
    expect(trip2.status).toBe("running");

    // Close all edges incident to dst -> no route remains
    const dstNum = Number(dst);
    const incidentIds = new Set(
      puneGraph.edges.filter((e) => e.u === dstNum || e.v === dstNum).map((e) => e.id)
    );
    const isolatedRouting = deriveRoutingGraph(puneGraph, { closed: incidentIds });
    const trip3 = applyTripEvent(trip2, isolatedRouting);
    expect(trip3.status).toBe("blocked");
    expect(trip3.currentEta).toBe(Infinity);
  });
});
