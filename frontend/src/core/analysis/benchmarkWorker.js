import { runBenchmark } from "./benchmark.js";

self.onmessage = (event) => {
  const { routingGraph, seed, count } = event.data;
  try {
    const result = runBenchmark(routingGraph, {
      seed,
      count,
      onProgress: (done, total) => {
        self.postMessage({ type: "progress", done, total });
      }
    });
    self.postMessage({ type: "done", result });
  } catch (err) {
    self.postMessage({ type: "error", message: err?.message || "Benchmark failed" });
  }
};
