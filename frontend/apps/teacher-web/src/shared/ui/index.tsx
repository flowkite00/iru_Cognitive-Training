import { faChevronLeft, faChevronRight } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { createContext, createElement, useContext, useId, useState } from 'react';
import type { ButtonHTMLAttributes, CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { ResponsiveContainer } from 'recharts';
import type {
  ResponsiveContainerProps,
  TooltipContentProps,
  TooltipPayloadEntry,
} from 'recharts';

import './styles.css';

type ClassValue = string | false | null | undefined;

function cn(...classes: ClassValue[]) {
  return classes.filter(Boolean).join(' ');
}

type TypographyElement =
  | 'blockquote'
  | 'code'
  | 'div'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'h4'
  | 'li'
  | 'ol'
  | 'p'
  | 'small'
  | 'span'
  | 'ul';

type TypographyVariant =
  | 'blockquote'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'h4'
  | 'inline-code'
  | 'large'
  | 'lead'
  | 'list'
  | 'muted'
  | 'p'
  | 'small';

type TypographyProps = HTMLAttributes<HTMLElement> & {
  as?: TypographyElement;
  variant?: TypographyVariant;
};

export function Typography({
  as = 'p',
  className,
  variant = 'p',
  ...props
}: TypographyProps) {
  return createElement(as, {
    className: cn('ui-typography', `ui-typography--${variant}`, className),
    ...props,
  });
}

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

type CardProps = HTMLAttributes<HTMLDivElement>;

export function Card({ className, ...props }: CardProps) {
  return <div className={cn('ui-card', className)} {...props} />;
}

type ButtonVariant = 'default' | 'outline' | 'ghost' | 'secondary';
type ButtonSize = 'default' | 'sm' | 'lg' | 'icon';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  size?: ButtonSize;
  variant?: ButtonVariant;
};

export function Button({
  className,
  size = 'default',
  type = 'button',
  variant = 'default',
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn('ui-button', `ui-button--${variant}`, `ui-button--${size}`, className)}
      type={type}
      {...props}
    />
  );
}

type BadgeVariant = 'default' | 'secondary' | 'outline';

type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
  variant?: BadgeVariant;
};

export function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  return <span className={cn('ui-badge', `ui-badge--${variant}`, className)} {...props} />;
}

const weekdays = ['일', '월', '화', '수', '목', '금', '토'];

const monthFormatter = new Intl.DateTimeFormat('ko-KR', {
  month: 'long',
  year: 'numeric',
});

type CalendarProps = Omit<HTMLAttributes<HTMLDivElement>, 'onSelect'> & {
  markedDates?: CalendarMark[];
  month: Date;
  onMonthChange: (month: Date) => void;
  onSelect?: (date: Date) => void;
  selected?: Date;
};

type CalendarMark = {
  color: string;
  date: Date;
  label?: string;
  variant?: 'solid' | 'ring';
};

function getMonthDays(month: Date) {
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const firstDay = new Date(year, monthIndex, 1).getDay();

  return Array.from({ length: 42 }, (_, index) => new Date(year, monthIndex, index - firstDay + 1));
}

function isSameDay(left?: Date, right?: Date) {
  if (!left || !right) {
    return false;
  }

  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate()
  );
}

function getMarkedDate(day: Date, markedDates: CalendarMark[]) {
  return markedDates.find((markedDate) => isSameDay(day, markedDate.date));
}

export function Calendar({
  className,
  markedDates = [],
  month,
  onMonthChange,
  onSelect,
  selected,
  ...props
}: CalendarProps) {
  const days = getMonthDays(month);
  const [rippleDayTime, setRippleDayTime] = useState<number | null>(null);
  const today = new Date();

  const moveMonth = (offset: number) => {
    onMonthChange(new Date(month.getFullYear(), month.getMonth() + offset, 1));
  };

  const selectDay = (day: Date) => {
    const dayTime = day.getTime();

    setRippleDayTime(null);
    window.requestAnimationFrame(() => setRippleDayTime(dayTime));
    onSelect?.(day);
  };

  return (
    <div className={cn('ui-calendar', className)} {...props}>
      <div className="ui-calendar__header">
        <Button
          aria-label="이전 달"
          className="ui-calendar__nav-button"
          onClick={() => moveMonth(-1)}
          size="icon"
          variant="outline"
        >
          <FontAwesomeIcon aria-hidden="true" icon={faChevronLeft} />
        </Button>
        <Typography as="h2" className="ui-calendar__caption" variant="h2">
          {monthFormatter.format(month)}
        </Typography>
        <Button
          aria-label="다음 달"
          className="ui-calendar__nav-button"
          onClick={() => moveMonth(1)}
          size="icon"
          variant="outline"
        >
          <FontAwesomeIcon aria-hidden="true" icon={faChevronRight} />
        </Button>
      </div>

      <div className="ui-calendar__weekdays" aria-hidden="true">
        {weekdays.map((weekday) => (
          <span key={weekday}>{weekday}</span>
        ))}
      </div>

      <div className="ui-calendar__grid">
        {days.map((day) => {
          const dayTime = day.getTime();
          const isOutside = day.getMonth() !== month.getMonth();
          const isSelected = isSameDay(day, selected);
          const isToday = isSameDay(day, today);
          const markedDate = getMarkedDate(day, markedDates);
          const markLabel = markedDate && !isOutside ? `, ${markedDate.label ?? '표시됨'}` : '';

          return (
            <button
              aria-label={`${monthFormatter.format(day)} ${day.getDate()}일${markLabel}`}
              aria-pressed={isSelected}
              className={cn(
                'ui-calendar__day',
                isOutside && 'ui-calendar__day--outside',
                isToday && 'ui-calendar__day--today',
                markedDate && !isOutside && 'ui-calendar__day--marked',
                markedDate?.variant === 'ring' && !isOutside && 'ui-calendar__day--mark-ring',
                isSelected && 'ui-calendar__day--selected',
                rippleDayTime === dayTime && 'ui-calendar__day--ripple',
              )}
              key={day.toISOString()}
              onAnimationEnd={() => {
                if (rippleDayTime === dayTime) {
                  setRippleDayTime(null);
                }
              }}
              onClick={() => selectDay(day)}
              style={
                markedDate
                  ? ({ '--calendar-mark-color': markedDate.color } as CSSProperties)
                  : undefined
              }
              type="button"
            >
              <span>{day.getDate()}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
