import type { ReactNode } from "react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  LabelList,
  Line,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { useMediaQuery } from "../lib/use-media-query";

// The admin's charts, drawn with recharts (ADR-020). Never import this file directly: use
// ./lazy-charts, so recharts (with Redux Toolkit, Immer and d3) loads only when a chart is on
// screen. Each chart fills its ChartCard's fixed-height frame.
//
// Colours follow DESIGN_SYSTEM.md §9.6: forest for the period, gold for the comparison, neutral
// ink for context. Recharts sets them as SVG attributes, so they are the token hex values (from
// src/styles/app.css) rather than CSS variables. Each passes 3:1 against white (WCAG 1.4.11);
// the comparison line is also dashed, so colour isn't the only difference.
const COLORS = {
  primary: "#047857", // forest-700
  primaryFill: "#ddeee3", // forest-100
  comparison: "#854d0e", // gold-800
  context: "#8a968d", // ink-400
  grid: "#dce3dc", // line
  axis: "#647067", // ink-600
  ink: "#17211c", // ink-900
} as const;

const AXIS_TICK = { fill: COLORS.axis, fontSize: 12 };
const TOOLTIP_STYLE = {
  borderRadius: 12,
  border: `1px solid ${COLORS.grid}`,
  boxShadow: "0 8px 24px -12px rgb(2 44 34 / 0.24)",
  fontSize: 13,
};

export type ValueFormat = (value: number) => string;

function useAnimate(): boolean {
  return !useMediaQuery("(prefers-reduced-motion: reduce)", false);
}

function tooltipFormatter(format: ValueFormat) {
  return (value: unknown, name: unknown): [ReactNode, ReactNode] => [
    format(Number(value)),
    String(name),
  ];
}

export interface TrendPoint {
  /** The x-axis label, e.g. "4 Dec". */
  label: string;
  value: number;
  /** The same position in the comparison period. */
  comparison?: number;
}

/** A trend over time (sales trend), with the comparison period as a dashed line. */
export function TrendChart({
  data,
  seriesLabel,
  comparisonLabel,
  format,
  formatAxis = format,
}: {
  data: readonly TrendPoint[];
  seriesLabel: string;
  comparisonLabel?: string;
  format: ValueFormat;
  formatAxis?: ValueFormat;
}) {
  const animate = useAnimate();
  const hasComparison = data.some((point) => point.comparison !== undefined);
  return (
    <ComposedChart
      responsive
      data={[...data]}
      margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
      style={{ width: "100%", height: "100%" }}
    >
      <CartesianGrid vertical={false} stroke={COLORS.grid} />
      <XAxis
        dataKey="label"
        tickLine={false}
        axisLine={{ stroke: COLORS.grid }}
        tick={AXIS_TICK}
        minTickGap={24}
      />
      <YAxis
        tickLine={false}
        axisLine={false}
        tick={AXIS_TICK}
        tickFormatter={(value: number) => formatAxis(value)}
        width="auto"
      />
      <Tooltip formatter={tooltipFormatter(format)} contentStyle={TOOLTIP_STYLE} />
      <Area
        type="monotone"
        dataKey="value"
        name={seriesLabel}
        stroke={COLORS.primary}
        strokeWidth={2}
        fill={COLORS.primaryFill}
        fillOpacity={0.6}
        isAnimationActive={animate}
      />
      {hasComparison ? (
        <Line
          type="monotone"
          dataKey="comparison"
          name={comparisonLabel ?? "Comparison"}
          stroke={COLORS.comparison}
          strokeWidth={2}
          strokeDasharray="5 4"
          dot={false}
          isAnimationActive={animate}
        />
      ) : null}
    </ComposedChart>
  );
}

export interface RankingItem {
  label: string;
  value: number;
}

/** A ranking (best sellers, top customers): horizontal bars with the value printed at the end. */
export function RankingChart({
  data,
  format,
}: {
  data: readonly RankingItem[];
  format: ValueFormat;
}) {
  const animate = useAnimate();
  return (
    <BarChart
      responsive
      layout="vertical"
      data={[...data]}
      margin={{ top: 0, right: 72, bottom: 0, left: 0 }}
      style={{ width: "100%", height: "100%" }}
    >
      <XAxis type="number" hide />
      <YAxis
        type="category"
        dataKey="label"
        tickLine={false}
        axisLine={false}
        tick={{ ...AXIS_TICK, fill: COLORS.ink }}
        width={132}
      />
      <Bar
        dataKey="value"
        fill={COLORS.primary}
        radius={[0, 6, 6, 0]}
        maxBarSize={22}
        isAnimationActive={animate}
      >
        <LabelList
          dataKey="value"
          position="right"
          formatter={(value: unknown) => format(Number(value))}
          fill={COLORS.ink}
          fontSize={12}
        />
      </Bar>
    </BarChart>
  );
}

/** Counts per day or per step (orders per day, the shop funnel), optionally with a comparison. */
export function ColumnChart({
  data,
  seriesLabel,
  comparisonLabel,
  format,
}: {
  data: readonly TrendPoint[];
  seriesLabel: string;
  comparisonLabel?: string;
  format: ValueFormat;
}) {
  const animate = useAnimate();
  const hasComparison = data.some((point) => point.comparison !== undefined);
  return (
    <BarChart
      responsive
      data={[...data]}
      margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
      style={{ width: "100%", height: "100%" }}
    >
      <CartesianGrid vertical={false} stroke={COLORS.grid} />
      <XAxis
        dataKey="label"
        tickLine={false}
        axisLine={{ stroke: COLORS.grid }}
        tick={AXIS_TICK}
        minTickGap={16}
      />
      <YAxis
        allowDecimals={false}
        tickLine={false}
        axisLine={false}
        tick={AXIS_TICK}
        tickFormatter={(value: number) => format(value)}
        width="auto"
      />
      <Tooltip
        formatter={tooltipFormatter(format)}
        contentStyle={TOOLTIP_STYLE}
        cursor={{ fill: COLORS.primaryFill, fillOpacity: 0.5 }}
      />
      {hasComparison ? (
        <Bar
          dataKey="comparison"
          name={comparisonLabel ?? "Comparison"}
          fill={COLORS.context}
          radius={[4, 4, 0, 0]}
          isAnimationActive={animate}
        />
      ) : null}
      <Bar
        dataKey="value"
        name={seriesLabel}
        fill={COLORS.primary}
        radius={[4, 4, 0, 0]}
        isAnimationActive={animate}
      />
    </BarChart>
  );
}
