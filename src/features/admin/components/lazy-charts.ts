import { lazy } from "react";

// The charts, each loaded on first render (ADR-020): recharts stays out of the admin's first load
// and never loads while a ChartCard shows its table view. ChartCard provides the Suspense frame.

export type { RankingItem, TrendPoint, ValueFormat } from "./charts";

const load = () => import("./charts");

export const TrendChart = lazy(() => load().then((module) => ({ default: module.TrendChart })));
export const RankingChart = lazy(() => load().then((module) => ({ default: module.RankingChart })));
export const ColumnChart = lazy(() => load().then((module) => ({ default: module.ColumnChart })));
