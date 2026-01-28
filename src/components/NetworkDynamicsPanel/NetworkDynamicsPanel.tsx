/**
 * Network Dynamics Panel
 * Displays real-time network topology metrics
 */

import { useMemo } from 'react';
import { useCardStore } from '@/stores/cardStore';
import { calculateNetworkMetrics } from '@/utils/networkMetrics';

export function NetworkDynamicsPanel(): React.ReactElement {
  const cards = useCardStore((state) => state.cards);
  const connections = useCardStore((state) => state.connections);

  const metrics = useMemo(() => {
    return calculateNetworkMetrics(cards, connections);
  }, [cards, connections]);

  const getClusteringLabel = (value: number): string => {
    if (value < 0.2) return 'Sparse';
    if (value < 0.5) return 'Moderate';
    return 'Dense';
  };

  const getPathLengthLabel = (value: number): string => {
    if (value === 0) return 'N/A';
    if (value < 2) return 'Tight';
    if (value < 3) return 'Connected';
    return 'Loose';
  };

  const getCriticalityColor = (value: string): string => {
    switch (value) {
      case 'Stable':
        return '#10b981'; // green-500
      case 'Volatile':
        return '#f59e0b'; // amber-500
      case 'Critical':
        return '#ef4444'; // red-500
      default:
        return '#6b7280'; // gray-500
    }
  };

  const getDensityColor = (value: string): string => {
    switch (value) {
      case 'High':
        return '#10b981'; // green-500
      case 'Medium':
        return '#f59e0b'; // amber-500
      case 'Low':
        return '#6b7280'; // gray-500
      default:
        return '#6b7280';
    }
  };

  const cardCount = cards.size;
  const connectionCount = useMemo(() => {
    const uniqueEdges = new Set<string>();
    connections.forEach((conn) => {
      const edgeKey = [conn.sourceCardId, conn.targetCardId].sort().join('-');
      uniqueEdges.add(edgeKey);
    });
    return uniqueEdges.size;
  }, [connections]);

  return (
    <div
      style={{
        position: 'fixed',
        bottom: '16px',
        left: '16px',
        background: 'rgba(255, 255, 255, 0.95)',
        backdropFilter: 'blur(8px)',
        borderRadius: '12px',
        padding: '16px',
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
        border: '1px solid rgba(229, 231, 235, 0.8)',
        zIndex: 50,
        minWidth: '240px',
        maxWidth: '280px',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '12px',
          paddingBottom: '8px',
          borderBottom: '1px solid #e5e7eb',
        }}
      >
        <h3
          style={{
            margin: 0,
            fontSize: '14px',
            fontWeight: 600,
            color: '#1f2937',
          }}
        >
          Network Dynamics
        </h3>
        <span
          style={{
            fontSize: '11px',
            color: '#6b7280',
            fontWeight: 500,
          }}
        >
          {cardCount} nodes · {connectionCount} edges
        </span>
      </div>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
        }}
      >
        {/* Clustering Coefficient */}
        <div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '4px',
            }}
          >
            <span
              style={{
                fontSize: '12px',
                color: '#4b5563',
                fontWeight: 500,
              }}
            >
              Clustering
            </span>
            <span
              style={{
                fontSize: '12px',
                color: '#1f2937',
                fontWeight: 600,
              }}
            >
              {metrics.clustering.toFixed(3)}
            </span>
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <div
              style={{
                flex: 1,
                height: '4px',
                background: '#e5e7eb',
                borderRadius: '2px',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${Math.min(metrics.clustering * 100, 100)}%`,
                  height: '100%',
                  background: '#3b82f6',
                  borderRadius: '2px',
                  transition: 'width 0.3s ease',
                }}
              />
            </div>
            <span
              style={{
                fontSize: '10px',
                color: '#6b7280',
                minWidth: '50px',
                textAlign: 'right',
              }}
            >
              {getClusteringLabel(metrics.clustering)}
            </span>
          </div>
        </div>

        {/* Average Path Length */}
        <div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '4px',
            }}
          >
            <span
              style={{
                fontSize: '12px',
                color: '#4b5563',
                fontWeight: 500,
              }}
            >
              Avg Path Length
            </span>
            <span
              style={{
                fontSize: '12px',
                color: '#1f2937',
                fontWeight: 600,
              }}
            >
              {metrics.avgPath === Infinity ? '∞' : metrics.avgPath.toFixed(2)}
            </span>
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <div
              style={{
                flex: 1,
                height: '4px',
                background: '#e5e7eb',
                borderRadius: '2px',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${Math.min((metrics.avgPath / 5) * 100, 100)}%`,
                  height: '100%',
                  background: metrics.avgPath > 3 ? '#ef4444' : '#3b82f6',
                  borderRadius: '2px',
                  transition: 'width 0.3s ease',
                }}
              />
            </div>
            <span
              style={{
                fontSize: '10px',
                color: '#6b7280',
                minWidth: '50px',
                textAlign: 'right',
              }}
            >
              {getPathLengthLabel(metrics.avgPath)}
            </span>
          </div>
        </div>

        {/* Density */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '8px 10px',
            background: '#f9fafb',
            borderRadius: '6px',
          }}
        >
          <span
            style={{
              fontSize: '12px',
              color: '#4b5563',
              fontWeight: 500,
            }}
          >
            Density
          </span>
          <span
            style={{
              fontSize: '12px',
              fontWeight: 600,
              color: getDensityColor(metrics.density),
              padding: '2px 8px',
              background: 'white',
              borderRadius: '4px',
              border: '1px solid #e5e7eb',
            }}
          >
            {metrics.density}
          </span>
        </div>

        {/* Criticality */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '8px 10px',
            background: '#f9fafb',
            borderRadius: '6px',
          }}
        >
          <span
            style={{
              fontSize: '12px',
              color: '#4b5563',
              fontWeight: 500,
            }}
          >
            Criticality
          </span>
          <span
            style={{
              fontSize: '12px',
              fontWeight: 600,
              color: getCriticalityColor(metrics.criticality),
              padding: '2px 8px',
              background: 'white',
              borderRadius: '4px',
              border: '1px solid #e5e7eb',
            }}
          >
            {metrics.criticality}
          </span>
        </div>
      </div>
    </div>
  );
}
