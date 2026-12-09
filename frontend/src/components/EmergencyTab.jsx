import { useEffect, useMemo, useRef, useState } from "react";
import { multiSourceDijkstra, reconstructMultiSourcePath } from "../core/routing/multiSourceDijkstra.js";
import { haversineM } from "../core/geo.js";
import { dijkstra } from "../algorithms/dijkstra.js";
import { toLegacyAdjacency, deriveRoutingGraph } from "../core/graph/routingGraph.js";
import { initTrip, stepTrip, applyTripEvent } from "../core/traffic/tripSim.js";

function computeBandCounts(dist) {
  const n = dist.length;
  const counts = { le3: 0, b3_5: 0, b5_8: 0, gt8: 0, unreachable: 0 };
  for (let i = 0; i < n; i += 1) {
    const s = dist[i];
    if (!Number.isFinite(s)) counts.unreachable += 1;
    else if (s <= 180) counts.le3 += 1;
    else if (s <= 300) counts.b3_5 += 1;
    else if (s <= 480) counts.b5_8 += 1;
    else counts.gt8 += 1;
  }
  return counts;
}

export default function EmergencyTab({
  baseGraph,
  routingGraph,
  incidentNodeId,
  showCoverage,
  onToggleCoverage,
  onCoverageDistChange,
  onEmergencyRouteChange,
  onVehicleCoordChange
}) {
  const [facilityType, setFacilityType] = useState("hospital");
  const [trip, setTrip] = useState(null);
  const [tripRunning, setTripRunning] = useState(false);
  const timerRef = useRef(null);

  const facilities = useMemo(
    () => (baseGraph.facilities ?? []).filter((f) => f.type === facilityType),
    [baseGraph.facilities, facilityType]
  );

  const msResult = useMemo(
    () => multiSourceDijkstra(routingGraph, facilities),
    [routingGraph, facilities]
  );

  useEffect(() => {
    onCoverageDistChange(msResult.dist);
  }, [msResult.dist, onCoverageDistChange]);

  const bandCounts = useMemo(() => computeBandCounts(msResult.dist), [msResult.dist]);

  const nearestAnalysis = useMemo(() => {
    if (incidentNodeId === null || incidentNodeId === undefined || facilities.length === 0) {
      return null;
    }

    const incCoord = baseGraph.nodes[incidentNodeId];
    const roadIdx = msResult.nearestFacilityIdx[incidentNodeId];
    let roadFac = roadIdx >= 0 ? facilities[roadIdx] : null;
    if (roadFac) {
      const sameNodeFacilities = facilities.filter((facility) => facility.nodeId === roadFac.nodeId);
      if (sameNodeFacilities.length > 1) {
        roadFac = sameNodeFacilities.reduce((best, facility) => {
          const bestDistance = haversineM(incCoord, { lat: best.lat, lng: best.lng });
          const facilityDistance = haversineM(incCoord, { lat: facility.lat, lng: facility.lng });
          return facilityDistance < bestDistance ? facility : best;
        });
      }
    }
    const roadEtaSec = msResult.dist[incidentNodeId];
    const roadPath = roadFac ? reconstructMultiSourcePath(msResult.parent, incidentNodeId) : [];

    // Nearest by straight-line distance
    let slFac = null;
    let slDistM = Infinity;
    for (const f of facilities) {
      const d = haversineM(incCoord, { lat: f.lat, lng: f.lng });
      if (d < slDistM) {
        slDistM = d;
        slFac = f;
      }
    }

    let slEtaSec = Infinity;
    if (slFac) {
      const legacy = toLegacyAdjacency(routingGraph);
      slEtaSec = dijkstra(legacy, String(slFac.nodeId), String(incidentNodeId)).cost;
    }

    const differs = roadFac && slFac && roadFac.nodeId !== slFac.nodeId;

    return { roadFac, roadEtaSec, roadPath, slFac, slDistM, slEtaSec, differs };
  }, [incidentNodeId, facilities, baseGraph.nodes, msResult, routingGraph]);

  useEffect(() => {
    if (trip && trip.path.length >= 2) {
      onEmergencyRouteChange(trip.path, nearestAnalysis?.roadFac?.nodeId ?? trip.path[0]);
    } else if (nearestAnalysis?.roadPath?.length >= 2) {
      onEmergencyRouteChange(nearestAnalysis.roadPath, nearestAnalysis.roadFac?.nodeId ?? null);
    } else {
      onEmergencyRouteChange([], nearestAnalysis?.roadFac?.nodeId ?? null);
    }
  }, [trip, nearestAnalysis, onEmergencyRouteChange]);

  useEffect(() => {
    if (!onVehicleCoordChange) return;
    if (!trip || trip.path.length < 2) {
      onVehicleCoordChange(null);
      return;
    }
    if (trip.status === "arrived") {
      const last = baseGraph.nodes[trip.path[trip.path.length - 1]];
      onVehicleCoordChange(last ? { lat: last.lat, lng: last.lng } : null);
      return;
    }
    const u = trip.path[trip.edgeIndex];
    const v = trip.path[trip.edgeIndex + 1];
    const nu = baseGraph.nodes[u];
    const nv = baseGraph.nodes[v];
    if (!nu || !nv) {
      onVehicleCoordChange(null);
      return;
    }
    const arc = (routingGraph.adj[u] ?? []).find((a) => a.to === v);
    const w = arc ? arc.w : 1;
    const t = Math.min(1, Math.max(0, w > 0 ? trip.elapsedOnEdge / w : 0));
    onVehicleCoordChange({
      lat: nu.lat + (nv.lat - nu.lat) * t,
      lng: nu.lng + (nv.lng - nu.lng) * t
    });
  }, [trip, baseGraph.nodes, routingGraph.adj, onVehicleCoordChange]);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!tripRunning) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }
    timerRef.current = setInterval(() => {
      setTrip((prev) => {
        if (!prev || prev.status !== "running") {
          setTripRunning(false);
          return prev;
        }
        const next = stepTrip(prev, 5, routingGraph);
        if (next.status !== "running") setTripRunning(false);
        return next;
      });
    }, 300);
    return () => clearInterval(timerRef.current);
  }, [tripRunning, routingGraph]);

  const handleStartTrip = () => {
    if (!nearestAnalysis?.roadPath?.length) return;
    if (!trip) {
      setTrip(
        initTrip({
          path: nearestAnalysis.roadPath,
          routingGraph,
          dstNode: incidentNodeId
        })
      );
    }
    setTripRunning(true);
  };

  const handleFacilityTypeChange = (nextType) => {
    setFacilityType(nextType);
    setTrip(null);
    setTripRunning(false);
  };

  const handleInjectClosure = () => {
    if (!trip || trip.status !== "running" || trip.edgeIndex + 1 >= trip.path.length) return;
    const u = trip.path[trip.edgeIndex];
    const v = trip.path[trip.edgeIndex + 1];
    const edge = baseGraph.edges.find(
      (e) => (e.u === u && e.v === v) || (e.u === v && e.v === u)
    );
    if (!edge) return;
    const closedRouting = deriveRoutingGraph(baseGraph, { closed: new Set([edge.id]) });
    setTrip((prev) => applyTripEvent(prev, closedRouting, { hysteresisPct: 10 }));
  };

  const totalNodes = baseGraph.nodes.length || 1;
  const labelType = facilityType === "hospital" ? "hospital" : "fire station";

  return (
    <div>
      <h2 style={{ marginTop: 0, fontSize: "18px" }}>Emergency Response</h2>
      <p style={{ fontSize: "11px", color: "#64748b", marginTop: 0 }}>
        Roads are treated as undirected and traffic is simulated. Shows nearest mapped {labelType} only (no emergency-care capability claimed).
      </p>

      <div style={{ display: "flex", gap: "8px", alignItems: "center", marginBottom: "12px" }}>
        <label style={{ fontSize: "13px", fontWeight: 600 }}>Facility:</label>
        <select
          value={facilityType}
          onChange={(e) => handleFacilityTypeChange(e.target.value)}
          style={{ flex: 1, padding: "6px 8px", borderRadius: "6px" }}
        >
          <option value="hospital">Hospitals ({baseGraph.facilities.filter((f) => f.type === "hospital").length})</option>
          <option value="fire_station">Fire Stations ({baseGraph.facilities.filter((f) => f.type === "fire_station").length})</option>
        </select>
      </div>

      {nearestAnalysis && (
        <div style={{ padding: "10px", background: "#fff", borderRadius: "8px", border: "1px solid #e2e8f0", fontSize: "12px", marginBottom: "12px" }}>
          <div style={{ fontWeight: 700, marginBottom: "4px" }}>
            Incident at Node {incidentNodeId} (Facility → Incident)
          </div>
          <div>
            <strong>Nearest mapped {labelType} (road time):</strong>{" "}
            {nearestAnalysis.roadFac ? `${nearestAnalysis.roadFac.name} (${(nearestAnalysis.roadEtaSec / 60).toFixed(2)} min)` : "Unreachable"}
          </div>
          <div>
            <strong>Nearest mapped {labelType} (straight-line):</strong>{" "}
            {nearestAnalysis.slFac
              ? `${nearestAnalysis.slFac.name} (${Math.round(nearestAnalysis.slDistM)} m, road ETA ${(nearestAnalysis.slEtaSec / 60).toFixed(2)} min)`
              : "None"}
          </div>
          {nearestAnalysis.differs && (
            <div style={{ marginTop: "6px", padding: "6px", background: "#fef3c7", color: "#92400e", borderRadius: "6px", fontWeight: 600 }}>
              Mismatch: straight-line nearest differs from road-time nearest!
            </div>
          )}
        </div>
      )}

      <div style={{ padding: "10px", background: "#fff", borderRadius: "8px", border: "1px solid #e2e8f0", fontSize: "12px", marginBottom: "12px" }}>
        <label style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 700, cursor: "pointer" }}>
          <input type="checkbox" checked={showCoverage} onChange={(e) => onToggleCoverage(e.target.checked)} />
          Show Node Coverage Map
        </label>
        <div style={{ marginTop: "6px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "4px" }}>
          <span>🟢 ≤3 min: {((bandCounts.le3 / totalNodes) * 100).toFixed(1)}%</span>
          <span>🟡 3–5 min: {((bandCounts.b3_5 / totalNodes) * 100).toFixed(1)}%</span>
          <span>🟠 5–8 min: {((bandCounts.b5_8 / totalNodes) * 100).toFixed(1)}%</span>
          <span>🔴 &gt;8 min: {((bandCounts.gt8 / totalNodes) * 100).toFixed(1)}%</span>
          <span>⚫ Unreachable: {((bandCounts.unreachable / totalNodes) * 100).toFixed(1)}%</span>
        </div>
        <div style={{ fontSize: "11px", color: "#64748b", marginTop: "4px" }}>
          Node coverage (% of graph nodes), not population coverage.
        </div>
      </div>

      <div style={{ padding: "10px", background: "#fff", borderRadius: "8px", border: "1px solid #e2e8f0", fontSize: "12px" }}>
        <div style={{ fontWeight: 700, marginBottom: "6px" }}>Trip Simulation (Deterministic)</div>
        <div style={{ display: "flex", gap: "6px", marginBottom: "8px" }}>
          <button onClick={handleStartTrip} disabled={!nearestAnalysis?.roadPath?.length || tripRunning} style={{ flex: 1, padding: "6px", borderRadius: "6px", border: "none", background: "#2563eb", color: "#fff", cursor: "pointer" }}>
            Start
          </button>
          <button onClick={() => setTripRunning(false)} disabled={!tripRunning} style={{ flex: 1, padding: "6px", borderRadius: "6px", border: "none", background: "#64748b", color: "#fff", cursor: "pointer" }}>
            Pause
          </button>
          <button onClick={() => { setTripRunning(false); setTrip(null); }} style={{ flex: 1, padding: "6px", borderRadius: "6px", border: "none", background: "#e2e8f0", color: "#0f172a", cursor: "pointer" }}>
            Reset
          </button>
        </div>
        {trip && (
          <div>
            <button onClick={handleInjectClosure} disabled={trip.status !== "running"} style={{ width: "100%", padding: "6px", marginBottom: "6px", borderRadius: "6px", border: "1px solid #ef4444", background: "#fee2e2", color: "#991b1b", cursor: "pointer", fontWeight: 600 }}>
              Close Current Edge (Mid-Trip Event)
            </button>
            <div><strong>Status:</strong> {trip.status} · Elapsed: {trip.totalElapsed.toFixed(1)} s</div>
            <div><strong>Original ETA:</strong> {trip.originalEta.toFixed(1)} s</div>
            <div><strong>New ETA:</strong> {Number.isFinite(trip.currentEta) ? `${trip.currentEta.toFixed(1)} s` : "Blocked (∞)"}</div>
            <div><strong>Route changed:</strong> {trip.rerouted ? "Yes (rerouted)" : "No"}</div>
            {trip.status === "arrived" && (
              <div style={{ marginTop: "6px", padding: "6px", background: "#dcfce7", color: "#166534", borderRadius: "6px", fontWeight: 600 }}>
                Simulation complete: Arrived at incident in {trip.totalElapsed.toFixed(1)} s (Original ETA: {trip.originalEta.toFixed(1)} s, Rerouted: {trip.rerouted ? "Yes" : "No"}).
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
