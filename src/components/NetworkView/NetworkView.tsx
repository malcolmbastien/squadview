import { useEffect, useRef, useMemo } from 'react';
import * as d3 from 'd3';
import { useCardStore } from '@/stores/cardStore';
import { useThemeStore } from '@/stores/themeStore';
import { CATEGORY_COLORS } from '@/constants';
import { CardType, Category } from '@/types';
import type { Card } from '@/types';

interface NodeDatum extends d3.SimulationNodeDatum {
  id: string;
  title: string;
  category: Category;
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
  [CardType.WORK_ITEM]: 'assignment',
  [CardType.WORK]: 'dashboard',
};

// Colors for light/dark mode
const COLORS = {
  light: {
    background: '#f8fafc',
    linkStroke: '#cbd5e1',
    linkOpacity: 0.4,
    nodeStroke: '#ffffff',
    labelFill: '#475569',
  },
  dark: {
    background: '#0f172a',
    linkStroke: '#475569',
    linkOpacity: 0.6,
    nodeStroke: '#1e293b',
    labelFill: '#cbd5e1',
  },
};

export function NetworkView({ width = 800, height = 600, onNodeClick }: NetworkViewProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<SVGGElement>(null);
  const simulationRef = useRef<d3.Simulation<NodeDatum, LinkDatum> | null>(null);
  const nodesRef = useRef<NodeDatum[]>([]);
  
  const cardsMap = useCardStore((state) => state.cards);
  const connectionsMap = useCardStore((state) => state.connections);
  const getConnections = useCardStore((state) => state.getConnections);
  const isDarkMode = useThemeStore((state) => state.isDarkMode);

  const cards = useMemo(() => Array.from(cardsMap.values()), [cardsMap]);
  const connections = useMemo(() => Array.from(connectionsMap.values()), [connectionsMap]);

  const zoomBehaviorRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);

  // Get current theme colors
  const themeColors = isDarkMode ? COLORS.dark : COLORS.light;

  useEffect(() => {
    if (!svgRef.current) return;
    const svg = d3.select(svgRef.current);
    
    if (!containerRef.current) {
      const g = svg.append('g').attr('class', 'network-container');
      containerRef.current = g.node() as SVGGElement;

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
        .force('charge', d3.forceManyBody().strength(-800))
        .force('center', d3.forceCenter(width / 2, height / 2))
        .force('collision', d3.forceCollide<NodeDatum>().radius(d => d.radius + 20))
        .alphaDecay(0.02)
        .velocityDecay(0.3);
    }
  }, [width, height]);

  useEffect(() => {
    if (!containerRef.current || !simulationRef.current) return;

    const g = d3.select(containerRef.current);
    const simulation = simulationRef.current;

    const existingNodesById = new Map(nodesRef.current.map(d => [d.id, d]));
    
    const nodesData: NodeDatum[] = cards.map((card, index) => {
      const existing = existingNodesById.get(card.id);
      
      // If no existing position, initialize with random position in a circle around center
      // This prevents all nodes from starting at (0,0)
      let x = existing?.x;
      let y = existing?.y;
      
      if (x === undefined || y === undefined) {
        const angle = (index / cards.length) * 2 * Math.PI;
        const radius = Math.min(width, height) * 0.3;
        x = width / 2 + Math.cos(angle) * radius;
        y = height / 2 + Math.sin(angle) * radius;
      }
      
      return {
        ...card,
        radius: 24 + (getConnections(card.id).length * 1.5),
        x,
        y,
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
    
    // Use higher alpha for initial layout, lower for updates
    const hasExistingPositions = nodesData.some(d => d.x !== undefined && d.vx !== undefined);
    simulation.alpha(hasExistingPositions ? 0.3 : 1).restart();

    let linkGroup = g.select<SVGGElement>('g.links');
    if (linkGroup.empty()) linkGroup = g.append('g').attr('class', 'links');

    const link = linkGroup.selectAll<SVGLineElement, LinkDatum>('line')
      .data(linksData, d => `${(d.source as NodeDatum).id || d.source}-${(d.target as NodeDatum).id || d.target}`);

    link.exit().remove();
    const linkEnter = link.enter().append('line')
      .attr('stroke', themeColors.linkStroke)
      .attr('stroke-opacity', themeColors.linkOpacity)
      .attr('stroke-width', 1);

    // Update existing links with new theme colors
    const linkMerged = linkEnter.merge(link)
      .attr('stroke', themeColors.linkStroke)
      .attr('stroke-opacity', themeColors.linkOpacity);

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
      .attr('stroke', themeColors.nodeStroke)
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
      .attr('fill', themeColors.labelFill)
      .style('pointer-events', 'none')
      .style('user-select', 'none')
      .style('letter-spacing', '0.05em')
      .style('text-transform', 'uppercase');

    const nodeMerged = nodeEnter.merge(node);

    nodeMerged.select('circle')
      .attr('r', d => d.radius)
      .attr('fill', d => {
        return CATEGORY_COLORS[d.category]?.primary || '#94a3b8';
      })
      .attr('stroke', themeColors.nodeStroke);

    nodeMerged.select('.material-icons')
      .text(d => TYPE_ICONS[d.type])
      .attr('font-size', d => `${d.radius * 0.8}px`);

    nodeMerged.select('.label')
      .text(d => d.title)
      .attr('dy', d => d.radius + 14)
      .attr('fill', themeColors.labelFill);

    simulation.on('tick', () => {
      linkMerged
        .attr('x1', d => (d.source as NodeDatum).x ?? 0)
        .attr('y1', d => (d.source as NodeDatum).y ?? 0)
        .attr('x2', d => (d.target as NodeDatum).x ?? 0)
        .attr('y2', d => (d.target as NodeDatum).y ?? 0);

      nodeMerged.attr('transform', d => `translate(${d.x ?? 0},${d.y ?? 0})`);
    });

  }, [cards, connections, cardsMap, onNodeClick, getConnections, themeColors]);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <svg
        ref={svgRef}
        width={width}
        height={height}
        className="dark-transition"
        style={{
          width: '100%',
          height: '100%',
          background: themeColors.background,
          borderRadius: '12px',
          outline: 'none'
        }}
      />
      
      {/* Legend Overlay */}
      <div className="absolute bottom-4 right-4 flex flex-col gap-4 bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-lg pointer-events-none">
        <div>
          <div className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Categories</div>
          <div className="space-y-2">
            {Object.entries(CATEGORY_COLORS).map(([category, colors]) => (
              <div key={category} className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: colors.primary }} />
                <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300">{category.replace(/_/g, ' ').toLowerCase()}</span>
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
              <span className="material-icons text-slate-400 text-sm">assignment</span>
              <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase">Work Item Types</span>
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
