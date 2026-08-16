"use client";

import { useState, useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  XAxis,
  YAxis,
  ReferenceLine,
  type BarRectangleItem,
} from "recharts";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "~/components/ui/chart";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { api } from "~/trpc/react";
import { formatMoney, formatMonthShort } from "~/lib/format-money";

const chartConfig = {
  incomeCents: { label: "Income", color: "#10b981" },
  spentCents: { label: "Expenses", color: "#f87171" },
} satisfies ChartConfig;

const incomeColor = chartConfig.incomeCents.color;
const expenseColor = chartConfig.spentCents.color;

type Props = {
  selectedMonth: string | null;
  onMonthSelect: (month: string | null) => void;
};

export function MonthlyChart({ selectedMonth, onMonthSelect }: Props) {
  const { data, isLoading } = api.transaction.getMonthlyTrend.useQuery({ months: 12 });
  const [activeCurrency, setActiveCurrency] = useState<string | null>(null);

  const currencyData =
    (activeCurrency ? data?.find((d) => d.currency === activeCurrency) : null) ?? data?.[0];
  const chartData = useMemo(
    () =>
      currencyData?.months.map((d) => ({
        month: d.month,
        label: formatMonthShort(d.month),
        incomeCents: d.incomeCents,
        spentCents: d.spentCents,
      })) ?? [],
    [currencyData],
  );

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">Monthly overview</CardTitle>
        </CardHeader>
        <CardContent>
          <Skeleton className="h-52 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (!data || data.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">Monthly overview</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground py-10 text-center text-sm">No data yet.</p>
        </CardContent>
      </Card>
    );
  }

  const currency = currencyData!.currency;

  function handleBarClick(entry: BarRectangleItem) {
    const month = (entry as BarRectangleItem & { month?: string }).month;
    if (!month) return;
    onMonthSelect(selectedMonth === month ? null : month);
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-4">
          <CardTitle className="text-base font-semibold">
            Monthly overview
            {selectedMonth && (
              <span className="text-muted-foreground ml-2 text-sm font-normal">
                — click bar again to deselect
              </span>
            )}
          </CardTitle>
          {data.length > 1 && (
            <Select value={currency} onValueChange={setActiveCurrency}>
              <SelectTrigger className="h-8 w-24 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {data.map((d) => (
                  <SelectItem key={d.currency} value={d.currency} className="text-xs">
                    {d.currency}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="h-52 w-full">
          <BarChart data={chartData} barCategoryGap="30%" barGap={3}>
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
            <YAxis
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 11 }}
              tickFormatter={(v: number) => {
                const abs = Math.abs(v / 100);
                return abs >= 1000 ? `${(abs / 1000).toFixed(0)}k` : String(Math.round(abs));
              }}
              width={44}
            />
            <ReferenceLine y={0} stroke="var(--border)" />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  formatter={(value) => (
                    <span className="font-mono font-semibold tabular-nums">
                      {formatMoney(value as number, currency, { maximumFractionDigits: 0 })}
                    </span>
                  )}
                />
              }
            />
            <ChartLegend content={<ChartLegendContent />} />
            {(
              [
                {
                  dataKey: "incomeCents" as const,
                  baseColor: incomeColor,
                  selectedStroke: "#059669",
                },
                {
                  dataKey: "spentCents" as const,
                  baseColor: expenseColor,
                  selectedStroke: "#ef4444",
                },
              ] as const
            ).map(({ dataKey, baseColor, selectedStroke }) => (
              <Bar
                key={dataKey}
                dataKey={dataKey}
                name={dataKey}
                radius={[4, 4, 0, 0]}
                maxBarSize={18}
                cursor="pointer"
                activeBar={false}
                onClick={(entry: BarRectangleItem) => handleBarClick(entry)}
              >
                {chartData.map((entry) => (
                  <Cell
                    key={entry.month}
                    fill={
                      selectedMonth && selectedMonth !== entry.month
                        ? `color-mix(in oklch, ${baseColor} 35%, transparent)`
                        : baseColor
                    }
                    stroke={selectedMonth === entry.month ? selectedStroke : "none"}
                    strokeWidth={selectedMonth === entry.month ? 2 : 0}
                  />
                ))}
              </Bar>
            ))}
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
