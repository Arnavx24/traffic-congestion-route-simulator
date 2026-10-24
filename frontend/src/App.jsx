import { useState } from "react";
import { graph } from "./graph/graphData";
import { bfs } from "./algorithms/bfs";
import { dijkstra } from "./algorithms/dijkstra";
import { astar } from "./algorithms/astar";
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

  const selectedRoad = roads.find((road) => road.id === selectedRoadId);
  const updatedGraph = applyTraffic(
    graph,
    selectedRoad.start,
    selectedRoad.end,
    traffic
  );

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

  return (
    <>
      <h1>Traffic Congestion Route Simulator</h1>

      <h2>Route Finder</h2>

      <div>
        <label>Source: </label>

        <select
          value={source}
          onChange={(e) => setSource(e.target.value)}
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
          onChange={(e) =>
            setDestination(e.target.value)
          }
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
          onChange={(e) =>
            setAlgorithm(e.target.value)
          }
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
          onChange={(e) => setSelectedRoadId(e.target.value)}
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
          onChange={(e) =>
            setTraffic(e.target.value)
          }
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
