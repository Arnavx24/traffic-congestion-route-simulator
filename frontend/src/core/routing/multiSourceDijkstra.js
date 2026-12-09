import { MinHeap } from "../ds/minHeap.js";

/**
 * Multi-source Dijkstra on a RoutingGraph.
 * Initializes all facility nodes at distance 0 in a single MinHeap.
 *
 * @param {object} routingGraph - { nodeCount, adj }
 * @param {Array<{ nodeId: number }>} facilities
 * @returns {{ dist: Float64Array, nearestFacilityIdx: Int32Array, parent: Int32Array, expandedNodes: number, examinedEdges: number }}
 */
export function multiSourceDijkstra(routingGraph, facilities = []) {
  const n = routingGraph.nodeCount;
  const dist = new Float64Array(n).fill(Infinity);
  const nearestFacilityIdx = new Int32Array(n).fill(-1);
  const parent = new Int32Array(n).fill(-1);
  const settled = new Uint8Array(n);

  const heap = new MinHeap((a, b) => (a.d !== b.d ? a.d - b.d : a.node - b.node));

  for (let i = 0; i < facilities.length; i += 1) {
    const nodeId = facilities[i].nodeId;
    if (nodeId < 0 || nodeId >= n) continue;
    // Deterministic: first facility on a node wins if duplicate
    if (dist[nodeId] > 0) {
      dist[nodeId] = 0;
      nearestFacilityIdx[nodeId] = i;
      heap.push({ d: 0, node: nodeId });
    }
  }

  let expandedNodes = 0;
  let examinedEdges = 0;

  while (heap.size > 0) {
    const { d, node: u } = heap.pop();
    if (settled[u] || d > dist[u]) continue;
    settled[u] = 1;
    expandedNodes += 1;

    for (const arc of routingGraph.adj[u]) {
      examinedEdges += 1;
      const nd = d + arc.w;
      if (nd < dist[arc.to]) {
        dist[arc.to] = nd;
        parent[arc.to] = u;
        nearestFacilityIdx[arc.to] = nearestFacilityIdx[u];
        heap.push({ d: nd, node: arc.to });
      }
    }
  }

  return { dist, nearestFacilityIdx, parent, expandedNodes, examinedEdges };
}

/**
 * Reconstruct path from nearest facility to `targetNodeId`.
 */
export function reconstructMultiSourcePath(parent, targetNodeId) {
  const path = [];
  let curr = targetNodeId;
  while (curr !== -1) {
    path.push(curr);
    curr = parent[curr];
  }
  path.reverse();
  return path;
}
