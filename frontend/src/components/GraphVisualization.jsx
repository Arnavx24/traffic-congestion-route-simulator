import "../App.css";
import { getEffectiveWeight, getRoadConstraint } from "../utils/applyTraffic";

const nodePositions = {
  A: { x: 80,  y: 190 },
  B: { x: 240, y: 80  },
  C: { x: 240, y: 300 },
  D: { x: 400, y: 150 },
  E: { x: 400, y: 40  },
  F: { x: 400, y: 340 },
  G: { x: 560, y: 150 },
  H: { x: 560, y: 320 }
};

function includesRoad(path, start, end) {
  return path.some(
    (node, index) =>
      index > 0 &&
      ((path[index - 1] === start && node === end) ||
        (path[index - 1] === end && node === start))
  );
}

function GraphVisualization({
  baseGraph,
  roads,
  constraints,
  route,
  source,
  destination
}) {
  return (
    <div className="graph-wrapper">
      <div className="graph-canvas-box">
        <svg
          className="graph-svg"
          viewBox="0 0 640 380"
          role="img"
          aria-labelledby="graph-title graph-description"
        >
          <title id="graph-title">Traffic network graph</title>
          <desc id="graph-description">
            Schematic graph of road connections. The selected congested road and
            calculated route are highlighted.
          </desc>

          {roads.map((road) => {
            const start = nodePositions[road.start];
            const end = nodePositions[road.end];
            const baseWeight = baseGraph[road.start].find(
              (neighbor) => neighbor.node === road.end
            ).weight;
            const constraint = getRoadConstraint(constraints, road.id);
            const weight = getEffectiveWeight(baseWeight, constraint.congestion);
            const isClosed = constraint.availability === "Closed";
            const isRouteRoad = includesRoad(route, road.start, road.end);
            const midX = (start.x + end.x) / 2;
            const midY = (start.y + end.y) / 2;

            const classes = [
              "graph-road",
              constraint.congestion === "Medium" && "graph-road--medium",
              constraint.congestion === "Heavy" && "graph-road--heavy",
              isClosed && "graph-road--closed"
            ]
              .filter(Boolean)
              .join(" ");

            return (
              <g key={road.id}>
                <line
                  className="graph-road-hitarea"
                  x1={start.x} y1={start.y}
                  x2={end.x}   y2={end.y}
                />
                <line
                  className={classes}
                  x1={start.x} y1={start.y}
                  x2={end.x}   y2={end.y}
                />
                {isRouteRoad && (
                  <line
                    className="graph-road-route-overlay"
                    x1={start.x} y1={start.y}
                    x2={end.x}   y2={end.y}
                  />
                )}
                <text
                  className={[
                    "graph-road-weight",
                    isRouteRoad && "graph-road-weight--route",
                    isClosed && "graph-road-weight--closed"
                  ].filter(Boolean).join(" ")}
                  x={midX}
                  y={midY - (isClosed ? 14 : 8)}
                >
                  {weight !== baseWeight ? `${weight} (${baseWeight})` : weight}
                  {constraint.congestion !== "Normal" && !isClosed
                    ? ` · ${constraint.congestion}`
                    : ""}
                  {isClosed
                    ? ` · CLOSED${constraint.reason ? `: ${constraint.reason}` : ""}`
                    : ""}
                </text>
                {isClosed && (
                  <g transform={`translate(${midX},${midY})`}>
                    <circle className="graph-closure-badge" cx="0" cy="0" r="10" />
                    <path
                      className="graph-road-closure-mark"
                      d="M -5 -5 L 5 5 M 5 -5 L -5 5"
                    />
                  </g>
                )}
              </g>
            );
          })}

          {Object.entries(nodePositions).map(([node, position]) => {
            const isSrc = node === source;
            const isDst = node === destination;
            const inRoute = route.includes(node);

            const nodeClass = [
              "graph-node",
              inRoute && "graph-node--en-route",
              isSrc && "graph-node--source",
              isDst && "graph-node--destination"
            ]
              .filter(Boolean)
              .join(" ");

            return (
              <g key={node} transform={`translate(${position.x},${position.y})`}>
                <circle className={nodeClass} cx="0" cy="0" r="20" />
                <text className="graph-node-label" x="0" y="0">{node}</text>
              </g>
            );
          })}
        </svg>
      </div>

      <ul className="legend-row" aria-label="Graph legend">
        <li className="legend-item">
          <span className="leg-line leg--normal" />
          Normal road
        </li>
        <li className="legend-item">
          <span className="leg-line leg--medium" />
          Medium traffic
        </li>
        <li className="legend-item">
          <span className="leg-line leg--heavy" />
          Heavy traffic
        </li>
        <li className="legend-item">
          <span className="leg-line leg--closed" />
          Closed road
        </li>
        <li className="legend-item">
          <span className="leg-line leg--route" />
          Calculated route
        </li>
        <li className="legend-item">
          <span className="leg-dot leg--source" />
          Source
        </li>
        <li className="legend-item">
          <span className="leg-dot leg--dest" />
          Destination
        </li>
      </ul>

      <p className="graph-note">
        All physical roads remain visible. Road labels show effective weights;
        base weights appear in parentheses when changed. Closed roads cannot be
        routed. This schematic is not geographically scaled.
      </p>
    </div>
  );
}

export default GraphVisualization;
