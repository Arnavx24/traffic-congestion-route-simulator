import { toLegacyAdjacency } from "../graph/routingGraph.js";
import { makeHaversineHeuristic } from "../routing/haversineHeuristic.js";
import { astar } from "../../algorithms/astar.js";

function findEdgeWeight(routingGraph, u, v) {
  for (const arc of routingGraph.adj[u] ?? []) {
    if (arc.to === v) return arc.w;
  }
  return Infinity;
}

function pathCost(routingGraph, path, startIdx = 0) {
  let total = 0;
  for (let i = startIdx; i < path.length - 1; i += 1) {
    const w = findEdgeWeight(routingGraph, Number(path[i]), Number(path[i + 1]));
    if (!Number.isFinite(w)) return Infinity;
    total += w;
  }
  return total;
}

export function initTrip({ path, routingGraph, dstNode }) {
  const numPath = path.map(Number);
  const originalEta = pathCost(routingGraph, numPath, 0);
  return {
    path: numPath,
    dstNode: Number(dstNode),
    edgeIndex: 0,
    elapsedOnEdge: 0,
    totalElapsed: 0,
    originalEta,
    currentEta: originalEta,
    rerouted: false,
    status: numPath.length < 2 ? "arrived" : "running",
    rerouteLog: []
  };
}

export function stepTrip(state, dtSec, routingGraph) {
  if (state.status !== "running" || dtSec <= 0) return state;

  let { edgeIndex, elapsedOnEdge, totalElapsed, status } = state;
  let remainingDt = dtSec;

  while (remainingDt > 0 && edgeIndex < state.path.length - 1) {
    const u = state.path[edgeIndex];
    const v = state.path[edgeIndex + 1];
    const w = findEdgeWeight(routingGraph, u, v);

    if (!Number.isFinite(w)) {
      status = "blocked";
      break;
    }

    const leftOnEdge = w - elapsedOnEdge;
    if (remainingDt >= leftOnEdge) {
      remainingDt -= leftOnEdge;
      totalElapsed += leftOnEdge;
      edgeIndex += 1;
      elapsedOnEdge = 0;
      if (edgeIndex >= state.path.length - 1) {
        status = "arrived";
        break;
      }
    } else {
      elapsedOnEdge += remainingDt;
      totalElapsed += remainingDt;
      remainingDt = 0;
    }
  }

  return {
    ...state,
    edgeIndex,
    elapsedOnEdge,
    totalElapsed,
    status
  };
}

export function applyTripEvent(state, newRoutingGraph, { hysteresisPct = 10 } = {}) {
  if (state.status !== "running") return state;

  const u = state.path[state.edgeIndex];
  const v = state.path[state.edgeIndex + 1];
  const currentEdgeOpen = Number.isFinite(findEdgeWeight(newRoutingGraph, u, v));

  // If current edge is closed or vehicle hasn't started it, reroute from u; else from next node v
  const rerouteFromIdx = !currentEdgeOpen || state.elapsedOnEdge === 0 ? state.edgeIndex : state.edgeIndex + 1;
  const fromNode = state.path[rerouteFromIdx];

  const oldRemaining = pathCost(newRoutingGraph, state.path, rerouteFromIdx);
  const legacy = toLegacyAdjacency(newRoutingGraph);
  const heuristic = makeHaversineHeuristic(newRoutingGraph, String(state.dstNode));
  const res = astar(legacy, String(fromNode), String(state.dstNode), { heuristic });

  if (!Number.isFinite(res.cost) || res.path.length === 0) {
    return {
      ...state,
      status: "blocked",
      currentEta: Infinity,
      rerouteLog: [...state.rerouteLog, { atSec: state.totalElapsed, reason: "No route remains" }]
    };
  }

  const mustReroute = !Number.isFinite(oldRemaining);
  const savingPct =
    Number.isFinite(oldRemaining) && oldRemaining > 0
      ? ((oldRemaining - res.cost) / oldRemaining) * 100
      : 0;

  if (!mustReroute && savingPct < hysteresisPct) {
    return {
      ...state,
      currentEta: state.totalElapsed + (state.elapsedOnEdge > 0 && currentEdgeOpen ? findEdgeWeight(newRoutingGraph, u, v) - state.elapsedOnEdge : 0) + oldRemaining
    };
  }

  const newSubPath = res.path.map(Number);
  const prefix = state.path.slice(0, rerouteFromIdx);
  const newPath = [...prefix, ...newSubPath];
  const newEta = state.totalElapsed + res.cost;

  return {
    ...state,
    path: newPath,
    edgeIndex: rerouteFromIdx,
    elapsedOnEdge: rerouteFromIdx === state.edgeIndex ? 0 : state.elapsedOnEdge,
    currentEta: newEta,
    rerouted: true,
    rerouteLog: [
      ...state.rerouteLog,
      {
        atSec: state.totalElapsed,
        fromNode,
        oldRemaining,
        newCost: res.cost,
        savingPct
      }
    ]
  };
}
