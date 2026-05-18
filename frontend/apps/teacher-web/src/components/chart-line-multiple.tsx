"use client"

import { useState } from "react"
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts"

import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from "@/shared/ui/primitives/chart"

export const description = "A multiple line chart"

export type ChartLineDataKey = "attentionScore" | "reactionSeconds"

export type ChartLineMultipleDatum = {
  attentionScore?: number
  problem: string
  reactionSeconds?: number | null
}

const chartData: ChartLineMultipleDatum[] = [
  { attentionScore: 76, problem: "1", reactionSeconds: 3.8 },
  { attentionScore: 82, problem: "2", reactionSeconds: 2.9 },
  { attentionScore: 70, problem: "3", reactionSeconds: 4.6 },
  { attentionScore: 88, problem: "4", reactionSeconds: 1.7 },
  { attentionScore: 74, problem: "5", reactionSeconds: 3.3 },
  { attentionScore: 79, problem: "6", reactionSeconds: 2.4 },
]

const chartConfig = {
  attentionScore: {
    label: "집중도",
    color: "var(--chart-1)",
  },
  reactionSeconds: {
    label: "반응속도",
    color: "var(--chart-2)",
  },
} satisfies ChartConfig

type ChartLineMultipleProps = {
  activeProblem?: string | null
  className?: string
  config?: ChartConfig
  data?: ChartLineMultipleDatum[]
  hideXAxis?: boolean
  onActiveProblemChange?: (problem: string | null) => void
  seriesKeys?: ChartLineDataKey[]
  tooltipKeys?: ChartLineDataKey[]
  xAxisFormatter?: (value: string) => string
}

export function ChartLineMultiple({
  activeProblem,
  className,
  config = chartConfig,
  data = chartData,
  hideXAxis = false,
  onActiveProblemChange,
  seriesKeys = ["attentionScore", "reactionSeconds"],
  tooltipKeys = seriesKeys,
  xAxisFormatter = (value) => value,
}: ChartLineMultipleProps) {
  const [internalActiveProblem, setInternalActiveProblem] = useState<string | null>(null)
  const isControlled = activeProblem !== undefined || onActiveProblemChange !== undefined
  const visibleActiveProblem = isControlled ? activeProblem ?? null : internalActiveProblem
  const setVisibleActiveProblem = onActiveProblemChange ?? setInternalActiveProblem
  const hasAttention = seriesKeys.includes("attentionScore")
  const hasReaction = seriesKeys.includes("reactionSeconds")
  const attentionDomain = getPaddedDomain(data, "attentionScore", {
    fallback: [0, 100],
    max: 100,
    min: 0,
    minPadding: 4,
    minSpan: 12,
  })
  const reactionDomain = getPaddedDomain(data, "reactionSeconds", {
    fallback: [0, 1],
    min: 0,
    minPadding: 0.2,
    minSpan: 1,
  })

  return (
    <ChartContainer config={config} className={className}>
      <LineChart
        accessibilityLayer
        data={data}
        margin={{
          left: 0,
          right: 12,
        }}
        onMouseLeave={() => setVisibleActiveProblem(null)}
        onMouseMove={(state) => {
          const problem = getActiveProblemFromMouseState(state)

          if (problem) {
            setVisibleActiveProblem(problem)
          }
        }}
      >
        <CartesianGrid vertical={false} />
        {hasAttention ? (
          <YAxis
            axisLine={false}
            domain={attentionDomain}
            tickFormatter={(value) => `${Math.round(Number(value))}점`}
            tickLine={false}
            tickMargin={10}
            tickCount={3}
            width={54}
            yAxisId="attention"
          />
        ) : null}
        {hasReaction ? (
          <YAxis
            axisLine={false}
            domain={reactionDomain}
            orientation={hasAttention ? "right" : "left"}
            tickFormatter={(value) => `${formatSecondsTick(Number(value))}초`}
            tickLine={false}
            tickMargin={10}
            tickCount={3}
            width={58}
            yAxisId="reaction"
          />
        ) : null}
        {hideXAxis ? null : (
          <XAxis
            dataKey="problem"
            tickLine={false}
            axisLine={false}
            tickMargin={10}
            tickFormatter={(value) => xAxisFormatter(String(value))}
          />
        )}
        <ChartTooltip
          cursor={false}
          content={<ChartLineMultipleTooltip config={config} tooltipKeys={tooltipKeys} />}
        />
        {seriesKeys.map((dataKey) => (
          <Line
            dataKey={dataKey}
            activeDot={(props) => renderActiveDot(props, visibleActiveProblem, dataKey)}
            dot={(props) => renderActiveDot(props, visibleActiveProblem, dataKey)}
            key={dataKey}
            stroke={`var(--color-${dataKey})`}
            strokeWidth={2.4}
            type="monotone"
            yAxisId={dataKey === "reactionSeconds" ? "reaction" : "attention"}
          />
        ))}
      </LineChart>
    </ChartContainer>
  )
}

