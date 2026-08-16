import pino from "pino";

const isDev = process.env.NODE_ENV === "development";

const logger = pino({
  level: isDev ? "debug" : "info",
  base: { service: "expenses" },
  timestamp: pino.stdTimeFunctions.isoTime,
  redact: {
    paths: ["userId", "*.userId", "headers.authorization", "headers.cookie"],
    censor: "[redacted]",
  },
});

export default logger;

export const trpcLogger = logger.child({ module: "trpc" });
export const csvLogger = logger.child({ module: "csv-import" });
export const dbLogger = logger.child({ module: "db" });
