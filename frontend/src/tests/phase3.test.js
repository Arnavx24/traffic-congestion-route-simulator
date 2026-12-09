import { describe, it, expect } from "vitest";
import puneGraph from "../data/pune/graph.json";
import scenarios from "../data/pune/scenarios.json";
import { getProfileMultiplier } from "../core/traffic/profiles.js";
import { applyIncident } from "../core/traffic/incidents.js";
import { resolveScenario, combineTrafficLayers } from "../core/traffic/scenarios.js";
import { getTrafficState } from "../core/traffic/providers/simulated.js";
import { deriveRoutingGraph, toLegacyAdjacency } from "../core/graph/routingGraph.js";
import { haversineM } from "../core/geo.js";
import { dijkstra } from "../algorithms/dijkstra.js";

describe("Phase 3: Traffic engine, scenarios, and providers", () => {
  it("profile multipliers are always >= 1.0", () => {
    const classes = ["trunk", "primary", "secondary", "tertiary", "unclassified", "residential"];
    for (const rc of classes) {
      for (let h = 0; h <= 24; h += 0.5) {
        expect(getProfileMultiplier(rc, h)).toBeGreaterThanOrEqual(1.0);
      }
    }
  });

  it("incident multiplier decays monotonically with distance", () => {
    const center = { lat: puneGraph.landmarks[1].lat, lng: puneGraph.landmarks[1].lng };
    const { multipliers } = applyIncident(puneGraph, {
      centerLatLng: center,
      radiusM: 800,
      peakMultiplier: 3.5
    });

    const nodeById = new Map(puneGraph.nodes.map((n) => [n.id, n]));
    const samples = [];
    for (const [eid, mult] of multipliers.entries()) {
      const edge = puneGraph.edges.find((e) => e.id === eid);
      const u = nodeById.get(edge.u);
      const v = nodeById.get(edge.v);
      const mid = { lat: (u.lat + v.lat) / 2, lng: (u.lng + v.lng) / 2 };
      samples.push({ dist: haversineM(center, mid), mult });
    }

    samples.sort((a, b) => a.dist - b.dist);
    expect(samples.length).toBeGreaterThan(3);
    for (let i = 1; i < samples.length; i += 1) {
      expect(samples[i].mult).toBeLessThanOrEqual(samples[i - 1].mult + 1e-9);
    }
  });

  it("all bundled Pune scenarios resolve without warnings", () => {
    for (const sc of scenarios) {
      const res = resolveScenario(puneGraph, sc);
      expect(res.warnings).toEqual([]);
    }
  });

  it("closures win over multipliers and are excluded from routingGraph", () => {
    const bridgeScenario = scenarios.find((s) => s.id === "bridge_closure");
    const state = getTrafficState({
      baseGraph: puneGraph,
      hour: bridgeScenario.hour,
      scenario: bridgeScenario
    });
    expect(state.closed.size).toBeGreaterThan(0);

    const routing = deriveRoutingGraph(puneGraph, state);
    const activeIds = new Set(routing.undirectedEdges.map((e) => e.id));
    for (const closedId of state.closed) {
      expect(activeIds.has(closedId)).toBe(false);
    }

    const legacy = toLegacyAdjacency(routing);
    const src = String(puneGraph.landmarks[0].nodeId);
    const dst = String(puneGraph.landmarks[1].nodeId);
    const d = dijkstra(legacy, src, dst);
    expect(d.path.length).toBeGreaterThan(1);
  });

  it("combineTrafficLayers clamps multipliers to [1, 4]", () => {
    const combined = combineTrafficLayers(
      { multipliers: new Map([["e0", 0.5], ["e1", 5.2]]) },
      { multipliers: new Map([["e0", 2.0]]) }
    );
    expect(combined.multipliers.get("e0")).toBe(2.0);
    expect(combined.multipliers.get("e1")).toBe(4.0);
  });
});
