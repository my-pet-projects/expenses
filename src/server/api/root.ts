import { transactionRouter } from "~/server/api/routers/transaction";
import { createTRPCRouter } from "~/server/api/trpc";

export const appRouter = createTRPCRouter({
  transaction: transactionRouter,
});

export type AppRouter = typeof appRouter;
