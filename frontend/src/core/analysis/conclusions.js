/**
 * Generate rule-based conclusions from benchmark results.
 * No hardcoded winners or percentages; handles ties and zero denominators.
 */
export function generateConclusions(result) {
  if (!result || !result.means) return [];
  const lines = [];
  const { dijkstra: dij, astar_hop: ah, astar_hav: ag } = result.means;

  // 1. A* (Haversine) vs Dijkstra expanded nodes
  if (dij.meanExpanded > 0) {
    const diffPct = ((dij.meanExpanded - ag.meanExpanded) / dij.meanExpanded) * 100;
    if (Math.abs(diffPct) < 0.01) {
      lines.push(
        `A* (Haversine) and Dijkstra expanded virtually the same number of nodes (${ag.meanExpanded.toFixed(1)} vs ${dij.meanExpanded.toFixed(1)}).`
      );
    } else if (diffPct > 0) {
      lines.push(
        `A* (Haversine) reduced mean expanded nodes by ${diffPct.toFixed(1)}% compared to Dijkstra (${ag.meanExpanded.toFixed(1)} vs ${dij.meanExpanded.toFixed(1)}).`
      );
    } else {
      lines.push(
        `A* (Haversine) expanded ${Math.abs(diffPct).toFixed(1)}% more nodes than Dijkstra (${ag.meanExpanded.toFixed(1)} vs ${dij.meanExpanded.toFixed(1)}).`
      );
    }
  } else {
    lines.push("Dijkstra mean expanded nodes was 0; relative comparison is undefined.");
  }

  // 2. A* (Hop) vs Dijkstra expanded nodes
  if (dij.meanExpanded > 0) {
    const diffPct = ((dij.meanExpanded - ah.meanExpanded) / dij.meanExpanded) * 100;
    if (Math.abs(diffPct) < 0.01) {
      lines.push(
        `A* (Hop) and Dijkstra expanded virtually the same number of nodes (${ah.meanExpanded.toFixed(1)} vs ${dij.meanExpanded.toFixed(1)}).`
      );
    } else if (diffPct > 0) {
      lines.push(
        `A* (Hop) reduced mean expanded nodes by ${diffPct.toFixed(1)}% compared to Dijkstra (${ah.meanExpanded.toFixed(1)} vs ${dij.meanExpanded.toFixed(1)}).`
      );
    } else {
      lines.push(
        `A* (Hop) expanded ${Math.abs(diffPct).toFixed(1)}% more nodes than Dijkstra (${ah.meanExpanded.toFixed(1)} vs ${dij.meanExpanded.toFixed(1)}).`
      );
    }
  }

  // 3. Correctness summary
  const { astar_hav: cHav, astar_hop: cHop } = result.correctness;
  lines.push(
    `Correctness (tol 1e-9): A* (Haversine) matched Dijkstra on ${cHav.match}/${result.pairCount} pairs (${cHav.unreachable} unreachable, ${cHav.mismatch} mismatches); A* (Hop) matched on ${cHop.match}/${result.pairCount} pairs (${cHop.unreachable} unreachable, ${cHop.mismatch} mismatches).`
  );

  // 4. BFS extra travel time
  lines.push(
    `BFS minimizes hops rather than travel time, adding a mean of ${result.bfsMeanExtraTimeSec.toFixed(1)} s per reachable pair compared to Dijkstra.`
  );

  return lines;
}
