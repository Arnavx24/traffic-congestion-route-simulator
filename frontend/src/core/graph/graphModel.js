/**
 * Validate and normalize a Pune-format base graph JSON.
 * Throws readable errors on dangling node IDs or non-positive edge lengths.
 */
export function validateGraph(data) {
  if (!data || !Array.isArray(data.nodes) || !Array.isArray(data.edges)) {
    throw new Error("Invalid graph: missing nodes or edges array");
  }

  const nodeIds = new Set();
  for (const n of data.nodes) {
    if (n.id === undefined || n.id === null) {
      throw new Error("Invalid graph: node missing id");
    }
    if (!Number.isFinite(n.lat) || !Number.isFinite(n.lng)) {
      throw new Error(`Invalid graph: node ${n.id} has invalid coordinates`);
    }
    nodeIds.add(n.id);
  }

  for (const e of data.edges) {
    if (!nodeIds.has(e.u) || !nodeIds.has(e.v)) {
      throw new Error(
        `Invalid graph: edge ${e.id} references dangling node (${e.u} -> ${e.v})`
      );
    }
    if (!Number.isFinite(e.lengthM) || e.lengthM <= 0) {
      throw new Error(
        `Invalid graph: edge ${e.id} has non-positive lengthM (${e.lengthM})`
      );
    }
    if (!Number.isFinite(e.speedKph) || e.speedKph <= 0) {
      throw new Error(
        `Invalid graph: edge ${e.id} has non-positive speedKph (${e.speedKph})`
      );
    }
  }

  return data;
}
