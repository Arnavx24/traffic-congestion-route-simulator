export function floydWarshall(graph) {
  const nodes = Object.keys(graph);
  const nodeSet = new Set(nodes);
  const distances = {};
  const next = {};

  for (const [source, neighbors] of Object.entries(graph)) {
    if (!Array.isArray(neighbors)) {
      throw new Error(`Neighbors for node ${source} must be an array`);
    }

    for (const edge of neighbors) {
      if (!nodeSet.has(edge.node)) {
        throw new Error(`Edge references unknown node: ${edge.node}`);
      }

      if (!Number.isFinite(edge.weight) || edge.weight < 0) {
        throw new Error("Road weights must be finite and non-negative");
      }
    }
  }

  for (const source of nodes) {
    distances[source] = {};
    next[source] = {};

    for (const destination of nodes) {
      distances[source][destination] =
        source === destination ? 0 : Infinity;
      next[source][destination] = source === destination ? source : null;
    }

    for (const edge of graph[source]) {
      if (edge.weight < distances[source][edge.node]) {
        distances[source][edge.node] = edge.weight;
        next[source][edge.node] = edge.node;
      }
    }
  }

  for (const intermediate of nodes) {
    for (const source of nodes) {
      const sourceToIntermediate = distances[source][intermediate];

      if (!Number.isFinite(sourceToIntermediate)) {
        continue;
      }

      for (const destination of nodes) {
        const intermediateToDestination =
          distances[intermediate][destination];

        if (!Number.isFinite(intermediateToDestination)) {
          continue;
        }

        const candidate =
          sourceToIntermediate + intermediateToDestination;

        if (candidate < distances[source][destination]) {
          distances[source][destination] = candidate;
          next[source][destination] = next[source][intermediate];
        }
      }
    }
  }

  return { nodes, distances, next };
}

export function reconstructFloydWarshallPath(result, source, destination) {
  if (
    !Object.hasOwn(result.next, source) ||
    !Object.hasOwn(result.next[source], destination) ||
    result.next[source][destination] === null
  ) {
    return [];
  }

  const path = [source];
  const visited = new Set(path);
  let current = source;

  while (current !== destination) {
    const nextHop = result.next[current][destination];

    if (nextHop === null || nextHop === undefined) {
      return [];
    }

    if (visited.has(nextHop)) {
      throw new Error("Floyd-Warshall next-hop matrix contains a cycle");
    }

    path.push(nextHop);
    visited.add(nextHop);
    current = nextHop;
  }

  return path;
}
