import { useMemo, useState } from "react";
import puneGraphRaw from "../data/pune/graph.json";
import scenarios from "../data/pune/scenarios.json";
import { validateGraph } from "../core/graph/graphModel.js";
import { deriveRoutingGraph, toLegacyAdjacency } from "../core/graph/routingGraph.js";
import { makeHaversineHeuristic } from "../core/routing/haversineHeuristic.js";
import { getTrafficState } from "../core/traffic/providers/simulated.js";
import { dijkstra } from "../algorithms/dijkstra.js";
import { astar } from "../algorithms/astar.js";
import { bfs } from "../algorithms/bfs.js";
import MapView from "./MapView.jsx";
import AnalysisTab from "./AnalysisTab.jsx";
import EmergencyTab from "./EmergencyTab.jsx";
import PlannerTab from "./PlannerTab.jsx";
import CapacityTab from "./CapacityTab.jsx";

const puneGraph = validateGraph(puneGraphRaw);

const ALGO_META = {
  bfs: { label: "BFS", objective: "Min Hops", color: "#8b5cf6" },
  dijkstra: { label: "Dijkstra", objective: "Min Time", color: "#2563eb" },
  astar_hop: { label: "A* (Hop)", objective: "Min Time", color: "#0ea5e9" },
  astar_hav: { label: "A* (Haversine)", objective: "Min Time", color: "#ec4899" }
};

function computePathStats(path, routingGraph) {
  if (!path || path.length < 2) {
    return { timeSec: path?.length === 1 ? 0 : Infinity, distanceM: 0 };
  }
  const edgeMap = new Map();
  for (const e of routingGraph.undirectedEdges) {
    edgeMap.set(`${e.u}-${e.v}`, e);
    edgeMap.set(`${e.v}-${e.u}`, e);
  }
  let timeSec = 0;
  let distanceM = 0;
  for (let i = 1; i < path.length; i += 1) {
    const e = edgeMap.get(`${Number(path[i - 1])}-${Number(path[i])}`);
    if (!e) return { timeSec: Infinity, distanceM: Infinity };
    timeSec += e.w;
    distanceM += e.lengthM;
  }
  return { timeSec, distanceM };
}

