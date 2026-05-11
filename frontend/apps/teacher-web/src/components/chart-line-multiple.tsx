"use client"

import { CartesianGrid, Line, LineChart, XAxis } from "recharts"

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/shared/ui/primitives/chart"

export const description = "A multiple line chart"

export type ChartLineDataKey = "attentionScore" | "reactionSpeed"

export type ChartLineMultipleDatum = {
  attentionScore?: number
  problem: string
  reactionSpeed?: number
}

const chartData: ChartLineMultipleDatum[] = [
  { attentionScore: 76, problem: "1", reactionSpeed: 62 },
  { attentionScore: 82, problem: "2", reactionSpeed: 71 },
  { attentionScore: 70, problem: "3", reactionSpeed: 54 },
  { attentionScore: 88, problem: "4", reactionSpeed: 83 },
  { attentionScore: 74, problem: "5", reactionSpeed: 67 },
  { attentionScore: 79, problem: "6", reactionSpeed: 76 },
]

const chartConfig = {
  attentionScore: {
    label: "집중도",
    color: "var(--chart-1)",
  },
  reactionSpeed: {
    label: "반응속도",
    color: "var(--chart-2)",
  },
} satisfies ChartConfig

type ChartLineMultipleProps = {
  className?: string
  config?: ChartConfig
  data?: ChartLineMultipleDatum[]
  seriesKeys?: ChartLineDataKey[]
  xAxisFormatter?: (value: string) => string
}

export function ChartLineMultiple({
  className,
  config = chartConfig,
  data = chartData,
  seriesKeys = ["attentionScore", "reactionSpeed"],
  xAxisFormatter = (value) => value,
}: ChartLineMultipleProps) {
  return (
    <ChartContainer config={config} className={className}>
      <LineChart
        accessibilityLayer
        data={data}
        margin={{
          left: 12,
          right: 12,
        }}
      >
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="problem"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          tickFormatter={(value) => xAxisFormatter(String(value))}
        />
        <ChartTooltip
          cursor={false}
          content={<ChartTooltipContent />}
        />
        {seriesKeys.map((dataKey) => (
          <Line
            dataKey={dataKey}
            dot={false}
            key={dataKey}
            stroke={`var(--color-${dataKey})`}
            strokeWidth={2}
            type="monotone"
          />
        ))}
      </LineChart>
    </ChartContainer>
  )
}
