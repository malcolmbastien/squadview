/**
 * Network Metrics Utilities
 * Calculate various network topology metrics for the SquadView graph
 */

import type { Card, Connection } from '@/types';

export interface NetworkMetricsResult {
  clustering: number;
  avgPath: number;
  density: 'Low' | 'Medium' | 'High';
  criticality: 'Stable' | 'Volatile' | 'Critical';
}

/**
 * Build an adjacency list from cards and connections
 */
function buildAdjacencyList(
  cards: Map<string, Card>,
  connections: Map<string, Connection>
): Map<string, Set<string>> {
  const adjacency = new Map<string, Set<string>>();

  // Initialize adjacency list for all cards
  cards.forEach((_, id) => {
    adjacency.set(id, new Set());
  });

  // Populate with connections. BIDIRECTIONAL / NEUTRAL (and unspecified)
  // connections represent an undirected relationship; only the explicitly
  // one-way directions remain directed.
  connections.forEach((conn) => {
    const sourceNeighbors = adjacency.get(conn.sourceCardId);
    const targetNeighbors = adjacency.get(conn.targetCardId);
    const isOneWay =
      conn.direction === 'SOURCE_TO_TARGET' || conn.direction === 'TARGET_TO_SOURCE';

    if (isOneWay) {
      const from = conn.direction === 'SOURCE_TO_TARGET' ? conn.sourceCardId : conn.targetCardId;
      const to = conn.direction === 'SOURCE_TO_TARGET' ? conn.targetCardId : conn.sourceCardId;
      adjacency.get(from)?.add(to);
      return;
    }

    if (sourceNeighbors) sourceNeighbors.add(conn.targetCardId);
    if (targetNeighbors) targetNeighbors.add(conn.sourceCardId);
  });

  return adjacency;
}

/**
 * Calculate the clustering coefficient of the network
 * Measures how tightly nodes cluster together (0-1 scale)
 */
export function calculateClusteringCoefficient(
  cards: Map<string, Card>,
  connections: Map<string, Connection>
): number {
  const adjacency = buildAdjacencyList(cards, connections);
  const cardIds = Array.from(cards.keys());

  if (cardIds.length < 3) {
    return 0;
  }

  let totalCoefficient = 0;
  let nodesWithNeighbors = 0;

  cardIds.forEach((nodeId) => {
    const neighbors = adjacency.get(nodeId);
    if (!neighbors || neighbors.size < 2) {
      return;
    }

    nodesWithNeighbors++;
    const neighborArray = Array.from(neighbors);
    let triangles = 0;
    let possibleTriangles = 0;

    // Count triangles (closed triplets)
    for (let i = 0; i < neighborArray.length; i++) {
      for (let j = i + 1; j < neighborArray.length; j++) {
        possibleTriangles++;
        const neighborI = neighborArray[i];
        const neighborJ = neighborArray[j];

        // Check if neighbors are connected to each other
        const neighborIConnections = adjacency.get(neighborI);
        if (neighborIConnections && neighborIConnections.has(neighborJ)) {
          triangles++;
        }
      }
    }

    if (possibleTriangles > 0) {
      totalCoefficient += triangles / possibleTriangles;
    }
  });

  return nodesWithNeighbors > 0 ? totalCoefficient / nodesWithNeighbors : 0;
}

/**
 * Calculate the average shortest path length using BFS
 * Measures how quickly information can travel through the network
 */
