'use client';

import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts';

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/component-library/chart';
import type { WeekPoint } from '@/lib/profileMetrics';

type Metric = 'speed' | 'accuracy';

const METRICS = {
  speed: {
    name: 'Words per minute over the past year',
    label: 'Words per minute',
    domain: [0, 'auto'],
    unit: '',
  },
  accuracy: {
    name: 'Accuracy over the past year',
    label: 'Accuracy',
    domain: [0, 100],
    unit: '%',
  },
} as const;

// A week is a calendar date, so it is formatted in UTC to keep the browser's zone from moving it.
function formatWeek(week: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).format(new Date(week));
}

function monthStarts(points: readonly WeekPoint[]): string[] {
  return points
    .filter(
      (point, index) => index > 0 && point.week.slice(0, 7) !== points[index - 1].week.slice(0, 7),
    )
    .map((point) => point.week);
}

export function MetricChart({
  metric,
  points,
}: {
  readonly metric: Metric;
  readonly points: readonly WeekPoint[];
}) {
  const { name, label, domain, unit } = METRICS[metric];
  const config = { value: { label, color: 'hsl(var(--primary))' } } satisfies ChartConfig;
  const empty = points.every((point) => point.value === null);

  return (
    <ChartContainer
      config={config}
      role="img"
      aria-label={name}
      className="aspect-auto h-40 w-full min-w-0"
    >
      {/* The container is the named image, so the plot inside it takes no focus or role. */}
      <LineChart
        accessibilityLayer={false}
        data={points}
        margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
      >
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="week"
          ticks={monthStarts(points)}
          tickFormatter={(week: string) => formatWeek(week, { month: 'short' })}
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          minTickGap={12}
        />
        <YAxis
          domain={[...domain]}
          // Recharts drops a fixed domain when there is no data to plot, unless overflow is allowed.
          // Allowing it with data would clip the dots of a week at 100%.
          allowDataOverflow={metric === 'accuracy' && empty}
          tickFormatter={(value: number) => `${value}${unit}`}
          tickLine={false}
          axisLine={false}
          tickMargin={4}
          width={40}
          interval={0} // five ticks always fit, and the grid skips a line for any tick it thinks collides
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              labelFormatter={(_, payload) =>
                `Week of ${formatWeek(String(payload[0]?.payload.week), { dateStyle: 'medium' })}`
              }
              formatter={(value) => `${label}: ${Math.round(Number(value))}${unit}`}
            />
          }
        />
        {/* A week between two gaps has no segment to draw, so every week also gets a dot. */}
        <Line
          dataKey="value"
          type="linear"
          stroke="var(--color-value)"
          strokeWidth={2}
          fill="var(--color-value)"
          dot={{ r: 2, fill: 'var(--color-value)', strokeWidth: 0 }}
          activeDot={{ r: 4 }}
          connectNulls={false}
          isAnimationActive={false}
        />
      </LineChart>
    </ChartContainer>
  );
}
