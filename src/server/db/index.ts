import { createClient, type Client } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";

import { env } from "~/env";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as {
  client: Client | undefined;
};

export const client =
  globalForDb.client ??
  createClient({
    url: env.EXPENSES_DATABASE_URL,
    authToken: env.EXPENSES_DATABASE_TOKEN,
  });
if (env.NODE_ENV !== "production") globalForDb.client = client;

void client.execute("PRAGMA foreign_keys = ON");

export const db = drizzle(client, { schema });
export type DB = typeof db;
