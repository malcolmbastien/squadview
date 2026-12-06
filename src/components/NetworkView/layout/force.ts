import * as d3 from "d3";
import * as cola from "webcola";
import { LAYOUT_CONSTANTS } from "@/constants";
import type { LayoutHandle, LayoutInput, LayoutStrategy } from "./types";

/** WebCola force/stress layout, preserving the original graph behaviour. */
export const forceStrategy: LayoutStrategy = {
  id: "force",
  label: "Force",
  description: "Stress-directed layout with group containment and node dragging.",

  compute(input: LayoutInput): LayoutHandle {
    const { data, width, height, previousPositions } = input;

    // Stable incremental layout seeds from the last settled positions, but the
    // solver is allowed to correct them: pinning the first frame was leaving
    // the graph in a half-settled state until the user dragged something.
    data.nodes.forEach((node) => {
      const saved = previousPositions[node.id];
      if (saved) {
        node.x = saved.x;
        node.y = saved.y;
      } else {
        // Place new nodes beside their already-positioned neighbours.
        const index = data.nodes.indexOf(node);
        const neighbourIds = data.links
          .filter((link) => link.source === index || link.target === index)
          .map((link) =>
            data.nodes[link.source === index ? link.target : link.source]
          )
          .filter((other) => other && previousPositions[other.id]);
        if (neighbourIds.length > 0) {
          const cx = neighbourIds.reduce((sum, n) => sum + n.x, 0) / neighbourIds.length;
          const cy = neighbourIds.reduce((sum, n) => sum + n.y, 0) / neighbourIds.length;
          node.x = cx + 120;
          node.y = cy + 60;
        }
      }
      node.fixed = 0;
    });

    const d3cola = cola
      .d3adaptor(d3)
      .linkDistance(LAYOUT_CONSTANTS.DEFAULT_EDGE_LENGTH)
      .avoidOverlaps(true)
      .handleDisconnected(true)
      .size([width, height]);

    d3cola.nodes(data.nodes as unknown as cola.Node[]);
    d3cola.links(data.links as unknown as cola.Link<cola.Node>[]);
    if (data.groups.length > 0) {
      d3cola.groups(data.groups as unknown as cola.Group[]);
    }
    d3cola.symmetricDiffLinkLengths(LAYOUT_CONSTANTS.DEFAULT_EDGE_LENGTH);

    // Warm up synchronously, then continue the normal timer-driven settle so
    // the first visible frame is not a half-solved static layout.
    d3cola.start(200, 50, 50);

    return {
      resume: () => d3cola.resume(),
      stop: () => {
        d3cola.stop();
        d3cola.nodes([]);
        d3cola.links([]);
        d3cola.groups([]);
      },
      onTick: (listener) => d3cola.on("tick", listener),
    };
  },
};
