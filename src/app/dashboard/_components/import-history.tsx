"use client";

import { Trash2 } from "lucide-react";
import { Button } from "~/components/ui/button";
import { capitalize } from "~/lib/utils";
import { api } from "~/trpc/react";

function formatWhen(date: Date | null) {
  if (!date) return "";
  return date.toLocaleString("de-DE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ImportHistory() {
  const utils = api.useUtils();
  const { data: imports, isLoading } = api.transaction.getImports.useQuery({ limit: 5 });

  const deleteMutation = api.transaction.deleteImport.useMutation({
    onSuccess() {
      void utils.transaction.invalidate();
    },
  });

  if (isLoading || !imports || imports.length === 0) return null;

  return (
    <div className="rounded-md border px-4 py-3">
      <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        Recent imports
      </p>
      <ul className="space-y-2">
        {imports.map((imp) => (
          <li key={imp.id} className="flex items-center justify-between gap-3 text-sm">
            <div className="min-w-0">
              <p className="truncate font-medium">
                {imp.fileName ?? capitalize(imp.format)}
              </p>
              <p className="text-xs text-muted-foreground">
                {formatWhen(imp.createdAt)} · {imp.importedCount} imported
                {imp.skippedCount > 0 ? ` · ${imp.skippedCount} skipped` : ""}
              </p>
            </div>
            {imp.importedCount > 0 && (
              <Button
                size="sm"
                variant="ghost"
                className="h-8 shrink-0 text-destructive hover:text-destructive"
                disabled={deleteMutation.isPending}
                onClick={() => {
                  if (confirm(`Delete ${imp.importedCount} transactions from this import?`)) {
                    deleteMutation.mutate({ importId: imp.id });
                  }
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className="sr-only">Delete import</span>
              </Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