export function calculateAveragePathLength(
  cards: Map<string, Card>,
  connections: Map<string, Connection>
): number {
  const adjacency = buildAdjacencyList(cards, connections);
  const cardIds = Array.from(cards.keys());

  if (cardIds.length <= 1) {
    return 0;
  }

  let totalPathLength = 0;
  let pathCount = 0;

  // BFS from each node to all other nodes
  cardIds.forEach((startId) => {
    const distances = new Map<string, number>();
    const visited = new Set<string>();
    const queue: string[] = [startId];
    let queueHead = 0;

    distances.set(startId, 0);
    visited.add(startId);

    while (queueHead < queue.length) {
      const current = queue[queueHead++];
      const currentDistance = distances.get(current)!;
      const neighbors = adjacency.get(current);

      if (neighbors) {
        neighbors.forEach((neighbor) => {
          if (!visited.has(neighbor)) {
            visited.add(neighbor);
            distances.set(neighbor, currentDistance + 1);
            queue.push(neighbor);
          }
        });
      }
    }

    // Sum distances to all reachable nodes
    distances.forEach((distance, nodeId) => {
      if (nodeId !== startId) {
        totalPathLength += distance;
        pathCount++;
      }
    });
  });

  // A disconnected graph has no path between some pairs: report Infinity rather
  // than silently averaging only the reachable pairs (which would contradict
  // the Criticality metric's disconnection check).
  if (pathCount < cardIds.length * (cardIds.length - 1)) {
    return Infinity;
  }

  return pathCount > 0 ? totalPathLength / pathCount : Infinity;
}

/**
 * Calculate network density
 * Ratio of actual connections to potential connections
 */
export function calculateDensity(
  cards: Map<string, Card>,
  connections: Map<string, Connection>
): 'Low' | 'Medium' | 'High' {
  const n = cards.size;

  if (n <= 1) {
    return 'Low';
  }

  // Count unique undirected edges
  const uniqueEdges = new Set<string>();
  connections.forEach((conn) => {
    // JSON-encoded pairs cannot collide even when IDs contain hyphens.
    const edgeKey = JSON.stringify([conn.sourceCardId, conn.targetCardId].sort());
    uniqueEdges.add(edgeKey);
  });

  const actualEdges = uniqueEdges.size;
  const potentialEdges = (n * (n - 1)) / 2;
  const density = actualEdges / potentialEdges;

  if (density < 0.15) {
    return 'Low';
  } else if (density < 0.4) {
    return 'Medium';
  } else {
    return 'High';
  }
}

/**
 * Calculate network criticality
 * Detects single points of failure (articulation points)
 */
export function calculateCriticality(
  cards: Map<string, Card>,
  connections: Map<string, Connection>
): 'Stable' | 'Volatile' | 'Critical' {
  const adjacency = buildAdjacencyList(cards, connections);
  const cardIds = Array.from(cards.keys());
  const n = cardIds.length;

  if (n <= 1) {
    return 'Stable';
  }

  // Check if graph is connected
  const isConnected = (excludeNode?: string): boolean => {
    const visited = new Set<string>();
    const startNode = cardIds.find((id) => id !== excludeNode);

    if (!startNode) return false;

    const stack: string[] = [startNode];
    visited.add(startNode);

    while (stack.length > 0) {
      const current = stack.pop()!;
      const neighbors = adjacency.get(current);

      if (neighbors) {
        neighbors.forEach((neighbor) => {
          if (neighbor !== excludeNode && !visited.has(neighbor)) {
            visited.add(neighbor);
            stack.push(neighbor);
          }
        });
      }
    }

    // Check if all nodes (except excluded) are visited
    const expectedCount = excludeNode ? n - 1 : n;
    return visited.size === expectedCount;
  };

  // Check if original graph is connected
  if (!isConnected()) {
    return 'Critical';
  }

  // Find articulation points (nodes whose removal disconnects the graph)
  let articulationPoints = 0;

  cardIds.forEach((nodeId) => {
    if (!isConnected(nodeId)) {
      articulationPoints++;
    }
  });

  // Determine criticality based on articulation points ratio
  const ratio = articulationPoints / n;

  if (ratio === 0) {
    return 'Stable';
  } else if (ratio < 0.2) {
    return 'Volatile';
  } else {
    return 'Critical';
  }
}

/**
 * Calculate all network metrics
 * Returns a comprehensive analysis of the network topology
 */
export function calculateNetworkMetrics(
  cards: Map<string, Card>,
  connections: Map<string, Connection>
): NetworkMetricsResult {
  return {
    clustering: calculateClusteringCoefficient(cards, connections),
    avgPath: calculateAveragePathLength(cards, connections),
    density: calculateDensity(cards, connections),
    criticality: calculateCriticality(cards, connections),
  };
}
