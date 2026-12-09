/**
 * Piecewise-linear time-of-day congestion multiplier by roadClass and hour (0..24).
 * Peaks around 08:00-10:00 (morning rush) and 17:00-20:00 (evening rush).
 * Always >= 1.0.
 */

const CURVES = {
  trunk: [
    [0, 1.0], [6, 1.05], [8.5, 2.2], [10.5, 1.4],
    [13, 1.3], [16.5, 1.6], [18.5, 2.5], [21, 1.35], [24, 1.0]
  ],
  primary: [
    [0, 1.0], [6, 1.05], [8.5, 2.0], [10.5, 1.35],
    [13, 1.25], [16.5, 1.5], [18.5, 2.3], [21, 1.3], [24, 1.0]
  ],
  secondary: [
    [0, 1.0], [6, 1.0], [8.5, 1.75], [10.5, 1.25],
    [13, 1.2], [16.5, 1.4], [18.5, 1.95], [21, 1.2], [24, 1.0]
  ],
  tertiary: [
    [0, 1.0], [7, 1.0], [8.5, 1.4], [10.5, 1.15],
    [17, 1.2], [18.5, 1.5], [21, 1.1], [24, 1.0]
  ],
  unclassified: [
    [0, 1.0], [8.5, 1.15], [18.5, 1.2], [24, 1.0]
  ],
  residential: [
    [0, 1.0], [8.5, 1.1], [18.5, 1.15], [24, 1.0]
  ]
};

export function getProfileMultiplier(roadClass, hour) {
  const h = ((Number(hour) % 24) + 24) % 24;
  const pts = CURVES[roadClass] ?? CURVES.unclassified;

  for (let i = 1; i < pts.length; i += 1) {
    const [h0, m0] = pts[i - 1];
    const [h1, m1] = pts[i];
    if (h <= h1) {
      const t = h1 === h0 ? 0 : (h - h0) / (h1 - h0);
      return Math.max(1.0, m0 + t * (m1 - m0));
    }
  }
  return 1.0;
}
