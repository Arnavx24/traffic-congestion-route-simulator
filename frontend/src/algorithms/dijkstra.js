export function dijkstra(graph, start, end) {
  if (!Object.hasOwn(graph, start) || !Object.hasOwn(graph, end)) {
    return {
      path: [],
      cost: Infinity,
      expandedNodes: 0,
      examinedEdges: 0
    };
  }

  const distances = {};
  const previous = {};
  const unvisited = [];
  let expandedNodes = 0;
  let examinedEdges = 0;

  Object.keys(graph).forEach((node) => {
    distances[node] = Infinity;
    previous[node] = null;
    unvisited.push(node);
  });

  distances[start] = 0;

  while (unvisited.length > 0) {
    unvisited.sort((a, b) => distances[a] - distances[b]);

    const current = unvisited.shift();

    if (distances[current] === Infinity) {
      break;
    }

    expandedNodes += 1;

    if (current === end) {
      break;
    }

    for (const neighbor of graph[current]) {
      examinedEdges += 1;
      const newDistance =
        distances[current] + neighbor.weight;

      if (newDistance < distances[neighbor.node]) {
        distances[neighbor.node] = newDistance;
        previous[neighbor.node] = current;
      }
    }
  }

  if (distances[end] === Infinity) {
    return {
      path: [],
      cost: Infinity,
      expandedNodes,
      examinedEdges
    };
  }

  const path = [];
  let current = end;

  while (current) {
    path.unshift(current);
    current = previous[current];
  }

  return {
    path,
    cost: distances[end],
    expandedNodes,
    examinedEdges
  };
}