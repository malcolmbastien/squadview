import { useEffect, useRef, useMemo } from 'react';
import * as d3 from 'd3';
import { useCardStore } from '@/stores/cardStore';
import { TIER_COLORS } from '@/constants';
import { CardType, GovernanceTier } from '@/types';
import type { Card } from '@/types';

interface NodeDatum extends d3.SimulationNodeDatum {
  id: string;
  title: string;
  tierId: string;
  type: CardType;
  radius: number;
}

interface LinkDatum extends d3.SimulationLinkDatum<NodeDatum> {
  source: string | NodeDatum;
  target: string | NodeDatum;
}

interface NetworkViewProps {
  width?: number;
  height?: number;
  onNodeClick?: (card: Card) => void;
}

const TYPE_ICONS: Record<CardType, string> = {
  [CardType.TEAM]: 'groups',
  [CardType.RITUAL]: 'event',
  [CardType.DEMAND]: 'lightbulb',
  [CardType.WORK]: 'dashboard',
};

export function NetworkView({ width = 800, height = 600, onNodeClick }: NetworkViewProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<SVGGElement>(null);
  const simulationRef = useRef<d3.Simulation<NodeDatum, LinkDatum> | null>(null);
  const nodesRef = useRef<NodeDatum[]>([]);
  
  const cardsMap = useCardStore((state) => state.cards);
  const connectionsMap = useCardStore((state) => state.connections);
  const getConnections = useCardStore((state) => state.getConnections);

  const cards = useMemo(() => Array.from(cardsMap.values()), [cardsMap]);
  const connections = useMemo(() => Array.from(connectionsMap.values()), [connectionsMap]);

  const zoomBehaviorRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);

  useEffect(() => {
    if (!svgRef.current) return;
    const svg = d3.select(svgRef.current);
    
    if (!containerRef.current) {
      const g = svg.append('g').attr('class', 'network-container');
      // @ts-ignore
      containerRef.current = g.node();

      const zoom = d3.zoom<SVGSVGElement, unknown>()
        .scaleExtent([0.1, 4])
        .on('zoom', (event) => {
          g.attr('transform', event.transform);
        });
      
      svg.call(zoom);
      zoomBehaviorRef.current = zoom;
    }

    if (!simulationRef.current) {
      simulationRef.current = d3.forceSimulation<NodeDatum>()
        .force('link', d3.forceLink<NodeDatum, LinkDatum>().id(d => d.id).distance(150))
        .force('charge', d3.forceManyBody().strength(-600))
        .force('center', d3.forceCenter(width / 2, height / 2))
        .force('collision', d3.forceCollide<NodeDatum>().radius(d => d.radius + 15));
    }
  }, [width, height]);

  useEffect(() => {
    if (!containerRef.current || !simulationRef.current) return;

    const g = d3.select(containerRef.current);
    const simulation = simulationRef.current;

    const existingNodesById = new Map(nodesRef.current.map(d => [d.id, d]));
    
    const nodesData: NodeDatum[] = cards.map(card => {
      const existing = existingNodesById.get(card.id);
      return {
        ...card,
        radius: 24 + (getConnections(card.id).length * 1.5),
        x: existing?.x,
        y: existing?.y,
        vx: existing?.vx,
        vy: existing?.vy,
        fx: existing?.fx,
        fy: existing?.fy,
      } as NodeDatum;
    });

    nodesRef.current = nodesData;

    const linksData: LinkDatum[] = connections
      .filter(conn => conn.sourceCardId < conn.targetCardId)
      .map(conn => ({
        source: conn.sourceCardId,
        target: conn.targetCardId,
      }));

    simulation.nodes(nodesData);
    const linkForce = simulation.force<d3.ForceLink<NodeDatum, LinkDatum>>('link');
    if (linkForce) linkForce.links(linksData);
    
    simulation.alpha(0.3).restart();

    let linkGroup = g.select<SVGGElement>('g.links');
    if (linkGroup.empty()) linkGroup = g.append('g').attr('class', 'links');

    const link = linkGroup.selectAll<SVGLineElement, LinkDatum>('line')
      .data(linksData, d => `${(d.source as any).id || d.source}-${(d.target as any).id || d.target}`);

    link.exit().remove();
    const linkEnter = link.enter().append('line')
      .attr('stroke', '#cbd5e1')
      .attr('stroke-opacity', 0.4)
      .attr('stroke-width', 1);

    const linkMerged = linkEnter.merge(link);

    let nodeGroup = g.select<SVGGElement>('g.nodes');
    if (nodeGroup.empty()) nodeGroup = g.append('g').attr('class', 'nodes');

    const node = nodeGroup.selectAll<SVGGElement, NodeDatum>('g.node')
      .data(nodesData, d => d.id);

    node.exit().remove();

    const nodeEnter = node.enter().append('g')
      .attr('class', 'node')
      .style('cursor', 'pointer')
      .on('click', (event, d) => {
        event.stopPropagation();
        const clickedCard = cardsMap.get(d.id);
        if (clickedCard && onNodeClick) onNodeClick(clickedCard);
      })
      .call(d3.drag<SVGGElement, NodeDatum>()
        .on('start', (event, d) => {
          if (!event.active) simulation.alphaTarget(0.3).restart();
          d.fx = d.x;
          d.fy = d.y;
        })
        .on('drag', (event, d) => {
          d.fx = event.x;
          d.fy = event.y;
        })
        .on('end', (event, d) => {
          if (!event.active) simulation.alphaTarget(0);
          d.fx = null;
          d.fy = null;
        }));

    nodeEnter.append('circle')
      .attr('stroke', '#fff')
      .attr('stroke-width', 2.5)
      .style('filter', 'drop-shadow(0 2px 4px rgba(0,0,0,0.1))');

    // Add icon inside node
    nodeEnter.append('text')
      .attr('class', 'material-icons')
      .attr('text-anchor', 'middle')
      .attr('dominant-baseline', 'middle')
      .attr('fill', '#fff')
      .style('pointer-events', 'none')
      .style('user-select', 'none');

    // Add label below node
    nodeEnter.append('text')
      .attr('class', 'label')
      .attr('text-anchor', 'middle')
      .attr('font-size', '9px')
      .attr('font-weight', '800')
      .attr('fill', '#475569')
      .style('pointer-events', 'none')
      .style('user-select', 'none')
      .style('letter-spacing', '0.05em')
      .style('text-transform', 'uppercase');

    const nodeMerged = nodeEnter.merge(node);

    nodeMerged.select('circle')
      .attr('r', d => d.radius)
      .attr('fill', d => {
        const tierName = d.tierId.replace('tier-', '').toUpperCase() as GovernanceTier;
        return TIER_COLORS[tierName]?.primary || '#94a3b8';
      });

    nodeMerged.select('.material-icons')
      .text(d => TYPE_ICONS[d.type])
      .attr('font-size', d => `${d.radius * 0.8}px`);

    nodeMerged.select('.label')
      .text(d => d.title)
      .attr('dy', d => d.radius + 14);

    simulation.on('tick', () => {
      linkMerged
        .attr('x1', d => (d.source as any).x)
        .attr('y1', d => (d.source as any).y)
        .attr('x2', d => (d.target as any).x)
        .attr('y2', d => (d.target as any).y);

      nodeMerged.attr('transform', d => `translate(${d.x},${d.y})`);
    });

  }, [cards, connections, cardsMap, onNodeClick, getConnections]);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <svg
        ref={svgRef}
        width={width}
        height={height}
        style={{
          width: '100%',
          height: '100%',
          background: '#f8fafc',
          borderRadius: '12px',
          outline: 'none'
        }}
      />
      
      {/* Legend Overlay */}
      <div className="absolute bottom-4 right-4 flex flex-col gap-4 bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-lg pointer-events-none">
        <div>
          <div className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Governance Tiers</div>
          <div className="space-y-2">
            {Object.entries(TIER_COLORS).map(([tier, colors]) => (
              <div key={tier} className="flex items-center gap-2">
                <div className="w-3 h-3 rotate-45" style={{ backgroundColor: colors.primary }} />
                <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase">{tier}</span>
              </div>
            ))}
          </div>
        </div>
        
        <div className="pt-2 border-t border-slate-100 dark:border-slate-700">
          <div className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Object Types</div>
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="material-icons text-slate-400 text-sm">groups</span>
              <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase">Teams / Units</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="material-icons text-slate-400 text-sm">lightbulb</span>
              <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase">Sources of Demand</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="material-icons text-slate-400 text-sm">event</span>
              <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase">Rituals / Meetings</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="material-icons text-slate-400 text-sm">dashboard</span>
              <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase">Delivery Boards</span>
            </div>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="absolute top-4 right-4 flex flex-col gap-2 bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm z-10">
        <button
          onClick={() => {
            if (zoomBehaviorRef.current) {
              d3.select(svgRef.current!).transition().duration(300).call(zoomBehaviorRef.current.scaleBy, 1.4);
            }
          }}
          className="w-8 h-8 flex items-center justify-center bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded hover:bg-slate-50 dark:hover:bg-slate-600 font-bold text-slate-600 dark:text-slate-200 transition-colors"
          title="Zoom In"
        >
          <span className="material-icons text-lg">add</span>
        </button>
        <button
          onClick={() => {
            if (zoomBehaviorRef.current) {
              d3.select(svgRef.current!).transition().duration(300).call(zoomBehaviorRef.current.scaleBy, 0.6);
            }
          }}
          className="w-8 h-8 flex items-center justify-center bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded hover:bg-slate-50 dark:hover:bg-slate-600 font-bold text-slate-600 dark:text-slate-200 transition-colors"
          title="Zoom Out"
        >
          <span className="material-icons text-lg">remove</span>
        </button>
        <button
          onClick={() => {
            if (zoomBehaviorRef.current) {
              d3.select(svgRef.current!).transition().duration(300).call(zoomBehaviorRef.current.transform, d3.zoomIdentity);
            }
          }}
          className="w-8 h-8 flex items-center justify-center bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded hover:bg-slate-50 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-200 transition-colors"
          title="Reset View"
        >
          <span className="material-icons text-lg">restart_alt</span>
        </button>
      </div>
    </div>
  );
}

export default NetworkView;
