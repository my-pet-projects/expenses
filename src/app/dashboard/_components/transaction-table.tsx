"use client";

import { useEffect, useState } from "react";
import {
  ArrowDownLeft,
  Building2,
  CalendarDays,
  Car,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Home,
  Plane,
  Search,
  ShoppingBag,
  ShoppingCart,
  Utensils,
  X,
  Zap,
} from "lucide-react";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { Skeleton } from "~/components/ui/skeleton";
import { formatDate, formatMoney, formatMonthLabel } from "~/lib/format-money";
import { capitalize } from "~/lib/utils";
import { api } from "~/trpc/react";

const PAGE_SIZE = 25;
const SKELETON_ROWS = Array.from({ length: 8 });

const TYPE_ICONS: Record<string, React.ElementType> = {
  "Lastschrift / Belastung": ShoppingBag,
  "Kartenverfügung": CreditCard,
  "Kontoführungsentgelt": Building2,
  Gehalt: ArrowDownLeft,
  Gutschrift: ArrowDownLeft,
  "Супермаркеты": ShoppingCart,
  "Рестораны и кафе": Utensils,
  Транспорт: Car,
  "Коммунальные платежи, связь, интернет.": Zap,
  Путешествия: Plane,
  ЖКХ: Home,
  Фастфуд: Utensils,
  "Местный транспорт": Car,
  Супермаркет: ShoppingCart,
};

function txIcon(transactionType: string, amountMinorUnits: number): React.ElementType {
  if (amountMinorUnits > 0) return ArrowDownLeft;
  return TYPE_ICONS[transactionType] ?? CreditCard;
}

type Props = {
  selectedMonth: string | null;
  onClearMonth: () => void;
};

export function TransactionTable({ selectedMonth, onClearMonth }: Props) {
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [account, setAccount] = useState<string>("");
  const [type, setType] = useState<"all" | "income" | "expense">("all");

  useEffect(() => {
    setPage(0);
  }, [selectedMonth]);

  useEffect(() => {
    const id = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(0);
    }, 300);
    return () => clearTimeout(id);
  }, [search]);

  const { data, isLoading } = api.transaction.getAll.useQuery({
    limit: PAGE_SIZE,
    offset: page * PAGE_SIZE,
    search: debouncedSearch || undefined,
    account: account || undefined,
    type,
    month: selectedMonth ?? undefined,
  });

  const { data: accounts } = api.transaction.getAccounts.useQuery(undefined, {
    staleTime: 5 * 60 * 1000,
  });

  const totalPages = data ? Math.ceil(data.total / PAGE_SIZE) : 0;

  function handleSearchChange(e: React.ChangeEvent<HTMLInputElement>) {
    setSearch(e.target.value);
  }

  function handleAccountChange(val: string | null) {
    setAccount(!val || val === "all" ? "" : val);
    setPage(0);
  }

  function handleTypeChange(val: string | null) {
    setType((val ?? "all") as "all" | "income" | "expense");
    setPage(0);
  }

  return (
    <div className="space-y-4">
      {selectedMonth && (
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="flex items-center gap-1.5 py-1 text-xs">
            <CalendarDays className="h-3 w-3" />
            {formatMonthLabel(selectedMonth)}
            <button
              onClick={onClearMonth}
              className="ml-0.5 rounded-sm opacity-60 transition-opacity hover:opacity-100"
              aria-label="Clear month filter"
            >
              <X className="h-3 w-3" />
            </button>
          </Badge>
          <span className="text-xs text-muted-foreground">Click a bar in the chart to change month</span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-45 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search transactions…"
            value={search}
            onChange={handleSearchChange}
            className="h-9 pl-8 text-sm"
          />
        </div>

        <Select onValueChange={handleAccountChange} defaultValue="all">
          <SelectTrigger className="h-9 w-40 text-sm">
            <SelectValue placeholder="All accounts" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All accounts</SelectItem>
            {accounts?.map((a) => (
              <SelectItem key={a} value={a}>
                {capitalize(a)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select onValueChange={handleTypeChange} defaultValue="all">
          <SelectTrigger className="h-9 w-35 text-sm">
            <SelectValue placeholder="All types" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="income">Income</SelectItem>
            <SelectItem value="expense">Expenses</SelectItem>
          </SelectContent>
        </Select>

        {data && (
          <span className="ml-auto text-xs text-muted-foreground tabular-nums">
            {data.total.toLocaleString()} transactions
          </span>
        )}
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-8" />
              <TableHead className="w-27.5">Date</TableHead>
              <TableHead>Description</TableHead>
              <TableHead className="hidden w-36 md:table-cell">Type</TableHead>
              <TableHead className="hidden sm:table-cell">Account</TableHead>
              <TableHead className="text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              SKELETON_ROWS.map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-7 w-7 rounded-full" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-48" /></TableCell>
                  <TableCell className="hidden md:table-cell"><Skeleton className="h-4 w-28" /></TableCell>
                  <TableCell className="hidden sm:table-cell"><Skeleton className="h-4 w-20" /></TableCell>
                  <TableCell className="text-right"><Skeleton className="ml-auto h-4 w-16" /></TableCell>
                </TableRow>
              ))
            ) : !data || data.rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                  No transactions found.
                </TableCell>
              </TableRow>
            ) : (
              data.rows.map((tx) => {
                const Icon = txIcon(tx.transactionType, tx.amountMinorUnits);
                return (
                  <TableRow key={tx.id}>
                    <TableCell className="pr-0">
                      <div className="flex h-7 w-7 items-center justify-center rounded-full bg-muted">
                        <Icon
                          className={`h-3.5 w-3.5 ${tx.amountMinorUnits > 0 ? "text-emerald-500" : "text-muted-foreground"}`}
                        />
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground tabular-nums">
                      {formatDate(tx.bookingDate)}
                    </TableCell>
                    <TableCell className="max-w-0 w-full">
                      <p className="text-sm leading-snug wrap-break-word whitespace-normal">{tx.description}</p>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <span className="text-xs text-muted-foreground">{tx.transactionType}</span>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-xs font-medium">{capitalize(tx.account)}</span>
                        {tx.subAccount && (
                          <span className="text-xs text-muted-foreground">{tx.subAccount}</span>
                        )}
                        {tx.cardNumber && (
                          <span className="text-xs text-muted-foreground tabular-nums">
                            ···{tx.cardNumber.replace(/\D/g, "").slice(-4)}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <span
                        className={`text-sm font-semibold tabular-nums ${
                          tx.amountMinorUnits > 0 ? "text-emerald-500" : "text-foreground"
                        }`}
                      >
                        {formatMoney(tx.amountMinorUnits, tx.currency)}
                      </span>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">
            Page {page + 1} of {totalPages}
          </p>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              className="h-8 w-8 p-0"
              disabled={page === 0}
              onClick={() => setPage((p) => p - 1)}
            >
              <ChevronLeft className="h-4 w-4" />
              <span className="sr-only">Previous</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-8 w-8 p-0"
              disabled={page >= totalPages - 1}
              onClick={() => setPage((p) => p + 1)}
            >
              <ChevronRight className="h-4 w-4" />
              <span className="sr-only">Next</span>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
