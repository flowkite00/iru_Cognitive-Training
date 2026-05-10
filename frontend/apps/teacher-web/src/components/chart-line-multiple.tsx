"use client"

import { CartesianGrid, Line, LineChart, XAxis } from "recharts"

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/shared/ui/primitives/chart"

export const description = "A multiple line chart"

export type ChartLineMultipleDatum = {
  attentionScore: number
  correctRate: number
  problem: string
}

const chartData: ChartLineMultipleDatum[] = [
  { attentionScore: 76, correctRate: 68, problem: "1" },
  { attentionScore: 82, correctRate: 72, problem: "2" },
  { attentionScore: 70, correctRate: 64, problem: "3" },
  { attentionScore: 88, correctRate: 84, problem: "4" },
  { attentionScore: 74, correctRate: 71, problem: "5" },
  { attentionScore: 79, correctRate: 78, problem: "6" },
]

const chartConfig = {
  attentionScore: {
    label: "집중 유지",
    color: "var(--chart-1)",
  },
  correctRate: {
    label: "정답률",
    color: "var(--chart-2)",
  },
} satisfies ChartConfig

type ChartLineMultipleProps = {
  className?: string
  config?: ChartConfig
  data?: ChartLineMultipleDatum[]
  xAxisFormatter?: (value: string) => string
}

export function ChartLineMultiple({
  className,
  config = chartConfig,
  data = chartData,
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
        <Line
          dataKey="attentionScore"
          type="monotone"
          stroke="var(--color-attentionScore)"
          strokeWidth={2}
          dot={false}
        />
        <Line
          dataKey="correctRate"
          type="monotone"
          stroke="var(--color-correctRate)"
          strokeWidth={2}
          dot={false}
        />
      </LineChart>
    </ChartContainer>
  )
}
