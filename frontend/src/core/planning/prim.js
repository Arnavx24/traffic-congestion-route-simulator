import { MinHeap } from "../ds/minHeap.js";

/**
 * Heap-based Prim's Minimum Spanning Forest on RoutingGraph using `lengthM`.
 * Handles disconnected graphs by running Prim per connected component.
 */
export function primForest(routingGraph) {
  const n = routingGraph.nodeCount;
  const visited = new Uint8Array(n);
  const edgeById = new Map(routingGraph.undirectedEdges.map((e) => [e.id, e]));

  const mstEdges = [];
  let totalLengthM = 0;
  let componentCount = 0;

  for (let start = 0; start < n; start += 1) {
    if (visited[start]) continue;
    componentCount += 1;
    visited[start] = 1;

    const heap = new MinHeap((a, b) => a.lengthM - b.lengthM);
    for (const arc of routingGraph.adj[start]) {
      const e = edgeById.get(arc.edgeId);
      if (e) heap.push({ u: start, v: arc.to, edgeId: arc.edgeId, lengthM: e.lengthM });
    }

    while (heap.size > 0) {
      const top = heap.pop();
      if (visited[top.v]) continue;
      visited[top.v] = 1;
      mstEdges.push(top);
      totalLengthM += top.lengthM;

      for (const arc of routingGraph.adj[top.v]) {
        if (!visited[arc.to]) {
          const e = edgeById.get(arc.edgeId);
          if (e) heap.push({ u: top.v, v: arc.to, edgeId: arc.edgeId, lengthM: e.lengthM });
        }
      }
    }
  }

  return { mstEdges, totalLengthM, componentCount };
}
