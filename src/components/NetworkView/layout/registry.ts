import { forceStrategy } from "./force";
import type { LayoutMode, LayoutStrategy } from "./types";

const strategies: Record<LayoutMode, LayoutStrategy> = {
  force: forceStrategy,
};

export function getLayoutStrategy(mode: LayoutMode): LayoutStrategy {
  return strategies[mode] ?? strategies.force;
}

export function registerLayoutStrategy(strategy: LayoutStrategy): void {
  strategies[strategy.id] = strategy;
}

export function listLayoutStrategies(): LayoutStrategy[] {
  return Object.values(strategies);
}
