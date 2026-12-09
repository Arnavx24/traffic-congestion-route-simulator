import { applyIncident } from "./incidents.js";

/**
 * Combine multiple traffic layers { multipliers: Map, closed: Set }
 * by taking Math.max of multipliers (clamped to [1, 4]) and union of closed sets.
 */
export function combineTrafficLayers(...layers) {
  const multipliers = new Map();
  const closed = new Set();

  for (const layer of layers) {
    if (!layer) continue;
    if (layer.closed) {
      for (const eid of layer.closed) closed.add(eid);
    }
    if (layer.multipliers) {
      for (const [eid, mult] of layer.multipliers.entries()) {
        const prev = multipliers.get(eid) ?? 1.0;
        const clamped = Math.min(4.0, Math.max(1.0, Math.max(prev, mult)));
        multipliers.set(eid, clamped);
      }
    }
  }

  return { multipliers, closed };
}

/**
 * Resolve a scenario definition against baseGraph's real road names and landmarks.
 * Returns { multipliers, closed, resolved, warnings }.
 */
export function resolveScenario(baseGraph, scenario) {
  const resolved = [];
  const warnings = [];
  const layers = [];

  if (!scenario) {
    return { multipliers: new Map(), closed: new Set(), resolved, warnings };
  }

  const closed = new Set();
  for (const roadName of scenario.closeRoadNames ?? []) {
    const matches = baseGraph.edges.filter(
      (e) => e.name && e.name.toLowerCase() === roadName.toLowerCase()
    );
    if (matches.length > 0) {
      for (const m of matches) closed.add(m.id);
      resolved.push(`Road "${roadName}" (${matches.length} edges)`);
    } else {
      warnings.push(`Road "${roadName}" not found in graph`);
    }
  }
  if (closed.size > 0) {
    layers.push({ multipliers: new Map(), closed });
  }

  for (const inc of scenario.incidents ?? []) {
    let center = inc.centerLatLng;
    if (!center && inc.landmark) {
      const lm = (baseGraph.landmarks ?? []).find(
        (l) => l.name.toLowerCase() === inc.landmark.toLowerCase()
      );
      if (lm) {
        center = { lat: lm.lat, lng: lm.lng };
        resolved.push(`Landmark "${inc.landmark}"`);
      } else {
        warnings.push(`Landmark "${inc.landmark}" not found in graph`);
      }
    }
    if (center) {
      layers.push(
        applyIncident(baseGraph, {
          centerLatLng: center,
          radiusM: inc.radiusM,
          peakMultiplier: inc.peakMultiplier
        })
      );
    }
  }

  const combined = combineTrafficLayers(...layers);
  return { ...combined, resolved, warnings };
}
