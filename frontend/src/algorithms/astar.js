function getHopDistancesToGoal(graph, goal) {
  const incomingEdges = new Map(
    Object.keys(graph).map((node) => [node, []])
  );
  let minimumWeight = Infinity;

  for (const [node, neighbors] of Object.entries(graph)) {
    for (const neighbor of neighbors) {
      if (!Number.isFinite(neighbor.weight) || neighbor.weight < 0) {
        throw new Error("A* requires finite, non-negative edge weights");
      }

      const incoming = incomingEdges.get(neighbor.node);

      if (!incoming) {
        throw new Error(`Edge references unknown node: ${neighbor.node}`);
      }

      incoming.push(node);
      minimumWeight = Math.min(minimumWeight, neighbor.weight);
    }
  }

  const hopDistances = new Map([[goal, 0]]);
  const queue = [goal];

  for (let index = 0; index < queue.length; index += 1) {
    const current = queue[index];

    for (const predecessor of incomingEdges.get(current)) {
      if (!hopDistances.has(predecessor)) {
        hopDistances.set(predecessor, hopDistances.get(current) + 1);
        queue.push(predecessor);
      }
    }
  }

  return {
    hopDistances,
    minimumWeight: Number.isFinite(minimumWeight) ? minimumWeight : 0
  };
}

function reconstructPath(previous, start, end) {
  const path = [];
  let current = end;

  while (current !== undefined) {
    path.unshift(current);

    if (current === start) {
      return path;
    }

    current = previous.get(current);
  }

  return [];
}

export function astar(graph, start, end) {
  if (!Object.hasOwn(graph, start) || !Object.hasOwn(graph, end)) {
    return { path: [], cost: Infinity };
  }

  const { hopDistances, minimumWeight } = getHopDistancesToGoal(graph, end);

  if (!hopDistances.has(start)) {
    return { path: [], cost: Infinity };
  }

  const heuristic = (node) => hopDistances.get(node) * minimumWeight;
  const distances = new Map([[start, 0]]);
  const previous = new Map();
  const openSet = new Set([start]);

  while (openSet.size > 0) {
    let current;

    for (const node of openSet) {
      if (
        current === undefined ||
        distances.get(node) + heuristic(node) <
          distances.get(current) + heuristic(current)
      ) {
        current = node;
      }
    }

    if (current === end) {
      return {
        path: reconstructPath(previous, start, end),
        cost: distances.get(end)
      };
    }

    openSet.delete(current);

    for (const neighbor of graph[current]) {
      const newDistance = distances.get(current) + neighbor.weight;

      if (newDistance < (distances.get(neighbor.node) ?? Infinity)) {
        distances.set(neighbor.node, newDistance);
        previous.set(neighbor.node, current);
        openSet.add(neighbor.node);
      }
    }
  }

  return { path: [], cost: Infinity };
}
