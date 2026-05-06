import * as React from 'react';
import { ResponsiveContainer, Tooltip as RechartsTooltip } from 'recharts';
import type {
  ResponsiveContainerProps,
  TooltipContentProps,
  TooltipPayloadEntry,
} from 'recharts';

import { cn } from '@/lib/utils';

export type ChartConfig = Record<
  string,
  {
    color?: string;
    label?: React.ReactNode;
  }
>;

type ChartContextValue = {
  config: ChartConfig;
};

const ChartContext = React.createContext<ChartContextValue | null>(null);

function useChart() {
  const context = React.useContext(ChartContext);

  if (!context) {
    throw new Error('useChart must be used within a <ChartContainer />');
  }

  return context;
}

type ChartContainerProps = React.ComponentProps<'div'> & {
  children: ResponsiveContainerProps['children'];
  config: ChartConfig;
};

function ChartContainer({ children, className, config, id, style, ...props }: ChartContainerProps) {
  const uniqueId = React.useId();
  const chartId = `chart-${id ?? uniqueId.replace(/:/g, '')}`;
  const chartStyle = Object.entries(config).reduce(
    (styles, [key, item]) => {
      if (item.color) {
        styles[`--color-${key}`] = item.color;
      }

      return styles;
    },
    { ...style } as React.CSSProperties & Record<`--${string}`, string | number | undefined>,
  );

  return (
    <ChartContext.Provider value={{ config }}>
      <div
        className={cn(
          "flex aspect-video justify-center text-xs [&_.recharts-cartesian-axis-tick_text]:fill-muted-foreground [&_.recharts-cartesian-grid_line[stroke='#ccc']]:stroke-border/50 [&_.recharts-curve.recharts-tooltip-cursor]:stroke-border [&_.recharts-dot[stroke='#fff']]:stroke-transparent [&_.recharts-layer]:outline-hidden [&_.recharts-polar-grid_[stroke='#ccc']]:stroke-border [&_.recharts-radial-bar-background-sector]:fill-muted [&_.recharts-rectangle.recharts-tooltip-cursor]:fill-muted [&_.recharts-reference-line_[stroke='#ccc']]:stroke-border [&_.recharts-sector]:outline-hidden [&_.recharts-sector[stroke='#fff']]:stroke-transparent [&_.recharts-surface]:outline-hidden",
          className,
        )}
        data-chart={chartId}
        data-slot="chart"
        style={chartStyle}
        {...props}
      >
        <ResponsiveContainer>{children}</ResponsiveContainer>
      </div>
    </ChartContext.Provider>
  );
}

const ChartTooltip = RechartsTooltip;

type ChartTooltipContentProps = Partial<TooltipContentProps> &
  React.ComponentProps<'div'> & {
    hideIndicator?: boolean;
    hideLabel?: boolean;
    indicator?: 'dot' | 'line';
    labelKey?: string;
    nameKey?: string;
  };

function getPayloadConfig(
  config: ChartConfig,
  item: TooltipPayloadEntry,
  keyOverride?: string,
) {
  const payload = item.payload && typeof item.payload === 'object' ? item.payload : undefined;
  const payloadValue =
    payload && keyOverride ? (payload as Record<string, unknown>)[keyOverride] : undefined;
  const key = [payloadValue, item.dataKey, item.name].find(
    (value) => typeof value === 'string' || typeof value === 'number',
  );

  return key === undefined ? undefined : config[String(key)];
}

function formatChartValue(value: TooltipPayloadEntry['value']) {
  if (Array.isArray(value)) {
    return value.join(' - ');
  }

  return value;
}

function getDisplayValue(value: unknown) {
  return typeof value === 'string' || typeof value === 'number' ? value : undefined;
}

function ChartTooltipContent({
  active,
  className,
  formatter,
  hideIndicator = false,
  hideLabel = false,
  indicator = 'dot',
  label,
  labelFormatter,
  labelKey,
  nameKey,
  payload,
}: ChartTooltipContentProps) {
  const { config } = useChart();

  if (!active || !payload?.length) {
    return null;
  }

  const firstItemConfig = getPayloadConfig(config, payload[0], labelKey);
  const tooltipLabel = hideLabel
    ? null
    : labelFormatter
      ? labelFormatter(label, payload)
      : firstItemConfig?.label && labelKey
        ? firstItemConfig.label
        : label;

  return (
    <div
      className={cn(
        'border-border/50 bg-background grid min-w-[8rem] items-start gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs shadow-xl',
        className,
      )}
    >
      {tooltipLabel ? (
        <div className="text-foreground font-medium">{tooltipLabel}</div>
      ) : null}
      <div className="grid gap-1.5">
        {payload.map((item, index) => {
          const itemConfig = getPayloadConfig(config, item, nameKey);
          const indicatorColor = itemConfig?.color ?? item.color ?? item.stroke ?? item.fill;
          const itemKey = getDisplayValue(item.dataKey) ?? getDisplayValue(item.name) ?? index;
          let itemLabel: React.ReactNode =
            itemConfig?.label ?? getDisplayValue(item.name) ?? getDisplayValue(item.dataKey);
          let itemValue: React.ReactNode = formatChartValue(item.value);

          if (formatter && item.value !== undefined && item.name !== undefined) {
            const formatted = formatter(item.value, item.name, item, index, payload);

            if (Array.isArray(formatted)) {
              [itemValue, itemLabel] = formatted;
            } else if (formatted !== undefined && formatted !== null) {
              itemValue = formatted;
            }
          }

          return (
            <div className="flex min-w-0 items-center gap-2" key={`${itemKey}`}>
              {hideIndicator ? null : (
                <span
                  className={cn(
                    'shrink-0 rounded-[2px] border-(--color-border) bg-(--color-bg)',
                    indicator === 'dot' && 'size-2.5',
                    indicator === 'line' && 'h-0.5 w-3',
                  )}
                  style={
                    {
                      '--color-bg': indicatorColor,
                      '--color-border': indicatorColor,
                    } as React.CSSProperties
                  }
                />
              )}
              <div className="flex min-w-0 flex-1 items-baseline justify-between gap-2">
                <span className="text-muted-foreground truncate">{itemLabel}</span>
                {itemValue !== undefined && itemValue !== null ? (
                  <span className="text-foreground font-mono font-medium tabular-nums">
                    {itemValue}
                  </span>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export { ChartContainer, ChartTooltip, ChartTooltipContent };
