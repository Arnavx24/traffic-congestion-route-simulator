import { useEffect, useRef, useState } from "react";
import { COMPLEXITY_TABLE } from "../core/analysis/complexityTable.js";
import { generateConclusions } from "../core/analysis/conclusions.js";

function SvgBarChart({ title, unit, items }) {
  const maxVal = Math.max(...items.map((i) => i.value), 1e-9);
  const barHeight = 22;
  const gap = 8;
  const width = 340;
  const labelWidth = 105;
  const chartWidth = width - labelWidth - 65;
  const height = items.length * (barHeight + gap) + 10;

  return (
    <div style={{ marginBottom: "12px" }}>
      <div style={{ fontSize: "12px", fontWeight: 600, marginBottom: "4px" }}>{title}</div>
      <svg width="100%" viewBox={`0 0 ${width} ${height}`} style={{ background: "#fff", borderRadius: "6px", border: "1px solid #e2e8f0" }}>
        {items.map((item, idx) => {
          const y = idx * (barHeight + gap) + 6;
          const w = Math.max(2, (item.value / maxVal) * chartWidth);
          return (
            <g key={item.label}>
              <text x="6" y={y + 15} fontSize="11" fill="#334155">
                {item.label}
              </text>
              <rect x={labelWidth} y={y + 2} width={w} height={barHeight - 4} fill={item.color} rx="3" />
              <text x={labelWidth + w + 6} y={y + 15} fontSize="11" fill="#0f172a">
                {item.value.toFixed(item.decimals ?? 1)} {unit}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function AnalysisTab({ routingGraph, scenarioName, hour }) {
  const [seed, setSeed] = useState(42);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState(null);
  const [runData, setRunData] = useState(null);
  const workerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (workerRef.current) {
        workerRef.current.terminate();
      }
    };
  }, []);

  const isStale =
    runData &&
    (runData.seed !== seed ||
      runData.scenarioName !== scenarioName ||
      runData.hour !== hour);

  const handleRun = () => {
    if (workerRef.current) {
      workerRef.current.terminate();
    }
    setRunning(true);
    setError(null);
    setProgress({ done: 0, total: 200 });

    const worker = new Worker(
      new URL("../core/analysis/benchmarkWorker.js", import.meta.url),
      { type: "module" }
    );
    workerRef.current = worker;

    worker.onmessage = (e) => {
      const msg = e.data;
      if (msg.type === "progress") {
        setProgress({ done: msg.done, total: msg.total });
      } else if (msg.type === "done") {
        setRunData({
          result: msg.result,
          seed,
          scenarioName,
          hour
        });
        setRunning(false);
        worker.terminate();
      } else if (msg.type === "error") {
        setError(msg.message);
        setRunning(false);
        worker.terminate();
      }
    };

    worker.onerror = (err) => {
      setError(err.message || "Worker error");
      setRunning(false);
      worker.terminate();
    };

    worker.postMessage({ routingGraph, seed: Number(seed) || 42, count: 200 });
  };

  const conclusions = runData ? generateConclusions(runData.result) : [];

  return (
    <div>
      <h2 style={{ marginTop: 0, fontSize: "18px" }}>Analysis & Benchmark</h2>

      <div style={{ display: "flex", gap: "8px", alignItems: "center", marginBottom: "6px" }}>
        <label style={{ fontSize: "13px" }}>
          Seed:
          <input
            type="number"
            value={seed}
            onChange={(e) => setSeed(Number(e.target.value))}
            style={{ width: "80px", marginLeft: "6px", padding: "5px 8px", borderRadius: "6px", border: "1px solid #cbd5e1" }}
          />
        </label>
        <button
          onClick={handleRun}
          disabled={running}
          style={{
            flex: 1,
            padding: "9px",
            background: running ? "#94a3b8" : "#2563eb",
            color: "#fff",
            border: "none",
            borderRadius: "8px",
            fontWeight: 600,
            cursor: running ? "not-allowed" : "pointer"
          }}
        >
          {running
            ? `Running (${progress?.done ?? 0}/${progress?.total ?? 200})...`
            : "Run 200-Pair Benchmark"}
        </button>
      </div>
      <p style={{ fontSize: "11px", color: "#64748b", marginTop: 0, marginBottom: "12px" }}>
        Seed controls the deterministic PRNG (mulberry32) that picks the 200 random (source, destination) pairs. Same seed = exact same pairs for fair comparison.
      </p>

      {error && (
        <div style={{ padding: "8px", background: "#fee2e2", color: "#991b1b", borderRadius: "6px", fontSize: "12px", marginBottom: "10px" }}>
          Error: {error}
        </div>
      )}

      {isStale && (
        <div style={{ padding: "8px", background: "#fef3c7", color: "#92400e", borderRadius: "6px", fontSize: "12px", marginBottom: "10px" }}>
          Stale results: scenario, clock, or seed changed since last run. Re-run benchmark to update.
        </div>
      )}

      {runData && (
        <div style={{ marginBottom: "14px" }}>
          <div style={{ fontSize: "12px", color: "#475569", marginBottom: "8px" }}>
            <strong>Run metadata:</strong> Seed {runData.seed} · {runData.scenarioName} · Hour {runData.hour}
          </div>

          <SvgBarChart
            title="Mean Expanded Nodes"
            unit="nodes"
            items={[
              { label: "BFS", value: runData.result.means.bfs.meanExpanded, color: "#8b5cf6" },
              { label: "Dijkstra", value: runData.result.means.dijkstra.meanExpanded, color: "#2563eb" },
              { label: "A* (Hop)", value: runData.result.means.astar_hop.meanExpanded, color: "#0ea5e9" },
              { label: "A* (Haversine)", value: runData.result.means.astar_hav.meanExpanded, color: "#ec4899" }
            ]}
          />

          <SvgBarChart
            title="Mean Examined Edges"
            unit="edges"
            items={[
              { label: "BFS", value: runData.result.means.bfs.meanExamined, color: "#8b5cf6" },
              { label: "Dijkstra", value: runData.result.means.dijkstra.meanExamined, color: "#2563eb" },
              { label: "A* (Hop)", value: runData.result.means.astar_hop.meanExamined, color: "#0ea5e9" },
              { label: "A* (Haversine)", value: runData.result.means.astar_hav.meanExamined, color: "#ec4899" }
            ]}
          />

          <SvgBarChart
            title="Mean Runtime (hardware-dependent)"
            unit="ms"
            items={[
              { label: "BFS", value: runData.result.means.bfs.meanRuntimeMs, color: "#8b5cf6", decimals: 2 },
              { label: "Dijkstra", value: runData.result.means.dijkstra.meanRuntimeMs, color: "#2563eb", decimals: 2 },
              { label: "A* (Hop)", value: runData.result.means.astar_hop.meanRuntimeMs, color: "#0ea5e9", decimals: 2 },
              { label: "A* (Haversine)", value: runData.result.means.astar_hav.meanRuntimeMs, color: "#ec4899", decimals: 2 }
            ]}
          />

          <div style={{ padding: "10px", background: "#fff", borderRadius: "8px", border: "1px solid #e2e8f0", fontSize: "12px", marginBottom: "12px" }}>
            <div style={{ fontWeight: 700, marginBottom: "4px" }}>Auto-Generated Conclusions</div>
            <ul style={{ margin: 0, paddingLeft: "16px" }}>
              {conclusions.map((c, idx) => (
                <li key={idx} style={{ marginBottom: "4px" }}>{c}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <div style={{ fontSize: "12px", fontWeight: 700, marginBottom: "6px" }}>
        Repo Implementation Complexity
      </div>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px", background: "#fff" }}>
        <thead>
          <tr style={{ background: "#f1f5f9", textAlign: "left" }}>
            <th style={{ padding: "5px" }}>Algorithm</th>
            <th style={{ padding: "5px" }}>Implementation</th>
            <th style={{ padding: "5px" }}>Time</th>
            <th style={{ padding: "5px" }}>Space</th>
          </tr>
        </thead>
        <tbody>
          {COMPLEXITY_TABLE.map((row) => (
            <tr key={row.algorithm} style={{ borderTop: "1px solid #e2e8f0" }}>
              <td style={{ padding: "5px", fontWeight: 600 }}>{row.algorithm}</td>
              <td style={{ padding: "5px" }}>{row.implementation}</td>
              <td style={{ padding: "5px", fontFamily: "monospace" }}>{row.time}</td>
              <td style={{ padding: "5px", fontFamily: "monospace" }}>{row.space}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
