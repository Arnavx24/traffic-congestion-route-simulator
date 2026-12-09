import { haversineM } from "../geo.js";

/**
 * Return all node IDs within `radiusM` metres of `centerLatLng`.
 */
export function nodesInRadius(nodes, centerLatLng, radiusM) {
  if (!centerLatLng || !Number.isFinite(radiusM) || radiusM < 0) return [];
  const result = [];
  for (const n of nodes) {
    if (haversineM(centerLatLng, n) <= radiusM) {
      result.push(n.id);
    }
  }
  return result;
}
