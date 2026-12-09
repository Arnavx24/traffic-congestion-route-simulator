import { describe, it, expect } from "vitest";
import { generatePairs, classifyCorrectness } from "../core/analysis/benchmark.js";
import { generateConclusions } from "../core/analysis/conclusions.js";

describe("Phase 7-lite: Benchmark pairs, correctness, and conclusions", () => {
  it("same seed gives identical 200 pairs with src !== dst; different seeds differ", () => {
    const p1 = generatePairs(500, 123, 200);
    const p2 = generatePairs(500, 123, 200);
    const p3 = generatePairs(500, 456, 200);

    expect(p1.length).toBe(200);
    expect(p1).toEqual(p2);
    expect(p1).not.toEqual(p3);

    for (const [src, dst] of p1) {
      expect(src).not.toBe(dst);
    }
  });

  it("classifyCorrectness handles match, unreachable, and mismatch", () => {
    expect(classifyCorrectness(100, 100 + 1e-10)).toBe("match");
    expect(classifyCorrectness(Infinity, Infinity)).toBe("unreachable");
    expect(classifyCorrectness(100, Infinity)).toBe("mismatch");
    expect(classifyCorrectness(Infinity, 100)).toBe("mismatch");
    expect(classifyCorrectness(100, 105)).toBe("mismatch");
  });

  it("generateConclusions handles ties and zero denominators without NaN", () => {
    const tied = {
      pairCount: 200,
      means: {
        bfs: { meanExpanded: 10, meanExamined: 20, meanRuntimeMs: 0.1 },
        dijkstra: { meanExpanded: 50, meanExamined: 100, meanRuntimeMs: 0.5 },
        astar_hop: { meanExpanded: 50, meanExamined: 100, meanRuntimeMs: 0.4 },
        astar_hav: { meanExpanded: 50, meanExamined: 100, meanRuntimeMs: 0.3 }
      },
      bfsMeanExtraTimeSec: 12.5,
      correctness: {
        astar_hop: { match: 198, unreachable: 2, mismatch: 0 },
        astar_hav: { match: 198, unreachable: 2, mismatch: 0 }
      }
    };
    const lines = generateConclusions(tied);
    expect(lines.length).toBe(4);
    expect(lines[0]).toMatch(/virtually the same/i);
    expect(lines.join(" ")).not.toMatch(/NaN/);

    const zeroDij = {
      ...tied,
      means: {
        ...tied.means,
        dijkstra: { meanExpanded: 0, meanExamined: 0, meanRuntimeMs: 0 }
      }
    };
    const zeroLines = generateConclusions(zeroDij);
    expect(zeroLines[0]).toMatch(/undefined/i);
  });
});
