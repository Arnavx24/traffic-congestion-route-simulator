import { astar } from "./astar.js";
import { bfs } from "./bfs.js";
import { dijkstra } from "./dijkstra.js";

function calculatePathCost(graph, path) {
  if (path.length === 0) {
    return Infinity;
  }

  let cost = 0;

  for (let index = 1; index < path.length; index += 1) {
    const edge = graph[path[index - 1]].find(
      (neighbor) => neighbor.node === path[index]
    );

    if (!edge) {
      throw new Error(`Path contains missing edge: ${path[index - 1]}-${path[index]}`);
    }

    cost += edge.weight;
  }

  return cost;
}

export function compareRoutes(graph, source, destination) {
  const breadthFirstPath = bfs(graph, source, destination);
  const dijkstraResult = dijkstra(graph, source, destination);
  const aStarResult = astar(graph, source, destination);

  return [
    {
      algorithm: "BFS",
      objective: "Fewest road segments",
      path: breadthFirstPath,
      cost: calculatePathCost(graph, breadthFirstPath)
    },
    {
      algorithm: "Dijkstra",
      objective: "Minimum total cost",
      path: dijkstraResult.cost === Infinity ? [] : dijkstraResult.path,
      cost: dijkstraResult.cost
    },
    {
      algorithm: "A*",
      objective: "Minimum total cost",
      path: aStarResult.path,
      cost: aStarResult.cost
    }
  ];
}
