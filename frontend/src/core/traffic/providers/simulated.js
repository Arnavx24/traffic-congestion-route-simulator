import { getProfileMultiplier } from "../profiles.js";
import { combineTrafficLayers, resolveScenario } from "../scenarios.js";

/**
 * Simulated offline traffic provider.
 * Layers: time-of-day profile -> scenario overrides -> manual overrides.
 */
export function getTrafficState({ baseGraph, hour = 12, scenario = null, manual = null }) {
  const profileMultipliers = new Map();
  for (const edge of baseGraph.edges) {
    profileMultipliers.set(edge.id, getProfileMultiplier(edge.roadClass, hour));
  }
  const profileLayer = { multipliers: profileMultipliers, closed: new Set() };
  const scenarioLayer = resolveScenario(baseGraph, scenario);

  const combined = combineTrafficLayers(profileLayer, scenarioLayer, manual);

  return {
    multipliers: combined.multipliers,
    closed: combined.closed,
    label: `Simulated (${scenario?.name ?? "Custom"} @ ${Math.floor(hour).toString().padStart(2, "0")}:${Math.round((hour % 1) * 60).toString().padStart(2, "0")})`,
    warnings: scenarioLayer.warnings
  };
}
