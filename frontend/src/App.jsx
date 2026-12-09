import { useState } from "react";
import { graph } from "./graph/graphData";
import { bfs } from "./algorithms/bfs";
import { dijkstra } from "./algorithms/dijkstra";
import { astar } from "./algorithms/astar";
import { compareRoutes } from "./algorithms/compareRoutes";
import { prim } from "./algorithms/prim";
import {
  floydWarshall,
  reconstructFloydWarshallPath
} from "./algorithms/floydWarshall";
import GraphVisualization from "./components/GraphVisualization";
import PuneView from "./components/PuneView";
import {
  applyTraffic,
  getEffectiveWeight,
  getRoadConstraint,
  getRoadId
} from "./utils/applyTraffic";

const roads = Object.entries(graph).flatMap(([node, neighbors]) =>
  neighbors
    .filter((neighbor) => node < neighbor.node)
    .map((neighbor) => ({
      id: getRoadId(node, neighbor.node),
      start: node,
      end: neighbor.node
    }))
);

const complexityRows = [
  {
    algorithm: "BFS",
    purpose: "Fewest road segments",
    time: "O(V² + E)",
    space: "O(V²)"
  },
  {
    algorithm: "Dijkstra",
    purpose: "Minimum-cost single-pair route",
    time: "O(V² log V + E)",
    space: "O(V)"
  },
  {
    algorithm: "A*",
    purpose: "Heuristic minimum-cost single-pair route",
    time: "O(V² + E)",
    space: "O(V + E)"
  },
  {
    algorithm: "Floyd-Warshall",
    purpose: "Minimum costs between all pairs",
    time: "O(V³)",
    space: "O(V²)"
  }
];

