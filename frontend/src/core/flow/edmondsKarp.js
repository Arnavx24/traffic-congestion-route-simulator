/**
 * Edmonds-Karp Max-Flow & Min-Cut between Zone A and Zone B on a RoutingGraph.
 * Uses a super-source S and super-sink T with paired residual edges.
 *
 * Capacities: Math.round(edge.capacityVph / edge.multiplier) (vph).
 */
export function edmondsKarpZoneFlow(routingGraph, zoneANodes = [], zoneBNodes = []) {
  const n = routingGraph.nodeCount;
  const S = n;
  const T = n + 1;
  const totalNodes = n + 2;

  const adj = Array.from({ length: totalNodes }, () => []);
  const addEdge = (u, v, cap, edgeId = null) => {
    const a = { to: v, rev: adj[v].length, cap, flow: 0, edgeId };
    const b = { to: u, rev: adj[u].length, cap: 0, flow: 0, edgeId };
    adj[u].push(a);
    adj[v].push(b);
  };

  const INF = 1e12;
  const zoneASet = new Set(zoneANodes);
  const zoneBSet = new Set(zoneBNodes);

  for (const u of zoneASet) {
    if (u >= 0 && u < n) addEdge(S, u, INF);
  }
  for (const v of zoneBSet) {
    if (v >= 0 && v < n) addEdge(v, T, INF);
  }

  for (const e of routingGraph.undirectedEdges) {
    const cap = Math.max(0, Math.round((e.capacityVph ?? 1000) / (e.multiplier ?? 1)));
    if (cap > 0) {
      addEdge(e.u, e.v, cap, e.id);
      addEdge(e.v, e.u, cap, e.id);
    }
  }

  let maxFlowVph = 0;
  let augmentations = 0;
  let expandedNodes = 0;
  let examinedEdges = 0;

  while (true) {
    const parentNode = new Int32Array(totalNodes).fill(-1);
    const parentEdge = new Array(totalNodes).fill(null);
    const queue = [S];
    parentNode[S] = S;

    for (let qi = 0; qi < queue.length && parentNode[T] === -1; qi += 1) {
      const u = queue[qi];
      expandedNodes += 1;
      for (const arc of adj[u]) {
        examinedEdges += 1;
        if (parentNode[arc.to] === -1 && arc.cap - arc.flow > 0) {
          parentNode[arc.to] = u;
          parentEdge[arc.to] = arc;
          queue.push(arc.to);
          if (arc.to === T) break;
        }
      }
    }

    if (parentNode[T] === -1) break;

    let push = INF;
    for (let v = T; v !== S; v = parentNode[v]) {
      const arc = parentEdge[v];
      push = Math.min(push, arc.cap - arc.flow);
    }

    for (let v = T; v !== S; v = parentNode[v]) {
      const arc = parentEdge[v];
      arc.flow += push;
      adj[v][arc.rev].flow -= push;
    }

    maxFlowVph += push;
    augmentations += 1;
  }

  // Min-cut: nodes reachable from S in residual graph
  const reachable = new Uint8Array(totalNodes);
  const q = [S];
  reachable[S] = 1;
  for (let qi = 0; qi < q.length; qi += 1) {
    const u = q[qi];
    for (const arc of adj[u]) {
      if (!reachable[arc.to] && arc.cap - arc.flow > 0) {
        reachable[arc.to] = 1;
        q.push(arc.to);
      }
    }
  }

  const minCutEdgeIds = [];
  let minCutCapacityVph = 0;
  for (const e of routingGraph.undirectedEdges) {
    const uIn = reachable[e.u] === 1;
    const vIn = reachable[e.v] === 1;
    if (uIn !== vIn) {
      minCutEdgeIds.push(e.id);
      minCutCapacityVph += Math.max(0, Math.round((e.capacityVph ?? 1000) / (e.multiplier ?? 1)));
    }
  }

  return {
    maxFlowVph,
    augmentations,
    minCutEdgeIds,
    minCutCapacityVph,
    expandedNodes,
    examinedEdges
  };
}
