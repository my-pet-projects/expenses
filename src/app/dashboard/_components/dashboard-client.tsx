"use client";

import { useState, type ReactNode } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";
import { formatMoney, formatMonthFromParts } from "~/lib/format-money";
import { api } from "~/trpc/react";
import { ErrorBoundary } from "./error-boundary";
import { ImportHistory } from "./import-history";
import { MonthlyChart } from "./monthly-chart";
import { TransactionTable } from "./transaction-table";

function parseYearMonth(iso: string | null): { year: number; month: number } {
  if (iso) {
    const [y, m] = iso.split("-").map(Number) as [number, number];
    return { year: y, month: m };
  }
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1 };
}

function KpiRow({
  value,
  count,
  countLabel,
  colorClass,
  suffix,
}: {
  value: string;
  count: number;
  countLabel: string;
  colorClass?: string;
  suffix?: ReactNode;
}) {
  return (
    <div>
      <p className={`text-3xl font-bold tracking-tight tabular-nums${colorClass ? ` ${colorClass}` : ""}`}>{value}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">
        {count} {countLabel}{count !== 1 ? "s" : ""}{suffix}
      </p>
    </div>
  );
}

function KpiCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <CardContent className="pt-5 pb-5">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{title}</p>
        <div className="mt-3 space-y-1.5">{children}</div>
      </CardContent>
    </Card>
  );
}

function KpiCards({ selectedMonth }: { selectedMonth: string | null }) {
  const { year, month } = parseYearMonth(selectedMonth);
  const { data: summary, isLoading } = api.transaction.getMonthlySummary.useQuery({ year, month });
  const label = formatMonthFromParts(year, month);

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Card key={i}>
            <CardContent className="pt-5 pb-5">
              <Skeleton className="mb-3 h-3 w-32" />
              <Skeleton className="mb-1 h-8 w-24" />
              <Skeleton className="h-3 w-16" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const rows = summary ?? [];
  const empty = <p className="text-3xl font-bold">—</p>;
  const currencySuffix = (currency: string) =>
    rows.length > 1 ? <span className="ml-1 font-medium text-foreground/60">{currency}</span> : null;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <KpiCard title={`Income · ${label}`}>
        {rows.length === 0
          ? empty
          : rows.map(({ currency, incomeCents, incomeCount }) => (
              <KpiRow
                key={currency}
                value={formatMoney(incomeCents, currency)}
                count={incomeCount}
                countLabel="credit"
                suffix={currencySuffix(currency)}
              />
            ))}
      </KpiCard>

      <KpiCard title={`Spent · ${label}`}>
        {rows.length === 0
          ? empty
          : rows.map(({ currency, spentCents, spentCount }) => (
              <KpiRow
                key={currency}
                value={formatMoney(Math.abs(spentCents), currency)}
                count={spentCount}
                countLabel="debit"
                suffix={currencySuffix(currency)}
              />
            ))}
      </KpiCard>

      <KpiCard title={`Net · ${label}`}>
        {rows.length === 0
          ? empty
          : rows.map(({ currency, incomeCents, spentCents, incomeCount, spentCount }) => {
              const net = incomeCents + spentCents;
              const total = incomeCount + spentCount;
              return (
                <KpiRow
                  key={currency}
                  value={(net > 0 ? "+" : "") + formatMoney(net, currency)}
                  count={total}
                  countLabel="transaction"
                  colorClass={net >= 0 ? "text-emerald-500" : "text-red-500"}
                  suffix={currencySuffix(currency)}
                />
              );
            })}
      </KpiCard>
    </div>
  );
}

export function DashboardClient() {
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);

  return (
    <>
      <KpiCards selectedMonth={selectedMonth} />

      <ErrorBoundary>
        <MonthlyChart selectedMonth={selectedMonth} onMonthSelect={setSelectedMonth} />
      </ErrorBoundary>

      <ImportHistory />

      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">Transactions</CardTitle>
        </CardHeader>
        <CardContent>
          <ErrorBoundary>
            <TransactionTable selectedMonth={selectedMonth} onClearMonth={() => setSelectedMonth(null)} />
          </ErrorBoundary>
        </CardContent>
      </Card>
    </>
  );
}
