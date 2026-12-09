import { mulberry32 } from "../ds/prng.js";
import { toLegacyAdjacency } from "../graph/routingGraph.js";
import { makeHaversineHeuristic } from "../routing/haversineHeuristic.js";
import { bfs } from "../../algorithms/bfs.js";
import { dijkstra } from "../../algorithms/dijkstra.js";
import { astar } from "../../algorithms/astar.js";

/**
 * Generate `count` deterministic (src, dst) pairs with src !== dst.
 */
export function generatePairs(nodeCount, seed = 42, count = 200) {
  if (nodeCount < 2) {
    throw new Error("Need at least 2 nodes to generate distinct pairs");
  }
  const rng = mulberry32(seed);
  const pairs = [];
  for (let i = 0; i < count; i += 1) {
    const src = Math.floor(rng() * nodeCount);
    let dst = Math.floor(rng() * (nodeCount - 1));
    if (dst >= src) dst += 1;
    pairs.push([String(src), String(dst)]);
  }
  return pairs;
}

function buildEdgeWeightMap(routingGraph) {
  const map = new Map();
  for (const e of routingGraph.undirectedEdges) {
    const k1 = `${e.u}-${e.v}`;
    const k2 = `${e.v}-${e.u}`;
    const prev = map.get(k1);
    if (prev === undefined || e.w < prev) {
      map.set(k1, e.w);
      map.set(k2, e.w);
    }
  }
  return map;
}

function pathTravelTime(path, edgeWeightMap) {
  if (!path || path.length < 2) return path?.length === 1 ? 0 : Infinity;
  let total = 0;
  for (let i = 1; i < path.length; i += 1) {
    const w = edgeWeightMap.get(`${path[i - 1]}-${path[i]}`);
    if (w === undefined) return Infinity;
    total += w;
  }
  return total;
}

/**
 * Evaluate correctness between Dijkstra and an A* variant on a single pair.
 */
export function classifyCorrectness(dCost, aCost) {
  const dReachable = Number.isFinite(dCost);
  const aReachable = Number.isFinite(aCost);

  if (!dReachable && !aReachable) return "unreachable";
  if (dReachable !== aReachable) return "mismatch";

  const tol = Math.max(1e-9, Math.abs(dCost) * 1e-9);
  return Math.abs(dCost - aCost) <= tol ? "match" : "mismatch";
}

/**
 * Run benchmark across `count` seeded pairs on `routingGraph`.
 */
export function runBenchmark(routingGraph, { seed = 42, count = 200, onProgress } = {}) {
  const legacy = toLegacyAdjacency(routingGraph);
  const edgeWeightMap = buildEdgeWeightMap(routingGraph);
  const pairs = generatePairs(routingGraph.nodeCount, seed, count);

  const stats = {
    bfs: { expanded: 0, examined: 0, runtimeMs: 0, found: 0, extraTimeSec: 0, comparableCount: 0 },
    dijkstra: { expanded: 0, examined: 0, runtimeMs: 0, found: 0, totalTimeSec: 0 },
    astar_hop: { expanded: 0, examined: 0, runtimeMs: 0, found: 0 },
    astar_hav: { expanded: 0, examined: 0, runtimeMs: 0, found: 0 }
  };

  const correctness = {
    astar_hop: { match: 0, unreachable: 0, mismatch: 0 },
    astar_hav: { match: 0, unreachable: 0, mismatch: 0 }
  };

  for (let i = 0; i < pairs.length; i += 1) {
    const [src, dst] = pairs[i];

    const t0 = performance.now();
    const bRes = bfs(legacy, src, dst);
    const t1 = performance.now();

    const dRes = dijkstra(legacy, src, dst);
    const t2 = performance.now();

    const ahRes = astar(legacy, src, dst);
    const t3 = performance.now();

    const h = makeHaversineHeuristic(routingGraph, dst);
    const agRes = astar(legacy, src, dst, { heuristic: h });
    const t4 = performance.now();

    // Record metrics
    stats.bfs.expanded += bRes.expandedNodes;
    stats.bfs.examined += bRes.examinedEdges;
    stats.bfs.runtimeMs += t1 - t0;
    if (bRes.path.length > 0) stats.bfs.found += 1;

    stats.dijkstra.expanded += dRes.expandedNodes;
    stats.dijkstra.examined += dRes.examinedEdges;
    stats.dijkstra.runtimeMs += t2 - t1;
    if (Number.isFinite(dRes.cost)) {
      stats.dijkstra.found += 1;
      stats.dijkstra.totalTimeSec += dRes.cost;
    }

    stats.astar_hop.expanded += ahRes.expandedNodes;
    stats.astar_hop.examined += ahRes.examinedEdges;
    stats.astar_hop.runtimeMs += t3 - t2;
    if (Number.isFinite(ahRes.cost)) stats.astar_hop.found += 1;

    stats.astar_hav.expanded += agRes.expandedNodes;
    stats.astar_hav.examined += agRes.examinedEdges;
    stats.astar_hav.runtimeMs += t4 - t3;
    if (Number.isFinite(agRes.cost)) stats.astar_hav.found += 1;

    // BFS extra travel time vs Dijkstra
    if (bRes.path.length > 0 && Number.isFinite(dRes.cost)) {
      const bfsTime = pathTravelTime(bRes.path, edgeWeightMap);
      if (Number.isFinite(bfsTime)) {
        stats.bfs.extraTimeSec += bfsTime - dRes.cost;
        stats.bfs.comparableCount += 1;
      }
    }

    // Correctness
    correctness.astar_hop[classifyCorrectness(dRes.cost, ahRes.cost)] += 1;
    correctness.astar_hav[classifyCorrectness(dRes.cost, agRes.cost)] += 1;

    if (onProgress && (i + 1) % 20 === 0) {
      onProgress(i + 1, pairs.length);
    }
  }

  const n = pairs.length;
  const mean = (key) => ({
    meanExpanded: stats[key].expanded / n,
    meanExamined: stats[key].examined / n,
    meanRuntimeMs: stats[key].runtimeMs / n,
    found: stats[key].found
  });

  return {
    seed,
    pairCount: n,
    means: {
      bfs: mean("bfs"),
      dijkstra: mean("dijkstra"),
      astar_hop: mean("astar_hop"),
      astar_hav: mean("astar_hav")
    },
    bfsMeanExtraTimeSec:
      stats.bfs.comparableCount > 0 ? stats.bfs.extraTimeSec / stats.bfs.comparableCount : 0,
    correctness
  };
}
