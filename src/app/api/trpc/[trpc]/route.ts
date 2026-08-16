import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { type NextRequest } from "next/server";

import { env } from "~/env";
import { appRouter } from "~/server/api/root";
import { createTRPCContext } from "~/server/api/trpc";
import { trpcLogger } from "~/lib/logger";

const createContext = async (req: NextRequest) => {
  return createTRPCContext({
    headers: req.headers,
  });
};

const handler = (req: NextRequest) =>
  fetchRequestHandler({
    endpoint: "/api/trpc",
    req,
    router: appRouter,
    createContext: () => createContext(req),
    onError:
      env.NODE_ENV === "development"
        ? ({ path, error }) => {
            trpcLogger.error({ path, code: error.code }, error.message);
          }
        : ({ path, error }) => {
            if (error.code === "INTERNAL_SERVER_ERROR") {
              trpcLogger.error({ path, code: error.code }, error.message);
            }
          },
  });

export { handler as GET, handler as POST };
