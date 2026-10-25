import "../App.css";

const nodePositions = {
  A: { x: 80, y: 190 },
  B: { x: 240, y: 80 },
  C: { x: 240, y: 300 },
  D: { x: 400, y: 150 },
  E: { x: 400, y: 40 },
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
  graph,
  roads,
  route,
  source,
  destination,
  selectedRoadId
}) {
  return (
    <div className="graph-visualization">
      <svg
        viewBox="0 0 640 400"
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
          const weight = graph[road.start].find(
            (neighbor) => neighbor.node === road.end
          ).weight;
          const baseWeight = baseGraph[road.start].find(
            (neighbor) => neighbor.node === road.end
          ).weight;
          const isCongestedRoad = road.id === selectedRoadId;
          const isRouteRoad = includesRoad(route, road.start, road.end);
          const classes = [
            "graph-road",
            isRouteRoad && "graph-road--route",
            isCongestedRoad && "graph-road--traffic"
          ]
            .filter(Boolean)
            .join(" ");

          return (
            <g key={road.id}>
              <line
                className={classes}
                x1={start.x}
                y1={start.y}
                x2={end.x}
                y2={end.y}
              />
              <text
                className="graph-road-weight"
                x={(start.x + end.x) / 2}
                y={(start.y + end.y) / 2 - 8}
              >
                {weight}
                {weight !== baseWeight ? ` (${baseWeight})` : ""}
              </text>
            </g>
          );
        })}

        {Object.entries(nodePositions).map(([node, position]) => {
          const nodeClass = [
            "graph-node",
            node === source && "graph-node--source",
            node === destination && "graph-node--destination"
          ]
            .filter(Boolean)
            .join(" ");

          return (
            <g key={node}>
              <circle
                className={nodeClass}
                cx={position.x}
                cy={position.y}
                r="21"
              />
              <text
                className="graph-node-label"
                x={position.x}
                y={position.y}
              >
                {node}
              </text>
            </g>
          );
        })}
      </svg>
      <ul className="graph-legend" aria-label="Graph legend">
        <li><span className="graph-legend__swatch graph-legend__swatch--source" />Source</li>
        <li><span className="graph-legend__swatch graph-legend__swatch--destination" />Destination</li>
        <li><span className="graph-legend__swatch graph-legend__swatch--route" />Calculated route</li>
        <li><span className="graph-legend__swatch graph-legend__swatch--traffic" />Selected traffic road</li>
      </ul>
      <p className="graph-note">
        Road labels show current weights; when a weight changes, the base weight
        appears in parentheses. This schematic is not geographically scaled.
      </p>
    </div>
  );
}

export default GraphVisualization;
