import { useMemo, useState } from "react";
import { primForest } from "../core/planning/prim.js";
import { findBridgesAndArticulation } from "../core/planning/bridges.js";
import { quickSelectTopK } from "../core/ds/quickSelect.js";

const FLOYD_MAX_NODES = 600;

export default function PlannerTab({
  baseGraph,
  routingGraph,
  showMst,
  onToggleMst,
  onMstEdgesChange,
  onHighlightEdgesChange
}) {
  const [showTrivialCutEdges, setShowTrivialCutEdges] = useState(false);

  const totalNetworkLengthM = useMemo(
    () => routingGraph.undirectedEdges.reduce((acc, e) => acc + e.lengthM, 0),
    [routingGraph]
  );

  const mstResult = useMemo(() => {
    const res = primForest(routingGraph);
    onMstEdgesChange(new Set(res.mstEdges.map((e) => e.edgeId)));
    return res;
  }, [routingGraph, onMstEdgesChange]);

  const resilience = useMemo(
    () => findBridgesAndArticulation(routingGraph),
    [routingGraph]
  );

  const visibleCutEdges = useMemo(() => {
    const list = showTrivialCutEdges
      ? resilience.cutEdges
      : resilience.cutEdges.filter((c) => c.smallerSideSize >= 3);
    onHighlightEdgesChange(new Set(list.map((c) => c.edgeId)));
    return list;
  }, [resilience.cutEdges, showTrivialCutEdges, onHighlightEdgesChange]);

  const edgeById = useMemo(
    () => new Map(baseGraph.edges.map((e) => [e.id, e])),
    [baseGraph.edges]
  );

  const top5CutEdges = useMemo(() => {
    const cmp = (a, b) => b.smallerSideSize - a.smallerSideSize;
    return quickSelectTopK(visibleCutEdges, 5, cmp, 42);
  }, [visibleCutEdges]);

  const notNeededPct =
    totalNetworkLengthM > 0
      ? ((totalNetworkLengthM - mstResult.totalLengthM) / totalNetworkLengthM) * 100
      : 0;

  return (
    <div>
      <h2 style={{ marginTop: 0, fontSize: "18px" }}>City Planner</h2>

      <div style={{ padding: "10px", background: "#fff", borderRadius: "8px", border: "1px solid #e2e8f0", fontSize: "12px", marginBottom: "12px" }}>
        <div style={{ fontWeight: 700, marginBottom: "4px" }}>Minimum Connected Backbone (Prim MST)</div>
        <div>Total network length: <strong>{(totalNetworkLengthM / 1000).toFixed(2)} km</strong></div>
        <div>Backbone length: <strong>{(mstResult.totalLengthM / 1000).toFixed(2)} km</strong> ({mstResult.mstEdges.length} edges)</div>
        <div>Road length not needed for bare connectivity: <strong>{notNeededPct.toFixed(1)}%</strong></div>
        <div>Connected components: <strong>{mstResult.componentCount}</strong></div>
        <label style={{ display: "flex", alignItems: "center", gap: "6px", marginTop: "6px", fontWeight: 600, cursor: "pointer" }}>
          <input type="checkbox" checked={showMst} onChange={(e) => onToggleMst(e.target.checked)} />
          Highlight Minimum Connected Backbone on Map
        </label>
      </div>

      <div style={{ padding: "10px", background: "#fff", borderRadius: "8px", border: "1px solid #e2e8f0", fontSize: "12px", marginBottom: "12px" }}>
        <div style={{ fontWeight: 700, marginBottom: "4px" }}>
          Resilience: Cut-Edges (Critical Roads) &amp; Articulation Points
        </div>
        <div>Articulation points (critical junctions): <strong>{resilience.articulationPoints.length}</strong></div>
        <div>Total cut-edges (critical roads): <strong>{resilience.cutEdges.length}</strong></div>
        <label style={{ display: "flex", alignItems: "center", gap: "6px", marginTop: "6px", cursor: "pointer" }}>
          <input
            type="checkbox"
            checked={showTrivialCutEdges}
            onChange={(e) => setShowTrivialCutEdges(e.target.checked)}
          />
          Show trivial dead-end cut-edges (smaller side &lt; 3 nodes)
        </label>

        {top5CutEdges.length > 0 && (
          <div style={{ marginTop: "8px" }}>
            <div style={{ fontWeight: 600, marginBottom: "4px" }}>Top-5 Cut-Edges (QuickSelect):</div>
            <ul style={{ margin: 0, paddingLeft: "16px" }}>
              {top5CutEdges.map((c) => {
                const e = edgeById.get(c.edgeId);
                return (
                  <li key={c.edgeId}>
                    {e?.name || e?.roadClass || c.edgeId} ({c.edgeId}) — isolates {c.smallerSideSize} nodes
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>

      <div style={{ padding: "10px", background: "#f1f5f9", borderRadius: "8px", fontSize: "12px", color: "#334155" }}>
        <strong>Floyd-Warshall All-Pairs:</strong>{" "}
        {routingGraph.nodeCount > FLOYD_MAX_NODES
          ? `Disabled on Pune (${routingGraph.nodeCount} nodes > ${FLOYD_MAX_NODES} cap) to avoid blocking the browser with O(V³) work.`
          : "Available."}
      </div>
    </div>
  );
}
