export function prim(graph) {
  const nodes = Object.keys(graph);

  if (nodes.length === 0) {
    return { edges: [], totalCost: null, connected: false };
  }

  for (const [node, neighbors] of Object.entries(graph)) {
    if (!Array.isArray(neighbors)) {
      throw new Error(`Neighbors for node ${node} must be an array`);
    }

    for (const edge of neighbors) {
      if (!Object.hasOwn(graph, edge.node)) {
        throw new Error(`Edge references unknown node: ${edge.node}`);
      }

      if (!Number.isFinite(edge.weight)) {
        throw new Error("Road weights must be finite");
      }
    }
  }

  const connectionCosts = new Map(nodes.map((node) => [node, Infinity]));
  const parents = new Map(nodes.map((node) => [node, null]));
  const included = new Set();
  const edges = [];
  let totalCost = 0;

  connectionCosts.set(nodes[0], 0);

  while (included.size < nodes.length) {
    let current;

    for (const node of nodes) {
      if (
        !included.has(node) &&
        (current === undefined ||
          connectionCosts.get(node) < connectionCosts.get(current))
      ) {
        current = node;
      }
    }

    if (
      current === undefined ||
      connectionCosts.get(current) === Infinity
    ) {
      return { edges: [], totalCost: null, connected: false };
    }

    included.add(current);

    const parent = parents.get(current);
    if (parent !== null) {
      const weight = connectionCosts.get(current);
      const [start, end] =
        parent < current ? [parent, current] : [current, parent];
      edges.push({ start, end, weight });
      totalCost += weight;
    }

    for (const neighbor of graph[current]) {
      if (
        !included.has(neighbor.node) &&
        neighbor.weight < connectionCosts.get(neighbor.node)
      ) {
        connectionCosts.set(neighbor.node, neighbor.weight);
        parents.set(neighbor.node, current);
      }
    }
  }

  return { edges, totalCost, connected: true };
}
