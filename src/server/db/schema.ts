import { sql } from "drizzle-orm";
import { index, sqliteTableCreator, uniqueIndex } from "drizzle-orm/sqlite-core";

export const createTable = sqliteTableCreator((name) => name);

export const imports = createTable(
  "imports",
  (d) => ({
    id: d.integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    userId: d.text("user_id", { length: 128 }).notNull(),
    fileName: d.text("file_name", { length: 256 }),
    format: d.text("format", { length: 32 }).notNull(),
    importedCount: d.integer("imported_count", { mode: "number" }).notNull(),
    skippedCount: d.integer("skipped_count", { mode: "number" }).notNull(),
    createdAt: d
      .integer("created_at", { mode: "timestamp" })
      .default(sql`(unixepoch())`)
      .notNull(),
  }),
  (t) => [index("import_user_idx").on(t.userId)],
);

export const transactions = createTable(
  "transactions",
  (d) => ({
    id: d.integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    userId: d.text("user_id", { length: 128 }).notNull(),
    importId: d.integer("import_id", { mode: "number" }).references(() => imports.id, {
      onDelete: "set null",
    }),
    account: d.text("account", { length: 32 }).notNull(),
    subAccount: d.text("sub_account", { length: 32 }).notNull().default(""),
    bookingDate: d.text("booking_date", { length: 10 }).notNull(),
    transactionType: d.text("transaction_type", { length: 128 }).notNull(),
    bankRef: d.text("bank_ref", { length: 256 }).notNull().default(""),
    cardNumber: d.text("card_number", { length: 32 }).notNull().default(""),
    description: d.text("description").notNull(),
    amountMinorUnits: d.integer("amount_minor_units", { mode: "number" }).notNull(),
    currency: d.text("currency", { length: 8 }).notNull().default("EUR"),
    createdAt: d
      .integer("created_at", { mode: "timestamp" })
      .default(sql`(unixepoch())`)
      .notNull(),
  }),
  (t) => [
    index("transaction_user_idx").on(t.userId),
    index("transaction_date_idx").on(t.bookingDate),
    index("transaction_user_date_idx").on(t.userId, t.bookingDate),
    index("transaction_import_idx").on(t.importId),
    uniqueIndex("transaction_ref_idx")
      .on(t.userId, t.account, t.bankRef)
      .where(sql`bank_ref != ''`),
  ],
);
