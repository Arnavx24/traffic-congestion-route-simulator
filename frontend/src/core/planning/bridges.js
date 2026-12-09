/**
 * Iterative Tarjan low-link DFS on an undirected multigraph.
 * Skips the parent edge by `edgeId` (not parent node) so parallel edges are handled.
 * Returns { cutEdges: Array<{ edgeId, u, v, smallerSideSize }>, articulationPoints: number[] }.
 */
export function findBridgesAndArticulation(routingGraph) {
  const n = routingGraph.nodeCount;
  const tin = new Int32Array(n).fill(-1);
  const low = new Int32Array(n).fill(-1);
  const subtreeSize = new Int32Array(n);
  const isArticulation = new Uint8Array(n);
  const cutEdges = [];
  let timer = 0;

  for (let root = 0; root < n; root += 1) {
    if (tin[root] !== -1) continue;

    // Iterative DFS stack: { u, parentEdgeId, arcIdx, rootChildren }
    const stack = [{ u: root, parentEdgeId: null, arcIdx: 0 }];
    tin[root] = low[root] = timer++;
    subtreeSize[root] = 1;
    let rootChildren = 0;

    while (stack.length > 0) {
      const frame = stack[stack.length - 1];
      const u = frame.u;
      const arcs = routingGraph.adj[u];

      if (frame.arcIdx < arcs.length) {
        const arc = arcs[frame.arcIdx];
        frame.arcIdx += 1;

        if (arc.edgeId === frame.parentEdgeId) continue;

        const v = arc.to;
        if (tin[v] !== -1) {
          low[u] = Math.min(low[u], tin[v]);
        } else {
          if (u === root) rootChildren += 1;
          tin[v] = low[v] = timer++;
          subtreeSize[v] = 1;
          stack.push({ u: v, parentEdgeId: arc.edgeId, arcIdx: 0 });
        }
      } else {
        stack.pop();
        if (stack.length > 0) {
          const parentFrame = stack[stack.length - 1];
          const p = parentFrame.u;
          subtreeSize[p] += subtreeSize[u];
          low[p] = Math.min(low[p], low[u]);

          if (low[u] > tin[p]) {
            cutEdges.push({
              edgeId: frame.parentEdgeId,
              u: p,
              v: u,
              smallerSideSize: subtreeSize[u]
            });
          }

          if (p !== root && low[u] >= tin[p]) {
            isArticulation[p] = 1;
          }
        }
      }
    }

    if (rootChildren > 1) {
      isArticulation[root] = 1;
    }
  }

  const articulationPoints = [];
  for (let i = 0; i < n; i += 1) {
    if (isArticulation[i]) articulationPoints.push(i);
  }

  return { cutEdges, articulationPoints };
}
