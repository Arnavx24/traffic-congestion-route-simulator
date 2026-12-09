/**
 * Time and space complexity of the actual algorithm implementations in src/algorithms/.
 */
export const COMPLEXITY_TABLE = [
  {
    algorithm: "BFS",
    implementation: "Array queue (shift) + path copy",
    time: "O(V² + E)",
    space: "O(V²)"
  },
  {
    algorithm: "Dijkstra",
    implementation: "Array sort on each extract-min",
    time: "O(V² log V + E)",
    space: "O(V)"
  },
  {
    algorithm: "A* (Hop / Haversine)",
    implementation: "Set linear scan for min f-score",
    time: "O(V² + E)",
    space: "O(V + E)"
  },
  {
    algorithm: "Floyd-Warshall",
    implementation: "Triple nested loop over V",
    time: "O(V³)",
    space: "O(V²)"
  },
  {
    algorithm: "Prim",
    implementation: "Linear scan over V for min key",
    time: "O(V² + E)",
    space: "O(V)"
  }
];
