import { describe, expect, it } from "vitest";
import { Category, ConnectionType } from "@/types";
import type { LayoutData } from "@/components/NetworkView/layout/types";
import { measureLayout } from "./layoutQuality";

function node(id: string, x: number, y: number, group?: string) {
  return {
    id,
    cardCategory: Category.TEAMS_UNITS,
    x,
    y,
    width: 80,
    height: 40,
    groupId: group,
  } as LayoutData["nodes"][number];
}

function link(id: string, source: number, target: number) {
  return {
    id,
    source,
    target,
    connection: {
      id,
      sourceCardId: "a",
      targetCardId: "b",
      direction: "BIDIRECTIONAL",
      type: ConnectionType.INFORMS,
      createdAt: new Date(0),
    },
  } as LayoutData["links"][number];
}

describe("measureLayout", () => {
  it("counts crossings, overlapping nodes and edge length", () => {
    const data: LayoutData = {
      nodes: [
        node("a", 0, 0),
        node("b", 200, 200),
        node("c", 0, 200),
        node("d", 200, 0),
      ],
      links: [link("1", 0, 1), link("2", 2, 3)],
      groups: [],
    };

    const metrics = measureLayout(data);
    expect(metrics.crossings).toBe(1);
    expect(metrics.nodeOverlaps).toBe(0);
    expect(metrics.totalEdgeLength).toBeGreaterThan(0);
    expect(metrics.groupContainmentViolations).toBe(0);
  });

  it("reports overlapping cards", () => {
    const data: LayoutData = {
      nodes: [node("a", 0, 0), node("b", 10, 10)],
      links: [],
      groups: [],
    };
    expect(measureLayout(data).nodeOverlaps).toBe(1);
  });
});
