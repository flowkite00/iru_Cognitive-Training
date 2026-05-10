import { createContext, useContext, useId } from 'react';
import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { ResponsiveContainer } from 'recharts';
import type {
  ResponsiveContainerProps,
  TooltipContentProps,
  TooltipPayloadEntry,
} from 'recharts';

import { cn } from '@/shared/lib/utils';

export type ChartConfig = Record<
  string,
  {
    color?: string;
    label?: ReactNode;
  }
>;

type ChartContextValue = {
  config: ChartConfig;
};

const ChartContext = createContext<ChartContextValue | null>(null);

function useChart() {
  const context = useContext(ChartContext);

  if (!context) {
    throw new Error('Chart components must be used inside ChartContainer.');
  }

  return context;
}

type ChartContainerProps = HTMLAttributes<HTMLDivElement> & {
  children: ResponsiveContainerProps['children'];
  config: ChartConfig;
};

export function ChartContainer({
  children,
  className,
  config,
  id,
  style,
  ...props
}: ChartContainerProps) {
  const uniqueId = useId();
  const chartId = `chart-${id ?? uniqueId.replace(/:/g, '')}`;
  const chartStyle = Object.entries(config).reduce(
    (styles, [key, item]) => {
      if (item.color) {
        styles[`--color-${key}`] = item.color;
      }

      return styles;
    },
    { ...style } as CSSProperties & Record<`--${string}`, string | number | undefined>,
  );

  return (
    <ChartContext.Provider value={{ config }}>
      <div className={cn('ui-chart', className)} data-chart={chartId} style={chartStyle} {...props}>
        <ResponsiveContainer height="100%" minHeight={1} minWidth={1} width="100%">
          {children}
        </ResponsiveContainer>
      </div>
    </ChartContext.Provider>
  );
}

type ChartTooltipContentProps = Partial<TooltipContentProps> & {
  className?: string;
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

export function ChartTooltipContent({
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
    <div className={cn('ui-chart-tooltip', className)}>
      {tooltipLabel ? <div className="ui-chart-tooltip__label">{tooltipLabel}</div> : null}
      <div className="ui-chart-tooltip__items">
        {payload.map((item, index) => {
          const itemConfig = getPayloadConfig(config, item, nameKey);
          const indicatorColor = itemConfig?.color ?? item.color ?? item.stroke ?? item.fill;
          const itemKey = getDisplayValue(item.dataKey) ?? getDisplayValue(item.name) ?? index;
          let itemLabel: ReactNode =
            itemConfig?.label ?? getDisplayValue(item.name) ?? getDisplayValue(item.dataKey);
          let itemValue: ReactNode = formatChartValue(item.value);

          if (formatter && item.value !== undefined && item.name !== undefined) {
            const formatted = formatter(item.value, item.name, item, index, payload);

            if (Array.isArray(formatted)) {
              [itemValue, itemLabel] = formatted;
            } else if (formatted !== undefined && formatted !== null) {
              itemValue = formatted;
            }
          }

          return (
            <div className="ui-chart-tooltip__item" key={`${itemKey}`}>
              {hideIndicator ? null : (
                <span
                  className={cn(
                    'ui-chart-tooltip__indicator',
                    `ui-chart-tooltip__indicator--${indicator}`,
                  )}
                  style={
                    {
                      '--chart-indicator-color': indicatorColor,
                    } as CSSProperties
                  }
                />
              )}
              <div className="ui-chart-tooltip__text">
                <span className="ui-chart-tooltip__name">{itemLabel}</span>
                {itemValue !== undefined && itemValue !== null ? (
                  <span className="ui-chart-tooltip__value">{itemValue}</span>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