function formatHour(hour) {
  const h = Math.floor(hour);
  const m = Math.round((hour - h) * 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export default function PuneView() {
  const landmarks = puneGraph.landmarks ?? [];
  const [srcNode, setSrcNode] = useState(landmarks[0]?.nodeId ?? 0);
  const [dstNode, setDstNode] = useState(landmarks[1]?.nodeId ?? 1);
  const [incidentNode, setIncidentNode] = useState(landmarks[1]?.nodeId ?? 1);
  const [clickTarget, setClickTarget] = useState("src");
  const [algo, setAlgo] = useState("astar_hav");
  const [srcQuery, setSrcQuery] = useState("");
  const [dstQuery, setDstQuery] = useState("");
  const [scenarioId, setScenarioId] = useState(scenarios[0].id);
  const [hour, setHour] = useState(scenarios[0].hour);
  const [activeTab, setActiveTab] = useState("commuter");
  const [comparison, setComparison] = useState(null);
  const [evolution, setEvolution] = useState(null);
  const [showCoverage, setShowCoverage] = useState(false);
  const [coverageDist, setCoverageDist] = useState(null);
  const [emergencyRoute, setEmergencyRoute] = useState([]);
  const [emergencyFacilityNode, setEmergencyFacilityNode] = useState(null);
  const [vehicleCoord, setVehicleCoord] = useState(null);
  const [showMst, setShowMst] = useState(false);
  const [mstEdgeIds, setMstEdgeIds] = useState(new Set());
  const [cutEdgeIds, setCutEdgeIds] = useState(new Set());
  const [minCutEdgeIds, setMinCutEdgeIds] = useState(new Set());

  const activeScenario = useMemo(
    () => scenarios.find((s) => s.id === scenarioId) ?? scenarios[0],
    [scenarioId]
  );

  const trafficState = useMemo(
    () => getTrafficState({ baseGraph: puneGraph, hour, scenario: activeScenario }),
    [hour, activeScenario]
  );

  const baselineRouting = useMemo(() => deriveRoutingGraph(puneGraph), []);
  const baselineLegacy = useMemo(() => toLegacyAdjacency(baselineRouting), [baselineRouting]);

  const routingGraph = useMemo(
    () => deriveRoutingGraph(puneGraph, trafficState),
    [trafficState]
  );
  const legacyGraph = useMemo(() => toLegacyAdjacency(routingGraph), [routingGraph]);

  const filteredSrcLandmarks = useMemo(() => {
    const q = srcQuery.trim().toLowerCase();
    if (!q) return landmarks;
    return landmarks.filter((l) => l.name.toLowerCase().includes(q));
  }, [landmarks, srcQuery]);

  const filteredDstLandmarks = useMemo(() => {
    const q = dstQuery.trim().toLowerCase();
    if (!q) return landmarks;
    return landmarks.filter((l) => l.name.toLowerCase().includes(q));
  }, [landmarks, dstQuery]);

  const handleScenarioChange = (newId) => {
    const sc = scenarios.find((s) => s.id === newId);
    setScenarioId(newId);
    if (sc) setHour(sc.hour);
    setComparison(null);
    setEvolution(null);
  };

  const handleHourChange = (newHour) => {
    setHour(newHour);
    setComparison(null);
    setEvolution(null);
  };

  const handleMapSelect = (nodeId) => {
    if (activeTab === "emergency") {
      setIncidentNode(nodeId);
      setEmergencyRoute([]);
      setEmergencyFacilityNode(null);
      setVehicleCoord(null);
      return;
    }
    if (clickTarget === "src") {
      setSrcNode(nodeId);
      setClickTarget("dst");
    } else {
      setDstNode(nodeId);
      setClickTarget("src");
    }
    setComparison(null);
    setEvolution(null);
  };

  const handleTabChange = (tab) => {
    if (tab === "emergency") {
      setEmergencyRoute([]);
      setEmergencyFacilityNode(null);
      setVehicleCoord(null);
    }
    setActiveTab(tab);
  };

  const runAlgo = (key) => {
    const s = String(srcNode);
    const d = String(dstNode);
    let res;
    if (key === "bfs") res = bfs(legacyGraph, s, d);
    else if (key === "dijkstra") res = dijkstra(legacyGraph, s, d);
    else if (key === "astar_hop") res = astar(legacyGraph, s, d);
    else {
      const heuristic = makeHaversineHeuristic(routingGraph, d);
      res = astar(legacyGraph, s, d, { heuristic });
    }
    const { timeSec, distanceM } = computePathStats(res.path, routingGraph);
    return {
      key,
      ...ALGO_META[key],
      ...res,
      hops: Math.max(0, res.path.length - 1),
      timeSec: res.cost !== undefined ? res.cost : timeSec,
      distanceKm: distanceM / 1000,
      preprocessing: (res.preprocessingNodes ?? 0) + (res.preprocessingEdges ?? 0)
    };
  };

  const handleComputeSingle = () => {
    setEvolution(null);
    setComparison({ rows: [runAlgo(algo)], isCompareAll: false });
  };

  const handleCompareAll = () => {
    setEvolution(null);
    const rows = ["bfs", "dijkstra", "astar_hop", "astar_hav"].map(runAlgo);
    const dij = rows.find((r) => r.key === "dijkstra");
    const hav = rows.find((r) => r.key === "astar_hav");
    const tol = Math.max(1e-9, (dij.timeSec || 0) * 1e-9);
    const costMatch =
      (!Number.isFinite(dij.timeSec) && !Number.isFinite(hav.timeSec)) ||
      Math.abs(dij.timeSec - hav.timeSec) <= tol;
    setComparison({ rows, isCompareAll: true, costMatch });
  };

  const handleRouteEvolution = () => {
    setComparison(null);
    const s = String(srcNode);
    const d = String(dstNode);
    const baseRes = dijkstra(baselineLegacy, s, d);
    const currRes = dijkstra(legacyGraph, s, d);
    const oldUnderCurrent = computePathStats(baseRes.path, routingGraph).timeSec;
    const pctIncrease =
      Number.isFinite(baseRes.cost) && baseRes.cost > 0 && Number.isFinite(currRes.cost)
        ? ((currRes.cost - baseRes.cost) / baseRes.cost) * 100
        : 0;
    const rerouteSaving =
      Number.isFinite(oldUnderCurrent) && Number.isFinite(currRes.cost)
        ? oldUnderCurrent - currRes.cost
        : 0;

    setEvolution({
      basePath: baseRes.path,
      currPath: currRes.path,
      baseCost: baseRes.cost,
      currCost: currRes.cost,
      oldUnderCurrent,
      pctIncrease,
      rerouteSaving
    });
  };

  const mapRoutes = useMemo(() => {
    if (activeTab === "emergency") {
      return emergencyRoute.length >= 2
        ? [{ path: emergencyRoute, color: "#dc2626", label: "Emergency (Facility → Incident)", weight: 6 }]
        : [];
    }
    if (evolution) {
      return [
        { path: evolution.basePath, color: "#94a3b8", label: "Baseline (Free-flow)", weight: 4 },
        { path: evolution.currPath, color: "#2563eb", label: "Current Scenario", weight: 6 }
      ].filter((r) => r.path.length >= 2);
    }
    if (!comparison) return [];
    return comparison.rows
      .filter((r) => r.path.length >= 2)
      .map((r) => ({ path: r.path, color: r.color, label: r.label }));
  }, [activeTab, emergencyRoute, comparison, evolution]);

  return (
    <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: "16px", alignItems: "start" }}>
      <div>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "12px",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "10px 12px",
            marginBottom: "10px",
            background: "#f8fafc",
            borderRadius: "10px",
            border: "1px solid #e2e8f0",
            fontSize: "13px"
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <strong>Scenario:</strong>
            <select
              value={scenarioId}
              onChange={(e) => handleScenarioChange(e.target.value)}
              style={{ padding: "5px 8px", borderRadius: "6px" }}
            >
              {scenarios.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.name}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <strong>Clock:</strong>
            <input
              type="range"
              min="0"
              max="23.5"
              step="0.5"
              value={hour}
              onChange={(e) => handleHourChange(Number(e.target.value))}
            />
            <span style={{ fontFamily: "monospace", fontWeight: 600 }}>{formatHour(hour)}</span>
          </div>

          <span style={{ fontSize: "11px", color: "#475569" }}>{trafficState.label}</span>
        </div>

        <MapView
          baseGraph={puneGraph}
          multipliers={trafficState.multipliers}
          closedEdges={trafficState.closed}
          sourceNodeId={activeTab === "emergency" ? emergencyFacilityNode : srcNode}
          destNodeId={activeTab === "emergency" ? incidentNode : dstNode}
          sourceLabel={activeTab === "emergency" ? "Nearest Facility" : "Source"}
          destLabel={activeTab === "emergency" ? "Incident" : "Destination"}
          routes={mapRoutes}
          coverageDist={coverageDist}
          showCoverage={activeTab === "emergency" && showCoverage}
          showMst={activeTab === "planner" && showMst}
          mstEdgeIds={mstEdgeIds}
          cutEdgeIds={activeTab === "planner" ? cutEdgeIds : null}
          minCutEdgeIds={activeTab === "capacity" ? minCutEdgeIds : null}
          facilities={activeTab === "emergency" ? puneGraph.facilities : null}
          vehicleCoord={activeTab === "emergency" ? vehicleCoord : null}
          onSelectNode={handleMapSelect}
        />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", marginTop: "8px", gap: "8px" }}>
          <p style={{ fontSize: "12px", color: "#64748b", margin: 0 }}>
            {activeTab === "emergency" ? (
              <>Click map to set the <strong>incident</strong>.</>
            ) : (
              <>Click map to set <strong>{clickTarget === "src" ? "Source" : "Destination"}</strong>.</>
            )}
            Network: {puneGraph.meta.nodeCount} nodes, {puneGraph.meta.edgeCount} edges.
          </p>
          {mapRoutes.length > 0 && (
            <div style={{ display: "flex", gap: "10px", fontSize: "12px" }}>
              {mapRoutes.map((r) => (
                <span key={r.label} style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                  <span style={{ width: "12px", height: "4px", background: r.color, display: "inline-block" }} />
                  {r.label}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div style={{ background: "#f8fafc", padding: "16px", borderRadius: "12px", border: "1px solid #e2e8f0" }}>
        <div style={{ display: "flex", gap: "8px", marginBottom: "12px", borderBottom: "1px solid #e2e8f0", paddingBottom: "8px" }}>
          <button
            onClick={() => handleTabChange("commuter")}
            style={{
              padding: "6px 12px",
              borderRadius: "6px",
              border: "none",
              fontWeight: 600,
              cursor: "pointer",
              background: activeTab === "commuter" ? "#2563eb" : "#e2e8f0",
              color: activeTab === "commuter" ? "#fff" : "#334155"
            }}
          >
            Commuter
          </button>
          <button
            onClick={() => handleTabChange("emergency")}
            style={{
              padding: "6px 12px",
              borderRadius: "6px",
              border: "none",
              fontWeight: 600,
              cursor: "pointer",
              background: activeTab === "emergency" ? "#dc2626" : "#e2e8f0",
              color: activeTab === "emergency" ? "#fff" : "#334155"
            }}
          >
            Emergency
          </button>
          <button
            onClick={() => handleTabChange("planner")}
            style={{
              padding: "6px 12px",
              borderRadius: "6px",
              border: "none",
              fontWeight: 600,
              cursor: "pointer",
              background: activeTab === "planner" ? "#0d9488" : "#e2e8f0",
              color: activeTab === "planner" ? "#fff" : "#334155"
            }}
          >
            Planner
          </button>
          <button
            onClick={() => handleTabChange("capacity")}
            style={{
              padding: "6px 12px",
              borderRadius: "6px",
              border: "none",
              fontWeight: 600,
              cursor: "pointer",
              background: activeTab === "capacity" ? "#7c3aed" : "#e2e8f0",
              color: activeTab === "capacity" ? "#fff" : "#334155"
            }}
          >
            Capacity
          </button>
          <button
            onClick={() => handleTabChange("analysis")}
            style={{
              padding: "6px 12px",
              borderRadius: "6px",
              border: "none",
              fontWeight: 600,
              cursor: "pointer",
              background: activeTab === "analysis" ? "#2563eb" : "#e2e8f0",
              color: activeTab === "analysis" ? "#fff" : "#334155"
            }}
          >
            Analysis
          </button>
        </div>

        {activeTab === "analysis" ? (
          <AnalysisTab
            routingGraph={routingGraph}
            scenarioName={activeScenario.name}
            hour={formatHour(hour)}
          />
        ) : activeTab === "emergency" ? (
          <EmergencyTab
            key={`${scenarioId}-${hour}-${incidentNode}`}
            baseGraph={puneGraph}
            routingGraph={routingGraph}
            incidentNodeId={incidentNode}
            showCoverage={showCoverage}
            onToggleCoverage={setShowCoverage}
            onCoverageDistChange={setCoverageDist}
            onEmergencyRouteChange={(path, facNode) => {
              setEmergencyRoute(path);
              setEmergencyFacilityNode(facNode ?? null);
            }}
            onVehicleCoordChange={setVehicleCoord}
          />
        ) : activeTab === "planner" ? (
          <PlannerTab
            baseGraph={puneGraph}
            routingGraph={routingGraph}
            showMst={showMst}
            onToggleMst={setShowMst}
            onMstEdgesChange={setMstEdgeIds}
            onHighlightEdgesChange={setCutEdgeIds}
          />
        ) : activeTab === "capacity" ? (
          <CapacityTab
            baseGraph={puneGraph}
            baselineRouting={baselineRouting}
            routingGraph={routingGraph}
            onMinCutEdgesChange={setMinCutEdgeIds}
          />
        ) : (
          <>
        <h2 style={{ marginTop: 0, fontSize: "18px" }}>Commuter Route Finder</h2>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", marginBottom: "10px" }}>
          <div>
            <label style={{ display: "block", fontSize: "12px", marginBottom: "4px" }}>
              Source (Node {srcNode})
            </label>
            <input
              type="text"
              value={srcQuery}
              onChange={(e) => {
                const q = e.target.value;
                setSrcQuery(q);
                const match = landmarks.find((l) => l.name.toLowerCase().includes(q.trim().toLowerCase()));
                if (match) {
                  setSrcNode(match.nodeId);
                  setComparison(null);
                  setEvolution(null);
                }
              }}
              placeholder="Search source..."
              style={{ width: "100%", padding: "6px", marginBottom: "4px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "12px" }}
            />
            <select
              value={srcNode}
              onChange={(e) => {
                setSrcNode(Number(e.target.value));
                setComparison(null);
                setEvolution(null);
              }}
              style={{ width: "100%", padding: "7px", borderRadius: "6px" }}
            >
              {filteredSrcLandmarks.map((l) => (
                <option key={`src-${l.name}`} value={l.nodeId}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ display: "block", fontSize: "12px", marginBottom: "4px" }}>
              Destination (Node {dstNode})
            </label>
            <input
              type="text"
              value={dstQuery}
              onChange={(e) => {
                const q = e.target.value;
                setDstQuery(q);
                const match = landmarks.find((l) => l.name.toLowerCase().includes(q.trim().toLowerCase()));
                if (match) {
                  setDstNode(match.nodeId);
                  setComparison(null);
                  setEvolution(null);
                }
              }}
              placeholder="Search destination..."
              style={{ width: "100%", padding: "6px", marginBottom: "4px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "12px" }}
            />
            <select
              value={dstNode}
              onChange={(e) => {
                setDstNode(Number(e.target.value));
                setComparison(null);
                setEvolution(null);
              }}
              style={{ width: "100%", padding: "7px", borderRadius: "6px" }}
            >
              {filteredDstLandmarks.map((l) => (
                <option key={`dst-${l.name}`} value={l.nodeId}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label style={{ display: "block", fontSize: "13px", marginBottom: "4px" }}>
          Algorithm
        </label>
        <select
          value={algo}
          onChange={(e) => setAlgo(e.target.value)}
          style={{ width: "100%", padding: "8px", marginBottom: "10px", borderRadius: "6px" }}
        >
          <option value="astar_hav">A* (Haversine Heuristic)</option>
          <option value="dijkstra">Dijkstra (Travel Time)</option>
          <option value="astar_hop">A* (Hop Heuristic)</option>
          <option value="bfs">BFS (Min Hops)</option>
        </select>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "6px" }}>
          <button
            onClick={handleComputeSingle}
            style={{
              padding: "9px 6px",
              background: "#2563eb",
              color: "#fff",
              border: "none",
              borderRadius: "8px",
              fontWeight: 600,
              fontSize: "12px",
              cursor: "pointer"
            }}
          >
            Find Route
          </button>
          <button
            onClick={handleCompareAll}
            style={{
              padding: "9px 6px",
              background: "#0f172a",
              color: "#fff",
              border: "none",
              borderRadius: "8px",
              fontWeight: 600,
              fontSize: "12px",
              cursor: "pointer"
            }}
          >
            Compare All 4
          </button>
          <button
            onClick={handleRouteEvolution}
            style={{
              padding: "9px 6px",
              background: "#0d9488",
              color: "#fff",
              border: "none",
              borderRadius: "8px",
              fontWeight: 600,
              fontSize: "12px",
              cursor: "pointer"
            }}
          >
            Route Evolution
          </button>
        </div>

        {evolution && (
          <div style={{ marginTop: "14px", padding: "12px", background: "#fff", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13px" }}>
            <div style={{ fontWeight: 700, marginBottom: "4px" }}>Route Evolution (Baseline vs Current)</div>
            <p style={{ fontSize: "11px", color: "#64748b", marginTop: 0, marginBottom: "8px" }}>
              Compares your free-flow Dijkstra route against the current traffic scenario, showing how much slower the old route becomes and how much time rerouting saves.
            </p>
            <div>Baseline (free-flow): <strong>{evolution.baseCost.toFixed(1)} s</strong></div>
            <div>
              Old route under current traffic:{" "}
              <strong>
                {Number.isFinite(evolution.oldUnderCurrent) ? `${evolution.oldUnderCurrent.toFixed(1)} s` : "Blocked (∞)"}
              </strong>
            </div>
            <div>
              New best route:{" "}
              <strong>
                {Number.isFinite(evolution.currCost) ? `${evolution.currCost.toFixed(1)} s` : "Unreachable"}
              </strong>
            </div>
            <div>
              Cost increase vs baseline: <strong>+{evolution.pctIncrease.toFixed(1)}%</strong>
            </div>
            <div>
              Saving from rerouting:{" "}
              <strong>
                {Number.isFinite(evolution.rerouteSaving) ? `${evolution.rerouteSaving.toFixed(1)} s` : "Avoids closure"}
              </strong>
            </div>
          </div>
        )}

        {comparison && (
          <div style={{ marginTop: "14px" }}>
            {comparison.isCompareAll && (
              <div
                style={{
                  padding: "8px 10px",
                  marginBottom: "10px",
                  borderRadius: "8px",
                  fontSize: "13px",
                  fontWeight: 600,
                  background: comparison.costMatch ? "#dcfce7" : "#fee2e2",
                  color: comparison.costMatch ? "#166534" : "#991b1b"
                }}
              >
                {comparison.costMatch
                  ? "PASS: Dijkstra cost equals A* (Haversine) cost within 1e-9"
                  : "FAIL: Dijkstra cost differs from A* (Haversine) cost!"}
              </div>
            )}
            {comparison.isCompareAll && (
              <p style={{ fontSize: "11px", color: "#64748b", marginTop: 0, marginBottom: "8px" }}>
                Dijkstra, A* (Hop), and A* (Haversine) all find the same optimal travel-time route; they differ in work done (Expanded / Examined). BFS minimizes hops instead of time.
              </p>
            )}

            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px", background: "#fff" }}>
                <thead>
                  <tr style={{ background: "#f1f5f9", textAlign: "left" }}>
                    <th style={{ padding: "6px" }}>Algo</th>
                    <th style={{ padding: "6px" }}>Hops</th>
                    <th style={{ padding: "6px" }}>Time (s)</th>
                    <th style={{ padding: "6px" }}>Dist (km)</th>
                    <th style={{ padding: "6px" }}>Expanded</th>
                    <th style={{ padding: "6px" }}>Examined</th>
                    <th style={{ padding: "6px" }}>Preproc</th>
                  </tr>
                </thead>
                <tbody>
                  {comparison.rows.map((r) => (
                    <tr key={r.key} style={{ borderTop: "1px solid #e2e8f0" }}>
                      <td style={{ padding: "6px", fontWeight: 600, color: r.color }}>{r.label}</td>
                      <td style={{ padding: "6px" }}>{r.hops}</td>
                      <td style={{ padding: "6px" }}>
                        {Number.isFinite(r.timeSec) ? r.timeSec.toFixed(1) : "∞"}
                      </td>
                      <td style={{ padding: "6px" }}>{r.distanceKm.toFixed(2)}</td>
                      <td style={{ padding: "6px" }}>{r.expandedNodes}</td>
                      <td style={{ padding: "6px" }}>{r.examinedEdges}</td>
                      <td style={{ padding: "6px" }}>{r.preprocessing}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
          </>
        )}
      </div>
    </div>
  );
}