function App() {
  const [dataset, setDataset] = useState("pune");
  const [source, setSource] = useState("A");
  const [destination, setDestination] = useState("D");
  const [route, setRoute] = useState([]);
  const [algorithm, setAlgorithm] = useState("BFS");
  const [trafficConstraints, setTrafficConstraints] = useState({});
  const [cost, setCost] = useState(null);
  const [comparison, setComparison] = useState(null);
  const [allPairs, setAllPairs] = useState(null);
  const [mstResult, setMstResult] = useState(null);

  const routingGraph = applyTraffic(graph, trafficConstraints);
  const constrainedRoadCount = Object.keys(trafficConstraints).length;
  const allPairsPath = allPairs
    ? reconstructFloydWarshallPath(allPairs, source, destination)
    : [];

  const closedRoadCount = roads.filter(
    (r) => trafficConstraints[r.id]?.availability === "Closed"
  ).length;

  const congestedRoadCount = roads.filter(
    (r) =>
      trafficConstraints[r.id]?.availability !== "Closed" &&
      ["Medium", "Heavy"].includes(trafficConstraints[r.id]?.congestion)
  ).length;

  const clearResults = () => {
    setComparison(null);
    setRoute([]);
    setCost(null);
    setAllPairs(null);
  };

  const resetConstraints = () => {
    clearResults();
    setMstResult(null);
    setTrafficConstraints({});
  };

  const updateRoadConstraint = (roadId, updates) => {
    clearResults();
    setMstResult(null);
    setTrafficConstraints((curr) => {
      const next = { ...getRoadConstraint(curr, roadId), ...updates };
      if (next.availability === "Open") next.reason = "";
      const result = { ...curr };
      if (next.availability === "Open" && next.congestion === "Normal") {
        delete result[roadId];
      } else {
        result[roadId] = next;
      }
      return result;
    });
  };

  const findRoute = () => {
    if (algorithm === "BFS") {
      const r = bfs(routingGraph, source, destination);
      setRoute(r.path);
      setCost(r.path.length > 0 ? "Based on hop count" : "No route found");
    } else if (algorithm === "Dijkstra") {
      const r = dijkstra(routingGraph, source, destination);
      setRoute(r.path);
      setCost(Number.isFinite(r.cost) ? r.cost : "No route found");
    } else if (algorithm === "A*") {
      const r = astar(routingGraph, source, destination);
      setRoute(r.path);
      setCost(Number.isFinite(r.cost) ? r.cost : "No route found");
    }
  };

  const findComparison = () => {
    setComparison(compareRoutes(routingGraph, source, destination));
  };

  const calculateAllPairs = () => {
    setAllPairs(floydWarshall(routingGraph));
  };

  const calculateMst = () => {
    setMstResult(prim(routingGraph));
  };

  if (dataset === "pune") {
    return (
      <div className="app-container">
        <header className="app-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
          <div className="header-brand">
            <h1 className="brand-title">Pune Urban Traffic Intelligence System</h1>
            <p className="brand-subtitle">Graph-based decision-support platform (OSM data, offline-first)</p>
          </div>
          <div>
            <label style={{ fontSize: "13px", marginRight: "8px" }}>Dataset:</label>
            <select value={dataset} onChange={(e) => setDataset(e.target.value)} style={{ padding: "6px 10px", borderRadius: "6px" }}>
              <option value="pune">Pune core network (Leaflet)</option>
              <option value="demo">Educational demo graph (SVG)</option>
            </select>
          </div>
        </header>
        <main style={{ padding: "16px 24px" }}>
          <PuneView />
        </main>
      </div>
    );
  }

  return (
    <div className="app-container">

      {/* Header */}
      <header className="app-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
        <div className="header-brand">
          <h1 className="brand-title">Route Simulator</h1>
          <p className="brand-subtitle">
            Educational demo graph
          </p>
        </div>
        <div>
          <label style={{ fontSize: "13px", marginRight: "8px" }}>Dataset:</label>
          <select value={dataset} onChange={(e) => setDataset(e.target.value)} style={{ padding: "6px 10px", borderRadius: "6px" }}>
            <option value="pune">Pune core network (Leaflet)</option>
            <option value="demo">Educational demo graph (SVG)</option>
          </select>
        </div>
      </header>
        <div className="header-meta">
          <span className="meta-tag">Undirected Weighted Graph</span>
          <span className="meta-tag">{Object.keys(graph).length} Nodes · {roads.length} Edges</span>
        </div>

      {/* Control Panel */}
      <section className="card" aria-label="Route Configuration">
        <div className="card-header">
          <div className="card-title-row">
            <span className="section-tag">Configure</span>
            <h2 className="card-title">Route Finder</h2>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            {constrainedRoadCount > 0 && (
              <button
                type="button"
                className="btn btn--ghost"
                onClick={resetConstraints}
              >
                Reset {constrainedRoadCount} constraint{constrainedRoadCount > 1 ? "s" : ""}
              </button>
            )}
            <span className={`tag ${constrainedRoadCount > 0 ? "tag--amber" : "tag--green"}`}>
              {constrainedRoadCount === 0
                ? "All roads clear"
                : `${constrainedRoadCount} active constraint${constrainedRoadCount > 1 ? "s" : ""}`}
            </span>
          </div>
        </div>

        <div className="card-body">
          <div className="controls-grid">
            <div className="field">
              <label htmlFor="select-source" className="field-label">
                <span className="node-dot node-dot--src" />
                Source
              </label>
              <select
                id="select-source"
                className="select-control"
                value={source}
                onChange={(e) => { clearResults(); setSource(e.target.value); }}
              >
                {Object.keys(graph).map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="select-dest" className="field-label">
                <span className="node-dot node-dot--dst" />
                Destination
              </label>
              <select
                id="select-dest"
                className="select-control"
                value={destination}
                onChange={(e) => { clearResults(); setDestination(e.target.value); }}
              >
                {Object.keys(graph).map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="select-algorithm" className="field-label">
                <span className="node-dot node-dot--algo" />
                Algorithm
              </label>
              <select
                id="select-algorithm"
                className="select-control"
                value={algorithm}
                onChange={(e) => { clearResults(); setAlgorithm(e.target.value); }}
              >
                <option value="BFS">BFS</option>
                <option value="Dijkstra">Dijkstra</option>
                <option value="A*">A*</option>
              </select>
            </div>
          </div>

          <div className="controls-actions">
            <button type="button" className="btn btn--secondary" onClick={findComparison}>
              Compare Algorithms
            </button>
            <button type="button" className="btn btn--primary" onClick={findRoute}>
              Find Route
            </button>
          </div>
        </div>
      </section>

      {/* Route Info + Network Statistics */}
      <div className="dashboard-split">

        <section className="card" aria-label="Route Solution">
          <div className="card-header">
            <div className="card-title-row">
              <span className="section-tag">Result</span>
              <h2 className="card-title">Route Solution</h2>
            </div>
            <span className={`tag ${route.length > 0 ? "tag--blue" : "tag--gray"}`}>
              {algorithm}
            </span>
          </div>
          <div className="card-body route-solution-body">

            <div className="route-path-box">
              <div className="sub-label">Computed path</div>
              {route.length > 0 ? (
                <div className="route-chain">
                  {route.map((node, idx) => (
                    <span key={`${node}-${idx}`} className="route-chain-item">
                      <span className={`node-badge ${
                        node === source ? "node-badge--src"
                        : node === destination ? "node-badge--dst"
                        : "node-badge--mid"
                      }`}>{node}</span>
                      {idx < route.length - 1 && <span className="route-arrow">›</span>}
                    </span>
                  ))}
                </div>
              ) : cost === "No route found" ? (
                <p className="route-no-path">No viable path - check road closures</p>
              ) : (
                <p className="route-placeholder">Select nodes and click Find Route</p>
              )}
            </div>

            <div className="metrics-pair">
              <div className="metric-tile">
                <span className="metric-label">Total Cost</span>
                <span className={`metric-value ${cost !== null && typeof cost === "number" ? "metric-value--blue" : ""}`}>
                  {cost !== null && typeof cost === "number" ? cost : "-"}
                </span>
                {cost !== null && typeof cost === "string" && cost !== "No route found" && (
                  <span className="metric-value--sm">{cost}</span>
                )}
              </div>
              <div className="metric-tile">
                <span className="metric-label">Hops</span>
                <span className="metric-value">
                  {route.length > 0 ? route.length - 1 : "-"}
                </span>
              </div>
            </div>

            {algorithm === "A*" && (
              <div className="algo-note-box">
                A* uses <code>f(n) = g(n) + h(n)</code>, with <code>h(n)</code> estimated
                from the minimum remaining hops and the cheapest road.
              </div>
            )}
          </div>
        </section>

        <section className="card" aria-label="Network Statistics">
          <div className="card-header">
            <div className="card-title-row">
              <span className="section-tag">Metrics</span>
              <h2 className="card-title">Network Statistics</h2>
            </div>
          </div>
          <div className="card-body">
            <div className="stats-grid">
              <div className="stat-tile">
                <span className="stat-num">{Object.keys(graph).length}</span>
                <span className="stat-name">Nodes</span>
              </div>
              <div className="stat-tile">
                <span className="stat-num">{roads.length}</span>
                <span className="stat-name">Roads</span>
              </div>
              <div className="stat-tile">
                <span className={`stat-num ${constrainedRoadCount > 0 ? "stat-num--amber" : ""}`}>
                  {constrainedRoadCount}
                </span>
                <span className="stat-name">Constraints</span>
              </div>
              <div className="stat-tile">
                <span className={`stat-num ${closedRoadCount > 0 ? "stat-num--red" : ""}`}>
                  {closedRoadCount}
                </span>
                <span className="stat-name">Closed</span>
              </div>
              <div className="stat-tile">
                <span className={`stat-num ${congestedRoadCount > 0 ? "stat-num--amber" : ""}`}>
                  {congestedRoadCount}
                </span>
                <span className="stat-name">Congested</span>
              </div>
              <div className="stat-tile">
                <span className="stat-num stat-num--sm">{algorithm}</span>
                <span className="stat-name">Algorithm</span>
              </div>
            </div>
            <div className="traffic-status-row">
              <span className={`status-dot ${constrainedRoadCount === 0 ? "status-dot--ok" : "status-dot--warn"}`} />
              <span>
                {constrainedRoadCount === 0
                  ? "All roads open with normal traffic"
                  : `${constrainedRoadCount} road${constrainedRoadCount === 1 ? "" : "s"} with active constraints`}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Network Visualization - largest section */}
      <section className="card" aria-label="Road Network Visualization">
        <div className="card-header">
          <div className="card-title-row">
            <span className="section-tag">Visualization</span>
            <h2 className="card-title">Road Network</h2>
          </div>
          <div className="viz-header-right">
            <span className="endpoint-tag endpoint-tag--src">Source: {source}</span>
            <span className="endpoint-tag endpoint-tag--dst">Destination: {destination}</span>
          </div>
        </div>
        <div className="card-body">
          <GraphVisualization
            baseGraph={graph}
            roads={roads}
            constraints={trafficConstraints}
            route={route}
            source={source}
            destination={destination}
          />
        </div>
      </section>

      {/* Algorithm Comparison */}
      <section className="card" aria-label="Algorithm Comparison">
        <div className="card-header">
          <div className="card-title-row">
            <span className="section-tag">Analysis</span>
            <h2 className="card-title">Algorithm Comparison</h2>
          </div>
          {comparison && (
            <span className="tag tag--blue">
              {source} to {destination} &middot; {constrainedRoadCount} constraint{constrainedRoadCount !== 1 ? "s" : ""}
            </span>
          )}
        </div>
        <div className="card-body">
          {comparison ? (
            <>
              <p className="comparison-note">
                Comparing {source} to {destination} with {constrainedRoadCount} active road
                constraint{constrainedRoadCount === 1 ? "" : "s"}. BFS chooses the fewest-road route; its
                cost below is calculated using current road weights. Dijkstra and A* minimize total cost.
                Counts are deterministic search work, not elapsed time. A* heuristic setup work is
                reported separately.
              </p>
              <div className="table-scroll">
                <table className="analysis-table">
                  <thead>
                    <tr>
                      <th>Algorithm</th>
                      <th>Objective</th>
                      <th>Route</th>
                      <th>Total Cost</th>
                      <th>Nodes Expanded</th>
                      <th>Edges Examined</th>
                      <th>Heuristic Setup Nodes</th>
                      <th>Heuristic Setup Edges</th>
                    </tr>
                  </thead>
                  <tbody>
                    {comparison.map((result) => {
                      const isCurrent = result.algorithm === algorithm;
                      return (
                        <tr key={result.algorithm} className={isCurrent ? "tr-active" : ""}>
                          <th scope="row">
                            <div className="algo-name-cell">
                              <span className="algo-label">{result.algorithm}</span>
                              {isCurrent && <span className="active-badge">Active</span>}
                            </div>
                          </th>
                          <td className="text-muted">{result.objective}</td>
                          <td>
                            {result.path.length > 0
                              ? <code className="path-code">{result.path.join(" → ")}</code>
                              : <span className="text-muted">No route</span>}
                          </td>
                          <td>
                            <span className="cost-num">
                              {Number.isFinite(result.cost) ? result.cost : "-"}
                            </span>
                          </td>
                          <td className="count-num">{result.expandedNodes}</td>
                          <td className="count-num">{result.examinedEdges}</td>
                          <td className="count-num text-muted">{result.preprocessingNodes}</td>
                          <td className="count-num text-muted">{result.preprocessingEdges}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="empty-state">
              <p>Select the route settings and click Compare Algorithms.</p>
              <button type="button" className="btn btn--secondary" onClick={findComparison}>
                Compare Algorithms
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Complexity Dashboard */}
      <section className="card" aria-label="Complexity Dashboard">
        <div className="card-header">
          <div className="card-title-row">
            <span className="section-tag">DAA Analysis</span>
            <h2 className="card-title">Complexity Dashboard</h2>
          </div>
          <span className="tag tag--gray">
            {Object.keys(graph).length} nodes · {roads.length} roads
          </span>
        </div>
        <div className="card-body">
          <p className="comparison-note">
            Complexity columns show asymptotic time and auxiliary space, not execution
            speed. Work counts are deterministic operation counts from the most recent
            Compare Algorithms run, not timing measurements.
          </p>
          <div className="table-scroll">
            <table className="analysis-table complexity-table">
              <thead>
                <tr>
                  <th scope="col" rowSpan="2">Algorithm</th>
                  <th scope="col" rowSpan="2">Purpose</th>
                  <th scope="colgroup" colSpan="2">Asymptotic Complexity</th>
                  <th scope="colgroup" colSpan="2">Deterministic Work Counts</th>
                </tr>
                <tr>
                  <th scope="col">Time</th>
                  <th scope="col">Space</th>
                  <th scope="col">Expanded Nodes</th>
                  <th scope="col">Examined Edges</th>
                </tr>
              </thead>
              <tbody>
                {complexityRows.map((row) => {
                  const metrics = comparison?.find(
                    (result) => result.algorithm === row.algorithm
                  );
                  const isFloydWarshall = row.algorithm === "Floyd-Warshall";

                  return (
                    <tr key={row.algorithm}>
                      <th scope="row">
                        <span className="algo-label">{row.algorithm}</span>
                      </th>
                      <td className="text-muted">{row.purpose}</td>
                      <td className="complexity-value">{row.time}</td>
                      <td className="complexity-value">{row.space}</td>
                      <td className="count-num">
                        {isFloydWarshall
                          ? <span className="text-muted" title="All-pairs dynamic programming does not use search counters">N/A</span>
                          : metrics?.expandedNodes ?? <span className="text-muted">-</span>}
                      </td>
                      <td className="count-num">
                        {isFloydWarshall
                          ? <span className="text-muted" title="All-pairs dynamic programming does not use search counters">N/A</span>
                          : metrics?.examinedEdges ?? <span className="text-muted">-</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="complexity-note">
            Bounds reflect the current implementations: BFS stores copied paths, Dijkstra
            repeatedly sorts its unvisited nodes, and A* scans its open set. Floyd-Warshall
            uses all-pairs dynamic programming, so search-specific work counts are not
            applicable.
          </p>
        </div>
      </section>

      {/* All-Pairs Shortest Paths */}
      <section className="card" aria-label="Floyd-Warshall All-Pairs Shortest Paths">
        <div className="card-header">
          <div className="card-title-row">
            <span className="section-tag">All-Pairs Analysis</span>
            <h2 className="card-title">Floyd-Warshall</h2>
          </div>
          <span className="tag tag--gray">O(V³) time · O(V²) space</span>
        </div>
        <div className="card-body">
          <p className="comparison-note">
            Computes minimum costs between every pair of nodes using the current road weights
            and closures. For each intermediate node k, it updates costs using
            {" "}<code>d[i][j] = min(d[i][j], d[i][k] + d[k][j])</code>.
          </p>
          <div className="controls-actions floyd-actions">
            <button type="button" className="btn btn--secondary" onClick={calculateAllPairs}>
              Compute All-Pairs Costs
            </button>
          </div>
          {allPairs ? (
            <>
              <p className="comparison-note floyd-route">
                Current selected route ({source} to {destination}):{" "}
                {allPairsPath.length > 0 ? allPairsPath.join(" → ") : "No route"} · Cost:{" "}
                {Number.isFinite(allPairs.distances[source][destination])
                  ? allPairs.distances[source][destination]
                  : "∞"}
              </p>
              <div className="table-scroll">
                <table className="analysis-table floyd-matrix">
                  <thead>
                    <tr>
                      <th scope="col">From / To</th>
                      {allPairs.nodes.map((node) => (
                        <th key={node} scope="col">{node}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {allPairs.nodes.map((from) => (
                      <tr key={from}>
                        <th scope="row">{from}</th>
                        {allPairs.nodes.map((to) => (
                          <td key={to} className="count-num">
                            {Number.isFinite(allPairs.distances[from][to])
                              ? allPairs.distances[from][to]
                              : "∞"}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="empty-state floyd-empty-state">
              <p>Compute the matrix to see shortest costs between all node pairs.</p>
            </div>
          )}
        </div>
      </section>

      {/* Minimum Spanning Tree Analysis */}
      <section className="card" aria-label="Minimum Spanning Tree Analysis">
        <div className="card-header">
          <div className="card-title-row">
            <span className="section-tag">Greedy Algorithm</span>
            <h2 className="card-title">Minimum Spanning Tree Analysis</h2>
          </div>
          <span className="tag tag--gray">Prim · O(V² + E)</span>
        </div>
        <div className="card-body">
          <p className="comparison-note">
            Prim grows a minimum-cost tree by repeatedly adding the cheapest road
            connecting the current tree to a new node. It uses active traffic weights;
            closed roads are excluded.
          </p>
          <div className="controls-actions floyd-actions">
            <button type="button" className="btn btn--secondary" onClick={calculateMst}>
              Compute Minimum Spanning Tree
            </button>
          </div>
          {mstResult ? (
            <>
              <div className="mst-summary">
                <div className="metric-tile">
                  <span className="metric-label">Connectivity</span>
                  <span className={`tag ${mstResult.connected ? "tag--green" : "tag--red"}`}>
                    {mstResult.connected ? "Connected" : "Disconnected"}
                  </span>
                </div>
                <div className="metric-tile">
                  <span className="metric-label">Total MST Cost</span>
                  <span className="metric-value">
                    {mstResult.connected ? mstResult.totalCost : "—"}
                  </span>
                </div>
                <div className="metric-tile">
                  <span className="metric-label">Complexity</span>
                  <span className="mst-complexity">O(V² + E) time · O(V) space</span>
                </div>
              </div>
              {mstResult.connected ? (
                <>
                  <h3 className="sub-label mst-roads-heading">Selected Roads</h3>
                  {mstResult.edges.length > 0 ? (
                    <div className="table-scroll">
                      <table className="analysis-table">
                        <thead>
                          <tr>
                            <th scope="col">Road</th>
                            <th scope="col">Weight</th>
                          </tr>
                        </thead>
                        <tbody>
                          {mstResult.edges.map((edge) => (
                            <tr key={`${edge.start}-${edge.end}`}>
                              <th scope="row">{edge.start} – {edge.end}</th>
                              <td className="count-num">{edge.weight}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="text-muted">A single-node graph requires no roads.</p>
                  )}
                </>
              ) : (
                <p className="route-no-path">
                  No spanning tree exists because the open routing graph is disconnected.
                  No partial tree is shown.
                </p>
              )}
            </>
          ) : (
            <div className="empty-state floyd-empty-state">
              <p>Compute the tree to see the selected roads and total cost.</p>
            </div>
          )}
        </div>
      </section>

      {/* Road Traffic Constraints */}
      <section className="card" aria-label="Road Traffic Constraints">
        <div className="card-header">
          <div className="card-title-row">
            <span className="section-tag">Simulation</span>
            <h2 className="card-title">Road Traffic Constraints</h2>
          </div>
          <span className={`tag ${constrainedRoadCount > 0 ? "tag--amber" : "tag--gray"}`}>
            {constrainedRoadCount} modified
          </span>
        </div>
        <div className="card-body">
          <p className="card-desc">
            Set congestion and availability independently for each road. Closed roads remain
            visible but are excluded from all routes.
          </p>
          <div className="constraints-scroll">
            <table className="constraints-table">
              <thead>
                <tr>
                  <th scope="col">Road</th>
                  <th scope="col">Base Weight</th>
                  <th scope="col">Congestion</th>
                  <th scope="col">Availability</th>
                  <th scope="col">Closure Reason</th>
                </tr>
              </thead>
              <tbody>
                {roads.map((road) => {
                  const bw = graph[road.start].find((n) => n.node === road.end).weight;
                  const constraint = getRoadConstraint(trafficConstraints, road.id);
                  const eff = getEffectiveWeight(bw, constraint.congestion);
                  const isClosed = constraint.availability === "Closed";

                  return (
                    <tr
                      key={road.id}
                      className={isClosed ? "tr-closed" : constraint.congestion !== "Normal" ? "tr-congested" : ""}
                    >
                      <th scope="row">
                        <span className="road-name">{road.start} – {road.end}</span>
                        <span className="road-eff">
                          Effective: {eff}{eff !== bw ? ` (base: ${bw})` : ""}
                        </span>
                      </th>
                      <td>
                        <code className="base-weight-val">{bw}</code>
                      </td>
                      <td>
                        <select
                          className={`table-select select-congestion--${constraint.congestion.toLowerCase()}`}
                          aria-label={`${road.start}-${road.end} congestion`}
                          value={constraint.congestion}
                          onChange={(e) => updateRoadConstraint(road.id, { congestion: e.target.value })}
                        >
                          <option value="Normal">Normal</option>
                          <option value="Medium">Medium</option>
                          <option value="Heavy">Heavy</option>
                        </select>
                      </td>
                      <td>
                        <select
                          className={`table-select select-avail--${isClosed ? "closed" : "open"}`}
                          aria-label={`${road.start}-${road.end} availability`}
                          value={constraint.availability}
                          onChange={(e) => updateRoadConstraint(road.id, { availability: e.target.value })}
                        >
                          <option value="Open">Open</option>
                          <option value="Closed">Closed</option>
                        </select>
                      </td>
                      <td>
                        {isClosed ? (
                          <select
                            className="table-select select-reason"
                            aria-label={`${road.start}-${road.end} closure reason`}
                            value={constraint.reason}
                            onChange={(e) => updateRoadConstraint(road.id, { reason: e.target.value })}
                          >
                            <option value="">Unspecified</option>
                            <option value="Construction">Construction</option>
                            <option value="Accident">Accident</option>
                            <option value="Event">Event</option>
                            <option value="Other">Other</option>
                          </select>
                        ) : (
                          <span className="text-muted">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Road Connections */}
      <section className="card" aria-label="Road Connections">
        <div className="card-header">
          <div className="card-title-row">
            <span className="section-tag">Graph Data</span>
            <h2 className="card-title">Road Connections</h2>
          </div>
          <span className="tag tag--gray">{roads.length} edges</span>
        </div>
        <div className="card-body">
          <div className="connections-grid">
            {roads.map((road) => {
              const bw = graph[road.start].find((n) => n.node === road.end).weight;
              const constraint = getRoadConstraint(trafficConstraints, road.id);
              const eff = getEffectiveWeight(bw, constraint.congestion);
              const isClosed = constraint.availability === "Closed";
              const modified = eff !== bw || isClosed;

              return (
                <div
                  key={road.id}
                  className={`conn-card ${isClosed ? "conn-card--closed" : modified ? "conn-card--modified" : ""}`}
                >
                  <div className="conn-top">
                    <span className="conn-nodes">{road.start} – {road.end}</span>
                    <span className="conn-cost">
                      {eff}
                      {eff !== bw && <span className="conn-base"> ({bw})</span>}
                    </span>
                  </div>
                  <div className="conn-tags">
                    <span className={`cong-tag cong-tag--${constraint.congestion.toLowerCase()}`}>
                      {constraint.congestion}
                    </span>
                    {isClosed && (
                      <span className="closed-tag-sm">
                        Closed{constraint.reason ? `: ${constraint.reason}` : ""}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <footer className="app-footer">
        Route Simulator - BFS · Dijkstra · A* · Floyd-Warshall
      </footer>
    </div>
  );
}

export default App;
