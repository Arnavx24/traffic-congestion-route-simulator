import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { nearestNode } from "../core/graph/spatialIndex.js";

function edgeColor(multiplier, isClosed) {
  if (isClosed) return "#9ca3af";
  if (multiplier <= 1.01) return "#22c55e";
  if (multiplier <= 1.6) return "#f59e0b";
  return "#ef4444";
}

function coverageColor(sec) {
  if (!Number.isFinite(sec)) return "#64748b";
  if (sec <= 180) return "#22c55e";
  if (sec <= 300) return "#84cc16";
  if (sec <= 480) return "#f59e0b";
  return "#ef4444";
}

export default function MapView({
  baseGraph,
  multipliers,
  closedEdges,
  sourceNodeId,
  destNodeId,
  sourceLabel = "Source",
  destLabel = "Destination",
  routePath,
  routes,
  coverageDist,
  showCoverage,
  showMst,
  mstEdgeIds,
  cutEdgeIds,
  minCutEdgeIds,
  facilities,
  vehicleCoord,
  onSelectNode
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layersRef = useRef({
    edges: null,
    route: null,
    markers: null
  });

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const [south, west, north, east] = baseGraph.meta.bbox;
    const center = [(south + north) / 2, (west + east) / 2];

    const map = L.map(containerRef.current, {
      center,
      zoom: 14,
      preferCanvas: true
    });

    map.createPane("trafficPane").style.zIndex = 400;
    map.createPane("routePane").style.zIndex = 450;
    map.createPane("markerPane").style.zIndex = 500;

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19
    }).addTo(map);

    layersRef.current.edges = L.layerGroup().addTo(map);
    layersRef.current.route = L.layerGroup().addTo(map);
    layersRef.current.markers = L.layerGroup().addTo(map);

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [baseGraph.meta.bbox]);

  // Handle map clicks -> snap to nearest node
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !onSelectNode) return;

    const handleClick = (e) => {
      const { node } = nearestNode(baseGraph.nodes, e.latlng.lat, e.latlng.lng);
      if (node) {
        onSelectNode(node.id);
      }
    };

    map.on("click", handleClick);
    return () => {
      map.off("click", handleClick);
    };
  }, [baseGraph.nodes, onSelectNode]);

  // Draw road network edges
  useEffect(() => {
    const group = layersRef.current.edges;
    if (!group) return;
    group.clearLayers();

    for (const edge of baseGraph.edges) {
      const isClosed = closedEdges?.has(edge.id) ?? false;
      const mult = multipliers?.get(edge.id) ?? 1.0;
      const isMst = showMst && mstEdgeIds?.has(edge.id);
      const isCut = cutEdgeIds?.has(edge.id);
      const isMinCut = minCutEdgeIds?.has(edge.id);
      const hasOverlay = Boolean(
        (showMst && mstEdgeIds?.size) ||
        (cutEdgeIds && cutEdgeIds.size > 0) ||
        (minCutEdgeIds && minCutEdgeIds.size > 0)
      );

      let color =
        showCoverage && coverageDist
          ? coverageColor(Math.max(coverageDist[edge.u], coverageDist[edge.v]))
          : edgeColor(mult, isClosed);
      let weight = edge.roadClass === "trunk" || edge.roadClass === "primary" ? 3.5 : 2.5;
      let opacity = isClosed ? 0.6 : 0.85;

      if (hasOverlay && !isMst && !isCut && !isMinCut) {
        color = "#94a3b8";
        weight = 1.5;
        opacity = 0.25;
      }

      if (isMst) {
        color = "#06b6d4";
        weight = 5;
        opacity = 0.95;
      }
      if (isCut) {
        color = "#eab308";
        weight = 6;
        opacity = 0.95;
      }
      if (isMinCut) {
        color = "#f97316";
        weight = 6;
        opacity = 1.0;
      }

      if (edge.physicalBridge && !hasOverlay) {
        L.polyline(edge.shape, {
          pane: "trafficPane",
          color: "#0ea5e9",
          weight: 6,
          opacity: 0.45
        }).addTo(group);
      }

      const line = L.polyline(edge.shape, {
        pane: "trafficPane",
        color,
        weight,
        opacity,
        dashArray: isClosed ? "6, 6" : null
      });

      const label = `${edge.name || edge.roadClass} (${edge.id}) • ${Math.round(edge.lengthM)}m • ${edge.speedKph} km/h`;
      line.bindTooltip(label);
      line.addTo(group);
    }
  }, [baseGraph.edges, multipliers, closedEdges, showCoverage, coverageDist, showMst, mstEdgeIds, cutEdgeIds, minCutEdgeIds]);

  // Draw active route(s)
  useEffect(() => {
    const group = layersRef.current.route;
    if (!group) return;
    group.clearLayers();

    const activeRoutes =
      routes && routes.length > 0
        ? routes
        : routePath && routePath.length >= 2
          ? [{ path: routePath, color: "#2563eb" }]
          : [];

    if (activeRoutes.length === 0) return;

    const edgeByPair = new Map();
    for (const e of baseGraph.edges) {
      edgeByPair.set(`${e.u}-${e.v}`, e);
      edgeByPair.set(`${e.v}-${e.u}`, e);
    }

    const nodeById = new Map(baseGraph.nodes.map((n) => [n.id, n]));

    activeRoutes.forEach((r, idx) => {
      if (!r.path || r.path.length < 2) return;
      const staggeredWeight = r.weight || Math.max(3, 8 - idx * 2);
      const dash = idx > 0 && activeRoutes.length > 1 ? `${6 + idx * 2}, ${4 + idx * 2}` : null;

      for (let i = 1; i < r.path.length; i += 1) {
        const u = Number(r.path[i - 1]);
        const v = Number(r.path[i]);
        const edge = edgeByPair.get(`${u}-${v}`);
        const shape = edge
          ? edge.shape
          : [
              [nodeById.get(u).lat, nodeById.get(u).lng],
              [nodeById.get(v).lat, nodeById.get(v).lng]
            ];

        L.polyline(shape, {
          pane: "routePane",
          color: r.color || "#2563eb",
          weight: staggeredWeight,
          opacity: 0.9,
          dashArray: dash
        }).addTo(group);
      }
    });
  }, [routePath, routes, baseGraph.edges, baseGraph.nodes]);

  // Draw source & destination markers
  useEffect(() => {
    const group = layersRef.current.markers;
    if (!group) return;
    group.clearLayers();

    const nodeById = new Map(baseGraph.nodes.map((n) => [n.id, n]));

    if (facilities && facilities.length > 0) {
      for (const f of facilities) {
        L.circleMarker([f.lat, f.lng], {
          pane: "markerPane",
          radius: 4,
          color: "#0284c7",
          fillColor: "#38bdf8",
          fillOpacity: 0.85,
          weight: 1.5
        })
          .bindTooltip(`${f.name} (${f.type})`)
          .addTo(group);
      }
    }

    if (sourceNodeId !== null && sourceNodeId !== undefined) {
      const n = nodeById.get(Number(sourceNodeId));
      if (n) {
        L.circleMarker([n.lat, n.lng], {
          pane: "markerPane",
          radius: 8,
          color: "#15803d",
          fillColor: "#22c55e",
          fillOpacity: 1,
          weight: 2
        })
          .bindTooltip(`${sourceLabel}: Node ${n.id}`)
          .addTo(group);
      }
    }

    if (destNodeId !== null && destNodeId !== undefined) {
      const n = nodeById.get(Number(destNodeId));
      if (n) {
        L.circleMarker([n.lat, n.lng], {
          pane: "markerPane",
          radius: 8,
          color: "#b91c1c",
          fillColor: "#ef4444",
          fillOpacity: 1,
          weight: 2
        })
          .bindTooltip(`${destLabel}: Node ${n.id}`)
          .addTo(group);
      }
    }

    if (vehicleCoord) {
      L.circleMarker([vehicleCoord.lat, vehicleCoord.lng], {
        pane: "markerPane",
        radius: 9,
        color: "#ffffff",
        fillColor: "#2563eb",
        fillOpacity: 1,
        weight: 3
      })
        .bindTooltip("Emergency Vehicle")
        .addTo(group);
    }
  }, [sourceNodeId, destNodeId, sourceLabel, destLabel, facilities, vehicleCoord, baseGraph.nodes]);

  return (
    <div
      ref={containerRef}
      style={{ width: "100%", height: "540px", borderRadius: "12px", overflow: "hidden" }}
    />
  );
}
