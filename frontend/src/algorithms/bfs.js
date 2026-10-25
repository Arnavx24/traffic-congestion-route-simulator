export function bfs(graph, start, end) {
  const queue = [[start]];
  const visited = new Set([start]);
  let expandedNodes = 0;
  let examinedEdges = 0;

  while (queue.length > 0) {
    const path = queue.shift();
    const current = path[path.length - 1];
    expandedNodes += 1;

    if (current === end) {
      return {
        path,
        expandedNodes,
        examinedEdges
      };
    }

    for (const neighbor of graph[current]) {
      examinedEdges += 1;

      if (!visited.has(neighbor.node)) {
        visited.add(neighbor.node);

        queue.push([
          ...path,
          neighbor.node
        ]);
      }
    }
  }

  return {
    path: [],
    expandedNodes,
    examinedEdges
  };
}
