import { useState } from "react";
import { graph } from "./graph/graphData";
import { bfs } from "./algorithms/bfs";
import { dijkstra } from "./algorithms/dijkstra";
import { astar } from "./algorithms/astar";
import { compareRoutes } from "./algorithms/compareRoutes";
import GraphVisualization from "./components/GraphVisualization";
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

function App() {
  const [source, setSource] = useState("A");
  const [destination, setDestination] = useState("D");
  const [route, setRoute] = useState([]);
  const [algorithm, setAlgorithm] = useState("BFS");
  const [trafficConstraints, setTrafficConstraints] = useState({});
  const [cost, setCost] = useState(null);
  const [comparison, setComparison] = useState(null);
  const routingGraph = applyTraffic(graph, trafficConstraints);
  const constrainedRoadCount = Object.keys(trafficConstraints).length;

  const clearResults = () => {
    setComparison(null);
    setRoute([]);
    setCost(null);
  };

  const updateRoadConstraint = (roadId, updates) => {
    clearResults();
    setTrafficConstraints((currentConstraints) => {
      const nextConstraint = {
        ...getRoadConstraint(currentConstraints, roadId),
        ...updates
      };

      if (nextConstraint.availability === "Open") {
        nextConstraint.reason = "";
      }

      const nextConstraints = { ...currentConstraints };

      if (
        nextConstraint.availability === "Open" &&
        nextConstraint.congestion === "Normal"
      ) {
        delete nextConstraints[roadId];
      } else {
        nextConstraints[roadId] = nextConstraint;
      }

      return nextConstraints;
    });
  };

  const findRoute = () => {
    if (algorithm === "BFS") {
      const result = bfs(routingGraph, source, destination);

      setRoute(result.path);
      setCost(result.path.length > 0 ? "Based on hop count" : "No route found");
    }

    if (algorithm === "Dijkstra") {
      const result = dijkstra(routingGraph, source, destination);

      setRoute(result.path);
      setCost(Number.isFinite(result.cost) ? result.cost : "No route found");
    }

    if (algorithm === "A*") {
      const result = astar(routingGraph, source, destination);

      setRoute(result.path);
      setCost(Number.isFinite(result.cost) ? result.cost : "No route found");
    }
  };

  const findComparison = () => {
    setComparison(compareRoutes(routingGraph, source, destination));
  };

  return (
    <>
      <h1>Traffic Congestion Route Simulator</h1>

      <h2>Route Finder</h2>

      <div>
        <label>Source: </label>

        <select
          value={source}
          onChange={(e) => {
            clearResults();
            setSource(e.target.value);
          }}
        >
          {Object.keys(graph).map((node) => (
            <option
              key={node}
              value={node}
            >
              {node}
            </option>
          ))}
        </select>
      </div>

      <br />

      <div>
        <label>Destination: </label>

        <select
          value={destination}
          onChange={(e) => {
            clearResults();
            setDestination(e.target.value)
          }}
        >
          {Object.keys(graph).map((node) => (
            <option
              key={node}
              value={node}
            >
              {node}
            </option>
          ))}
        </select>
      </div>

      <br />

      <div>
        <label>Algorithm: </label>

        <select
          value={algorithm}
          onChange={(e) => {
            clearResults();
            setAlgorithm(e.target.value)
          }}
        >
          <option>BFS</option>
          <option>Dijkstra</option>
          <option>A*</option>
        </select>
      </div>

      <br />

      <button onClick={findRoute}>
        Find Route
      </button>
      {" "}
      <button onClick={findComparison}>
        Compare Algorithms
      </button>

      <hr />

      <h3>Selected Algorithm</h3>
      <p>{algorithm}</p>
      {algorithm === "A*" && (
        <p>
          A* uses f(n) = g(n) + h(n), with h(n) estimated from the minimum
          remaining hops and the cheapest road.
        </p>
      )}

      <h3>Traffic Condition</h3>
      <p>
        {constrainedRoadCount === 0
          ? "All roads open with normal traffic"
          : `${constrainedRoadCount} road${constrainedRoadCount === 1 ? "" : "s"} with traffic constraints`}
      </p>

      <h3>Source</h3>
      <p>{source}</p>

      <h3>Destination</h3>
      <p>{destination}</p>

      <h3>Calculated Route</h3>
      <p>
        {route.length > 0
          ? route.join(" → ")
          : "Select nodes and click Find Route"}
      </p>

      <h3>Total Cost</h3>
      <p>{cost}</p>

      <hr />

      <h2>Road Network</h2>
      <GraphVisualization
        baseGraph={graph}
        roads={roads}
        constraints={trafficConstraints}
        route={route}
        source={source}
        destination={destination}
      />

      <hr />

      <h2>Road Traffic Constraints</h2>
      <p>
        Set congestion and availability independently for each road. Closed
        roads remain visible but are excluded from all routes.
      </p>
      <table>
        <thead>
          <tr>
            <th scope="col">Road</th>
            <th scope="col">Congestion</th>
            <th scope="col">Availability</th>
            <th scope="col">Closure reason</th>
          </tr>
        </thead>
        <tbody>
          {roads.map((road) => {
            const constraint = getRoadConstraint(
              trafficConstraints,
              road.id
            );

            return (
              <tr key={road.id}>
                <th scope="row">{road.start} - {road.end}</th>
                <td>
                  <select
                    aria-label={`${road.start}-${road.end} congestion`}
                    value={constraint.congestion}
                    onChange={(event) =>
                      updateRoadConstraint(road.id, {
                        congestion: event.target.value
                      })
                    }
                  >
                    <option>Normal</option>
                    <option>Medium</option>
                    <option>Heavy</option>
                  </select>
                </td>
                <td>
                  <select
                    aria-label={`${road.start}-${road.end} availability`}
                    value={constraint.availability}
                    onChange={(event) =>
                      updateRoadConstraint(road.id, {
                        availability: event.target.value
                      })
                    }
                  >
                    <option>Open</option>
                    <option>Closed</option>
                  </select>
                </td>
                <td>
                  {constraint.availability === "Closed" ? (
                    <select
                      aria-label={`${road.start}-${road.end} closure reason`}
                      value={constraint.reason}
                      onChange={(event) =>
                        updateRoadConstraint(road.id, {
                          reason: event.target.value
                        })
                      }
                    >
                      <option value="">Unspecified</option>
                      <option>Construction</option>
                      <option>Accident</option>
                      <option>Event</option>
                      <option>Other</option>
                    </select>
                  ) : (
                    "—"
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <hr />

      <h2>Algorithm Comparison</h2>
      {comparison ? (
        <>
          <p>
            Comparing {source} to {destination} with {constrainedRoadCount} active
            road constraint{constrainedRoadCount === 1 ? "" : "s"}.
          </p>
          <p>
            BFS chooses the fewest-road route; its cost below is calculated using
            current road weights. Dijkstra and A* minimize total cost.
          </p>
          <p>
            Counts are deterministic search work, not elapsed time. A* heuristic
            setup work is reported separately.
          </p>
          <table>
            <thead>
              <tr>
                <th scope="col">Algorithm</th>
                <th scope="col">Objective</th>
                <th scope="col">Route</th>
                <th scope="col">Total Cost</th>
                <th scope="col">Nodes Expanded</th>
                <th scope="col">Edges Examined</th>
                <th scope="col">Heuristic Setup Nodes</th>
                <th scope="col">Heuristic Setup Edge Scans</th>
              </tr>
            </thead>
            <tbody>
              {comparison.map((result) => (
                <tr key={result.algorithm}>
                  <th scope="row">{result.algorithm}</th>
                  <td>{result.objective}</td>
                  <td>
                    {result.path.length > 0
                      ? result.path.join(" → ")
                      : "No route"}
                  </td>
                  <td>
                    {Number.isFinite(result.cost) ? result.cost : "Unavailable"}
                  </td>
                  <td>{result.expandedNodes}</td>
                  <td>{result.examinedEdges}</td>
                  <td>{result.preprocessingNodes}</td>
                  <td>{result.preprocessingEdges}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : (
        <p>Select the route settings and click Compare Algorithms.</p>
      )}

      <hr />

      <h2>Road Connections</h2>

      <ul>
        {roads.map((road) => {
          const baseWeight = graph[road.start].find(
            (neighbor) => neighbor.node === road.end
          ).weight;
          const constraint = getRoadConstraint(trafficConstraints, road.id);
          const effectiveWeight = getEffectiveWeight(
            baseWeight,
            constraint.congestion
          );

          return (
            <li key={road.id}>
              {road.start} - {road.end}: {effectiveWeight}
              {effectiveWeight !== baseWeight
                ? ` (base: ${baseWeight})`
                : ""}
              {` · ${constraint.congestion}`}
              {constraint.availability === "Closed"
                ? ` · CLOSED${constraint.reason ? `: ${constraint.reason}` : ""}`
                : ""}
            </li>
          );
        })}
      </ul>
    </>
  );
}

export default App;
