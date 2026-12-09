import { useEffect, useMemo, useState } from "react";
import { nodesInRadius } from "../core/flow/zones.js";
import { edmondsKarpZoneFlow } from "../core/flow/edmondsKarp.js";

export default function CapacityTab({ baseGraph, baselineRouting, routingGraph, onMinCutEdgesChange }) {
  const landmarks = baseGraph.landmarks ?? [];
  const [zoneAIdx, setZoneAIdx] = useState(0);
  const [zoneBIdx, setZoneBIdx] = useState(Math.min(2, landmarks.length - 1));
  const [radiusM, setRadiusM] = useState(350);

  const zoneANodes = useMemo(() => {
    const lm = landmarks[zoneAIdx];
    return lm ? nodesInRadius(baseGraph.nodes, lm, radiusM) : [];
  }, [landmarks, zoneAIdx, baseGraph.nodes, radiusM]);

  const zoneBNodes = useMemo(() => {
    const lm = landmarks[zoneBIdx];
    return lm ? nodesInRadius(baseGraph.nodes, lm, radiusM) : [];
  }, [landmarks, zoneBIdx, baseGraph.nodes, radiusM]);

  const flowBaseline = useMemo(
    () => edmondsKarpZoneFlow(baselineRouting, zoneANodes, zoneBNodes),
    [baselineRouting, zoneANodes, zoneBNodes]
  );

  const flowCurrent = useMemo(
    () => edmondsKarpZoneFlow(routingGraph, zoneANodes, zoneBNodes),
    [routingGraph, zoneANodes, zoneBNodes]
  );

  useEffect(() => {
    if (onMinCutEdgesChange) {
      onMinCutEdgesChange(new Set(flowCurrent.minCutEdgeIds));
    }
  }, [flowCurrent.minCutEdgeIds, onMinCutEdgesChange]);

  const edgeById = useMemo(
    () => new Map(baseGraph.edges.map((e) => [e.id, e])),
    [baseGraph.edges]
  );

  const dropPct =
    flowBaseline.maxFlowVph > 0
      ? ((flowBaseline.maxFlowVph - flowCurrent.maxFlowVph) / flowBaseline.maxFlowVph) * 100
      : 0;

  return (
    <div>
      <h2 style={{ marginTop: 0, fontSize: "18px" }}>Network Capacity (Max-Flow / Min-Cut)</h2>
      <p style={{ fontSize: "11px", color: "#64748b", marginTop: 0 }}>
        Edmonds-Karp O(V·E²). Capacities are class-table assumptions scaled by 1 / multiplier under congestion; closed roads have 0 capacity.
      </p>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", marginBottom: "10px" }}>
        <div>
          <label style={{ display: "block", fontSize: "12px", marginBottom: "4px" }}>
            Zone A ({zoneANodes.length} nodes)
          </label>
          <select
            value={zoneAIdx}
            onChange={(e) => setZoneAIdx(Number(e.target.value))}
            style={{ width: "100%", padding: "6px", borderRadius: "6px" }}
          >
            {landmarks.map((l, idx) => (
              <option key={`za-${l.name}`} value={idx}>
                {l.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label style={{ display: "block", fontSize: "12px", marginBottom: "4px" }}>
            Zone B ({zoneBNodes.length} nodes)
          </label>
          <select
            value={zoneBIdx}
            onChange={(e) => setZoneBIdx(Number(e.target.value))}
            style={{ width: "100%", padding: "6px", borderRadius: "6px" }}
          >
            {landmarks.map((l, idx) => (
              <option key={`zb-${l.name}`} value={idx}>
                {l.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div style={{ marginBottom: "12px", fontSize: "12px" }}>
        <label style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span>Zone Radius:</span>
          <input
            type="range"
            min="150"
            max="800"
            step="50"
            value={radiusM}
            onChange={(e) => setRadiusM(Number(e.target.value))}
          />
          <strong>{radiusM} m</strong>
        </label>
      </div>

      <div style={{ padding: "10px", background: "#fff", borderRadius: "8px", border: "1px solid #e2e8f0", fontSize: "12px", marginBottom: "12px" }}>
        <div><strong>Free-flow Max-Flow:</strong> {flowBaseline.maxFlowVph.toLocaleString()} vph</div>
        <div><strong>Current Scenario Max-Flow:</strong> {flowCurrent.maxFlowVph.toLocaleString()} vph</div>
        <div><strong>Capacity Change:</strong> {dropPct > 0 ? `-${dropPct.toFixed(1)}%` : "0.0%"}</div>
        <div><strong>Augmentations:</strong> {flowCurrent.augmentations}</div>
        <div><strong>Min-Cut Verification:</strong> {flowCurrent.minCutCapacityVph.toLocaleString()} vph ({flowCurrent.minCutCapacityVph === flowCurrent.maxFlowVph ? "Matches Max-Flow" : "Mismatch"})</div>
      </div>

      <div style={{ padding: "10px", background: "#fff", borderRadius: "8px", border: "1px solid #e2e8f0", fontSize: "12px" }}>
        <div style={{ fontWeight: 700, marginBottom: "4px" }}>
          Min-Cut Bottleneck Roads ({flowCurrent.minCutEdgeIds.length})
        </div>
        <ul style={{ margin: 0, paddingLeft: "16px", maxHeight: "140px", overflowY: "auto" }}>
          {flowCurrent.minCutEdgeIds.slice(0, 12).map((eid) => {
            const e = edgeById.get(eid);
            return (
              <li key={eid}>
                {e?.name || e?.roadClass || eid} ({eid}) — {e?.capacityVph} vph
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
