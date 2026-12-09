import { haversineM } from "../geo.js";

/**
 * Apply a localized traffic incident with linear distance decay.
 * Edges whose midpoint lies within radiusM get a multiplier decaying linearly
 * from peakMultiplier (at distance 0) to 1.0 (at distance radiusM).
 */
export function applyIncident(baseGraph, { centerLatLng, radiusM, peakMultiplier, closeEdgeIds = [] }) {
  const multipliers = new Map();
  const closed = new Set(closeEdgeIds);

  if (!centerLatLng || !Number.isFinite(radiusM) || radiusM <= 0) {
    return { multipliers, closed };
  }

  const nodeById = new Map(baseGraph.nodes.map((n) => [n.id, n]));
  const peak = Math.max(1.0, peakMultiplier ?? 1.0);

  for (const edge of baseGraph.edges) {
    const u = nodeById.get(edge.u);
    const v = nodeById.get(edge.v);
    if (!u || !v) continue;

    const mid = { lat: (u.lat + v.lat) / 2, lng: (u.lng + v.lng) / 2 };
    const dist = haversineM(centerLatLng, mid);

    if (dist <= radiusM) {
      const factor = 1 - dist / radiusM;
      const mult = Math.max(1.0, 1.0 + (peak - 1.0) * factor);
      multipliers.set(edge.id, mult);
    }
  }

  return { multipliers, closed };
}
