import { mulberry32 } from "./prng.js";

/**
 * Deterministic seeded QuickSelect returning the k smallest elements
 * according to `compare(a, b)` (does not mutate input array).
 */
export function quickSelectTopK(arr, k, compare = (a, b) => a - b, seed = 42) {
  if (k <= 0 || arr.length === 0) return [];
  if (k >= arr.length) return [...arr].sort(compare);

  const a = [...arr];
  const rng = mulberry32(seed);

  let left = 0;
  let right = a.length - 1;
  const target = k - 1;

  while (left < right) {
    const pivotIdx = left + Math.floor(rng() * (right - left + 1));
    const pivotVal = a[pivotIdx];
    [a[pivotIdx], a[right]] = [a[right], a[pivotIdx]];

    let store = left;
    for (let i = left; i < right; i += 1) {
      if (compare(a[i], pivotVal) < 0) {
        [a[store], a[i]] = [a[i], a[store]];
        store += 1;
      }
    }
    [a[store], a[right]] = [a[right], a[store]];

    if (store === target) break;
    if (store < target) left = store + 1;
    else right = store - 1;
  }

  return a.slice(0, k).sort(compare);
}
