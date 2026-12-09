import { haversineM } from "../geo.js";

/**
 * Find the nearest graph node to (lat, lng).
 */
export function nearestNode(nodes, lat, lng) {
  let best = null;
  let bestDist = Infinity;
  const target = { lat, lng };

  for (const n of nodes) {
    const d = haversineM(target, n);
    if (d < bestDist) {
      bestDist = d;
      best = n;
    }
  }

  return { node: best, distM: bestDist };
}
