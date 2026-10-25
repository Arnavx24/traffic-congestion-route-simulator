const trafficMultipliers = {
  Normal: 1,
  Medium: 1.5,
  Heavy: 2
};

const availabilityStates = new Set(["Open", "Closed"]);

export function getRoadId(start, end) {
  return JSON.stringify([start, end].sort());
}

export function getRoadConstraint(constraints, roadId) {
  return constraints[roadId] ?? {
    availability: "Open",
    congestion: "Normal",
    reason: ""
  };
}

export function getEffectiveWeight(baseWeight, congestion) {
  const multiplier = trafficMultipliers[congestion];

  if (multiplier === undefined) {
    throw new Error(`Unsupported traffic level: ${congestion}`);
  }

  if (!Number.isFinite(baseWeight) || baseWeight < 0) {
    throw new Error("Road weights must be finite and non-negative");
  }

  return Math.round(baseWeight * multiplier);
}

export function applyTraffic(graph, constraints = {}) {
  const roadIds = new Set();

  for (const [node, neighbors] of Object.entries(graph)) {
    for (const neighbor of neighbors) {
      if (!Object.hasOwn(graph, neighbor.node)) {
        throw new Error(`Edge references unknown node: ${neighbor.node}`);
      }

      roadIds.add(getRoadId(node, neighbor.node));
    }
  }

  for (const roadId of Object.keys(constraints)) {
    if (!roadIds.has(roadId)) {
      throw new Error(`Traffic constraint references unknown road: ${roadId}`);
    }
  }

  const routingGraph = {};

  for (const [node, neighbors] of Object.entries(graph)) {
    routingGraph[node] = neighbors.flatMap((neighbor) => {
      const constraint = getRoadConstraint(
        constraints,
        getRoadId(node, neighbor.node)
      );

      if (!availabilityStates.has(constraint.availability)) {
        throw new Error(
          `Unsupported road availability: ${constraint.availability}`
        );
      }

      const weight = getEffectiveWeight(neighbor.weight, constraint.congestion);

      if (constraint.availability === "Closed") {
        return [];
      }

      return [{ ...neighbor, weight }];
    });
  }

  return routingGraph;
}
