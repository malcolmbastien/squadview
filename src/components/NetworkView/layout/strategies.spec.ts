import { describe, expect, it } from "vitest";
import { getLayoutStrategy, listLayoutStrategies } from "./registry";
import { forceStrategy } from "./force";

describe("layout strategies", () => {
  it("registers the force layout", () => {
    expect(listLayoutStrategies().map((strategy) => strategy.id)).toEqual([
      "force",
    ]);
    expect(getLayoutStrategy("force")).toBe(forceStrategy);
  });
});
