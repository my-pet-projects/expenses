import { and, count, desc, eq, gte, lt, or, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { dedupKey } from "~/lib/dedup-key";
import { monthRange, monthRangeFromParts } from "~/lib/dates";
import { parseAnyCsv } from "~/lib/parse-any-csv";
import { csvLogger, dbLogger } from "~/lib/logger";
import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";
import { imports, transactions } from "~/server/db/schema";
import type { ImportedTransaction } from "~/lib/transaction-types";

const CHUNK_SIZE = 50;
const MAX_CSV_CHARS = 5_000_000;
const MAX_PARSED_ROWS = 10_000;

const incomeCentsExpr = sql<number>`coalesce(sum(case when ${transactions.amountMinorUnits} > 0 then ${transactions.amountMinorUnits} else 0 end), 0)`;

const importedTransactionSchema = z.object({
  account: z.string().min(1),
  subAccount: z.string(),
  bookingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  transactionType: z.string(),
  description: z.string().max(2000),
  bankRef: z.string().max(256),
  cardNumber: z.string().max(32),
  amountMinorUnits: z
    .number()
    .int()
    .refine((n) => n !== 0, "Amount must be non-zero"),
  currency: z.string().length(3),
});

async function insertTransactions(
  ctx: { db: import("~/server/db").DB; userId: string },
  parsed: ImportedTransaction[],
  meta: { fileName?: string; format: string },
): Promise<{ importId: number; imported: number; skipped: number; duplicateInBatch: number }> {
  if (parsed.length === 0) {
    return { importId: 0, imported: 0, skipped: 0, duplicateInBatch: 0 };
  }

  const minDate = parsed.reduce(
    (a, b) => (a < b.bookingDate ? a : b.bookingDate),
    parsed[0]!.bookingDate,
  );

  let existing;
  try {
    existing = await ctx.db
      .select({
        account: transactions.account,
        bankRef: transactions.bankRef,
        bookingDate: transactions.bookingDate,
        amountMinorUnits: transactions.amountMinorUnits,
        description: transactions.description,
        currency: transactions.currency,
      })
      .from(transactions)
      .where(and(eq(transactions.userId, ctx.userId), gte(transactions.bookingDate, minDate)));
  } catch (err) {
    dbLogger.error({ err }, "failed to fetch existing transactions");
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Database error while checking for duplicates",
    });
  }

  const existingKeys = new Set(existing.map((r) => dedupKey(r)));

  const seenInBatch = new Set<string>();
  let duplicateInBatch = 0;

  const toInsert = parsed.filter((t) => {
    const key = dedupKey(t);
    if (seenInBatch.has(key)) {
      duplicateInBatch++;
      return false;
    }
    seenInBatch.add(key);
    if (existingKeys.has(key)) return false;
    return true;
  });

  let importId = 0;
  const skipped = parsed.length - toInsert.length;

  try {
    await ctx.db.transaction(async (tx) => {
      const [importRow] = await tx
        .insert(imports)
        .values({
          userId: ctx.userId,
          fileName: meta.fileName ?? null,
          format: meta.format,
          importedCount: toInsert.length,
          skippedCount: skipped,
        })
        .returning({ id: imports.id });

      importId = importRow?.id ?? 0;

      if (toInsert.length > 0) {
        const chunks: ImportedTransaction[][] = [];
        for (let i = 0; i < toInsert.length; i += CHUNK_SIZE)
          chunks.push(toInsert.slice(i, i + CHUNK_SIZE));
        for (let idx = 0; idx < chunks.length; idx++) {
          const chunk = chunks[idx]!;
          const t0 = Date.now();
          await tx.insert(transactions).values(
            chunk.map((t) => ({
              userId: ctx.userId,
              importId: importId || null,
              account: t.account,
              subAccount: t.subAccount,
              bookingDate: t.bookingDate,
              transactionType: t.transactionType,
              bankRef: t.bankRef,
              cardNumber: t.cardNumber,
              description: t.description,
              amountMinorUnits: t.amountMinorUnits,
              currency: t.currency,
            })),
          );
          dbLogger.debug(
            { batch: idx + 1, rows: chunk.length, durationMs: Date.now() - t0 },
            "insert batch",
          );
        }
      }
    });
  } catch (err) {
    dbLogger.error({ err, toInsertCount: toInsert.length }, "batch insert failed");
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Database error while saving transactions",
    });
  }

  csvLogger.info(
    { imported: toInsert.length, skipped, duplicateInBatch, importId },
    "import complete",
  );

  return { importId, imported: toInsert.length, skipped, duplicateInBatch };
}