type ChartLineMultipleTooltipProps = {
  active?: boolean
  config: ChartConfig
  payload?: Array<{ payload?: ChartLineMultipleDatum }>
  tooltipKeys: ChartLineDataKey[]
}

function ChartLineMultipleTooltip({
  active,
  config,
  payload,
  tooltipKeys,
}: ChartLineMultipleTooltipProps) {
  const datum = payload?.[0]?.payload

  if (!active || !datum) {
    return null
  }

  return (
    <div className="grid min-w-[11rem] items-start gap-2 rounded-lg border border-border/50 bg-background px-3.5 py-3 text-[0.95rem] shadow-xl">
      <div className="font-medium">{datum.problem}번 문항</div>
      <div className="grid gap-1.5">
        {tooltipKeys.map((key) => {
          const value = datum[key]

          if (value == null) {
            return null
          }

          return (
            <div className="flex items-center gap-2" key={key}>
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                style={{ backgroundColor: `var(--color-${key})` }}
              />
              <span className="text-muted-foreground">{config[key]?.label ?? key}</span>
              <span className="ml-auto font-mono font-medium text-foreground tabular-nums">
                {formatChartTooltipValue(key, value)}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

type ActiveDotProps = {
  cx?: number
  cy?: number
  payload?: ChartLineMultipleDatum
}

function renderActiveDot(
  props: ActiveDotProps,
  activeProblem: string | null,
  dataKey: ChartLineDataKey,
) {
  if (
    !activeProblem ||
    props.payload?.problem !== activeProblem ||
    typeof props.cx !== "number" ||
    typeof props.cy !== "number"
  ) {
    return null
  }

  return (
    <circle
      cx={props.cx}
      cy={props.cy}
      fill={`var(--color-${dataKey})`}
      r={5.5}
      stroke="var(--background)"
      strokeWidth={3}
    />
  )
}

type ChartMouseState = {
  activeLabel?: string | number
  activePayload?: Array<{ payload?: ChartLineMultipleDatum }>
}

function getActiveProblemFromMouseState(state: unknown) {
  const chartState = state as ChartMouseState

  return chartState.activePayload?.[0]?.payload?.problem ?? (
    chartState.activeLabel == null ? null : String(chartState.activeLabel)
  )
}

function formatChartTooltipValue(key: ChartLineDataKey, value: number) {
  if (key === "reactionSeconds") {
    return `${formatSecondsTick(value)}초`
  }

  return `${Math.round(value)}점`
}

type DomainOptions = {
  fallback: [number, number]
  max?: number
  min?: number
  minPadding: number
  minSpan: number
}

function getPaddedDomain(
  data: ChartLineMultipleDatum[],
  key: ChartLineDataKey,
  options: DomainOptions,
): [number, number] {
  const values = data
    .map((item) => item[key])
    .filter((value): value is number => typeof value === "number" && Number.isFinite(value))

  if (values.length === 0) {
    return options.fallback
  }

  const minValue = Math.min(...values)
  const maxValue = Math.max(...values)
  const center = (minValue + maxValue) / 2
  const spread = Math.max(maxValue - minValue, options.minSpan)
  const padding = Math.max(options.minPadding, spread * 0.22)
  const rawLower = Math.min(minValue, center - spread / 2) - padding
  const rawUpper = Math.max(maxValue, center + spread / 2) + padding
  const lower = roundAxisValue(Math.max(options.min ?? Number.NEGATIVE_INFINITY, rawLower))
  const upper = roundAxisValue(Math.min(options.max ?? Number.POSITIVE_INFINITY, rawUpper))

  if (lower === upper) {
    return [
      roundAxisValue(Math.max(options.min ?? Number.NEGATIVE_INFINITY, lower - options.minPadding)),
      roundAxisValue(Math.min(options.max ?? Number.POSITIVE_INFINITY, upper + options.minPadding)),
    ]
  }

  return [lower, upper]
}

function roundAxisValue(value: number) {
  return Math.round(value * 10) / 10
}

function formatSecondsTick(value: number) {
  return value.toLocaleString(undefined, {
    maximumFractionDigits: value >= 10 ? 1 : 1,
    minimumFractionDigits: 0,
  })
}
