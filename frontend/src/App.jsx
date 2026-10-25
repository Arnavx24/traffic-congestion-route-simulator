import { useState } from "react";
import { graph } from "./graph/graphData";
import { bfs } from "./algorithms/bfs";
import { dijkstra } from "./algorithms/dijkstra";
import { astar } from "./algorithms/astar";
import { compareRoutes } from "./algorithms/compareRoutes";
import GraphVisualization from "./components/GraphVisualization";
import { applyTraffic } from "./utils/applyTraffic";

const roads = Object.entries(graph).flatMap(([node, neighbors]) =>
  neighbors
    .filter((neighbor) => node < neighbor.node)
    .map((neighbor) => ({
      id: `${node}-${neighbor.node}`,
      start: node,
      end: neighbor.node
    }))
);

function App() {
  const [source, setSource] = useState("A");
  const [destination, setDestination] = useState("D");
  const [route, setRoute] = useState([]);
  const [algorithm, setAlgorithm] = useState("BFS");
  const [selectedRoadId, setSelectedRoadId] = useState(roads[0].id);
  const [traffic, setTraffic] = useState("Normal");
  const [cost, setCost] = useState(null);
  const [comparison, setComparison] = useState(null);

  const selectedRoad = roads.find((road) => road.id === selectedRoadId);
  const updatedGraph = applyTraffic(
    graph,
    selectedRoad.start,
    selectedRoad.end,
    traffic
  );

  const clearResults = () => {
    setComparison(null);
    setRoute([]);
    setCost(null);
  };

  const findRoute = () => {
    if (algorithm === "BFS") {
      const result = bfs(updatedGraph, source, destination);

      setRoute(result);
      setCost("Based on hop count");
    }

    if (algorithm === "Dijkstra") {
      const result = dijkstra(updatedGraph, source, destination);

      setRoute(result.path);
      setCost(result.cost);
    }

    if (algorithm === "A*") {
      const result = astar(updatedGraph, source, destination);

      setRoute(result.path);
      setCost(result.cost);
    }
  };

  const findComparison = () => {
    setComparison(compareRoutes(updatedGraph, source, destination));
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

      <div>
        <label>Road: </label>

        <select
          value={selectedRoadId}
          onChange={(e) => {
            clearResults();
            setSelectedRoadId(e.target.value);
          }}
        >
          {roads.map((road) => (
            <option
              key={road.id}
              value={road.id}
            >
              {road.start} - {road.end}
            </option>
          ))}
        </select>
      </div>

      <br />

      <div>
        <label>Traffic Level: </label>

        <select
          value={traffic}
          onChange={(e) => {
            clearResults();
            setTraffic(e.target.value)
          }}
        >
          <option>Normal</option>
          <option>Medium</option>
          <option>Heavy</option>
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
      <p>{traffic} traffic on {selectedRoad.start} - {selectedRoad.end}</p>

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
        graph={updatedGraph}
        roads={roads}
        route={route}
        source={source}
        destination={destination}
        selectedRoadId={selectedRoadId}
      />

      <hr />

      <h2>Algorithm Comparison</h2>
      {comparison ? (
        <>
          <p>
            Comparing {source} to {destination} with {traffic.toLowerCase()} traffic on{" "}
            {selectedRoad.start} - {selectedRoad.end}.
          </p>
          <p>
            BFS chooses the fewest-road route; its cost below is calculated using
            current road weights. Dijkstra and A* minimize total cost.
          </p>
          <table>
            <thead>
              <tr>
                <th scope="col">Algorithm</th>
                <th scope="col">Objective</th>
                <th scope="col">Route</th>
                <th scope="col">Total Cost</th>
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
          const effectiveWeight = updatedGraph[road.start].find(
            (neighbor) => neighbor.node === road.end
          ).weight;

          return (
            <li key={road.id}>
              {road.start} - {road.end}: {effectiveWeight}
              {effectiveWeight !== baseWeight
                ? ` (base: ${baseWeight})`
                : ""}
            </li>
          );
        })}
      </ul>
    </>
  );
}

export default App;