export const transactionRouter = createTRPCRouter({
  importCsv: protectedProcedure
    .input(
      z.object({
        csvContent: z.string().min(1, "CSV content is empty").max(MAX_CSV_CHARS, "File too large"),
        fileName: z.string().max(256).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      let parsed: ImportedTransaction[];
      let format: string;
      try {
        const result = parseAnyCsv(input.csvContent);
        parsed = result.transactions;
        format = result.format;
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to parse CSV";
        csvLogger.error({ err }, "csv parse failed");
        throw new TRPCError({ code: "BAD_REQUEST", message });
      }

      csvLogger.info({ parsedCount: parsed.length, format }, "csv parsed");

      if (parsed.length === 0) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "No transactions found. Make sure this is a supported CSV export.",
        });
      }

      if (parsed.length > MAX_PARSED_ROWS) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Too many transactions (${parsed.length}). Maximum is ${MAX_PARSED_ROWS}.`,
        });
      }

      return insertTransactions(ctx, parsed, { fileName: input.fileName, format });
    }),

  importParsed: protectedProcedure
    .input(
      z.object({
        transactions: z.array(importedTransactionSchema).min(1).max(MAX_PARSED_ROWS),
        fileName: z.string().max(256).optional(),
        format: z.string().max(32),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      csvLogger.info({ parsedCount: input.transactions.length }, "pdf parsed rows received");
      return insertTransactions(ctx, input.transactions, {
        fileName: input.fileName,
        format: input.format,
      });
    }),

  deleteImport: protectedProcedure
    .input(z.object({ importId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      try {
        const [row] = await ctx.db
          .select({ id: imports.id })
          .from(imports)
          .where(and(eq(imports.id, input.importId), eq(imports.userId, ctx.userId)));

        if (!row) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Import not found" });
        }

        await ctx.db.transaction(async (tx) => {
          await tx
            .delete(transactions)
            .where(
              and(eq(transactions.importId, input.importId), eq(transactions.userId, ctx.userId)),
            );
          await tx.delete(imports).where(eq(imports.id, input.importId));
        });

        return { deleted: true };
      } catch (err) {
        if (err instanceof TRPCError) throw err;
        dbLogger.error({ err }, "deleteImport failed");
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to delete import" });
      }
    }),

  getImports: protectedProcedure
    .input(z.object({ limit: z.number().min(1).max(50).default(10) }).optional())
    .query(async ({ ctx, input }) => {
      try {
        return await ctx.db
          .select()
          .from(imports)
          .where(eq(imports.userId, ctx.userId))
          .orderBy(desc(imports.createdAt))
          .limit(input?.limit ?? 10);
      } catch (err) {
        dbLogger.error({ err }, "getImports failed");
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to fetch imports" });
      }
    }),

  getRecent: protectedProcedure
    .input(z.object({ limit: z.number().min(1).max(20).default(5) }).optional())
    .query(async ({ ctx, input }) => {
      try {
        const t0 = Date.now();
        const rows = await ctx.db
          .select()
          .from(transactions)
          .where(eq(transactions.userId, ctx.userId))
          .orderBy(desc(transactions.bookingDate), desc(transactions.id))
          .limit(input?.limit ?? 5);
        dbLogger.debug({ durationMs: Date.now() - t0, rows: rows.length }, "getRecent");
        return rows;
      } catch (err) {
        dbLogger.error({ err }, "getRecent failed");
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to fetch transactions",
        });
      }
    }),

  getAll: protectedProcedure
    .input(
      z.object({
        limit: z.number().min(1).max(200).default(50),
        offset: z.number().min(0).default(0),
        search: z.string().max(200).optional(),
        account: z.string().optional(),
        type: z.enum(["all", "income", "expense"]).default("all"),
        month: z
          .string()
          .regex(/^\d{4}-\d{2}$/)
          .optional(),
      }),
    )
    .query(async ({ ctx, input }) => {
      const filters = [eq(transactions.userId, ctx.userId)];

      if (input.search) {
        const term = input.search.toLowerCase();
        filters.push(
          or(
            sql`instr(lower(${transactions.description}), ${term}) > 0`,
            sql`instr(lower(${transactions.transactionType}), ${term}) > 0`,
          )!,
        );
      }
      if (input.account) {
        filters.push(eq(transactions.account, input.account));
      }
      if (input.type === "income") {
        filters.push(sql`${transactions.amountMinorUnits} > 0`);
      } else if (input.type === "expense") {
        filters.push(sql`${transactions.amountMinorUnits} < 0`);
      }
      if (input.month) {
        const { start, end } = monthRange(input.month);
        filters.push(and(gte(transactions.bookingDate, start), lt(transactions.bookingDate, end))!);
      }

      const where = and(...filters);

      try {
        const t0 = Date.now();
        const [rows, [total]] = await Promise.all([
          ctx.db
            .select()
            .from(transactions)
            .where(where)
            .orderBy(desc(transactions.bookingDate), desc(transactions.id))
            .limit(input.limit)
            .offset(input.offset),
          ctx.db.select({ value: count() }).from(transactions).where(where),
        ]);
        dbLogger.debug({ durationMs: Date.now() - t0, rows: rows.length }, "getAll");
        return { rows, total: total?.value ?? 0 };
      } catch (err) {
        dbLogger.error({ err }, "getAll failed");
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to fetch transactions",
        });
      }
    }),

  getAccounts: protectedProcedure.query(async ({ ctx }) => {
    try {
      const rows = await ctx.db
        .selectDistinct({ account: transactions.account })
        .from(transactions)
        .where(eq(transactions.userId, ctx.userId))
        .orderBy(transactions.account);
      return rows.map((r) => r.account);
    } catch (err) {
      dbLogger.error({ err }, "getAccounts failed");
      throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to fetch accounts" });
    }
  }),

  getMonthlyTrend: protectedProcedure
    .input(z.object({ months: z.number().min(1).max(60).default(12) }))
    .query(async ({ ctx, input }) => {
      try {
        const now = new Date();
        const totalMonths = now.getFullYear() * 12 + now.getMonth() - input.months;
        const cutoffYear = Math.floor(totalMonths / 12);
        const cutoffMonth = (totalMonths % 12) + 1;
        const cutoffStr = `${cutoffYear}-${String(cutoffMonth).padStart(2, "0")}-01`;

        const rows = await ctx.db
          .select({
            month: sql<string>`substr(${transactions.bookingDate}, 1, 7)`,
            currency: transactions.currency,
            incomeCents: incomeCentsExpr,
            spentCents: sql<number>`coalesce(sum(case when ${transactions.amountMinorUnits} < 0 then abs(${transactions.amountMinorUnits}) else 0 end), 0)`,
          })
          .from(transactions)
          .where(and(eq(transactions.userId, ctx.userId), gte(transactions.bookingDate, cutoffStr)))
          .groupBy(sql`substr(${transactions.bookingDate}, 1, 7)`, transactions.currency)
          .orderBy(sql`substr(${transactions.bookingDate}, 1, 7)`);

        const byCurrency = new Map<
          string,
          { month: string; incomeCents: number; spentCents: number }[]
        >();
        for (const row of rows) {
          if (!byCurrency.has(row.currency)) byCurrency.set(row.currency, []);
          byCurrency.get(row.currency)!.push({
            month: row.month,
            incomeCents: Number(row.incomeCents),
            spentCents: Number(row.spentCents),
          });
        }

        return [...byCurrency.entries()]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([currency, months]) => ({ currency, months }));
      } catch (err) {
        dbLogger.error({ err }, "getMonthlyTrend failed");
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to fetch monthly trend",
        });
      }
    }),

  getMonthlySummary: protectedProcedure
    .input(
      z.object({
        year: z.number().min(2000).max(2100),
        month: z.number().min(1).max(12),
      }),
    )
    .query(async ({ ctx, input }) => {
      const { start: startDate, end: endDate } = monthRangeFromParts(input.year, input.month);

      try {
        const t0 = Date.now();
        const rows = await ctx.db
          .select({
            currency: transactions.currency,
            incomeCents: incomeCentsExpr,
            spentCents: sql<number>`coalesce(sum(case when ${transactions.amountMinorUnits} < 0 then ${transactions.amountMinorUnits} else 0 end), 0)`,
            incomeCount: sql<number>`coalesce(sum(case when ${transactions.amountMinorUnits} > 0 then 1 else 0 end), 0)`,
            spentCount: sql<number>`coalesce(sum(case when ${transactions.amountMinorUnits} < 0 then 1 else 0 end), 0)`,
          })
          .from(transactions)
          .where(
            and(
              eq(transactions.userId, ctx.userId),
              gte(transactions.bookingDate, startDate),
              lt(transactions.bookingDate, endDate),
            ),
          )
          .groupBy(transactions.currency);

        dbLogger.debug(
          { durationMs: Date.now() - t0, currencies: rows.length },
          "getMonthlySummary",
        );

        return rows
          .map((row) => ({
            currency: row.currency,
            incomeCents: Number(row.incomeCents),
            spentCents: Number(row.spentCents),
            incomeCount: Number(row.incomeCount),
            spentCount: Number(row.spentCount),
          }))
          .sort((a, b) => a.currency.localeCompare(b.currency));
      } catch (err) {
        dbLogger.error({ err }, "getMonthlySummary failed");
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to fetch monthly summary",
        });
      }
    }),
});
