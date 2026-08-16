"use client";

import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { Button } from "~/components/ui/button";
import { decodeCsvBuffer } from "~/lib/decode-csv-text";
import { api } from "~/trpc/react";

const MAX_FILE_SIZE_MB = 20;

function formatImportMessage(data: {
  imported: number;
  skipped: number;
  duplicateInBatch: number;
}) {
  const parts = [`Imported ${data.imported}`];
  if (data.skipped > 0) parts.push(`${data.skipped} already in database`);
  if (data.duplicateInBatch > 0) parts.push(`${data.duplicateInBatch} duplicates in file`);
  return parts.join(" · ");
}

export function CsvUpload() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const utils = api.useUtils();

  const onImportSuccess = (data: { imported: number; skipped: number; duplicateInBatch: number }) => {
    setStatus({ type: "success", message: formatImportMessage(data) });
    void utils.transaction.invalidate();
  };

  const onMutationError = (err: { message: string }) =>
    setStatus({ type: "error", message: err.message });

  const importCsvMutation = api.transaction.importCsv.useMutation({
    onSuccess: onImportSuccess,
    onError: onMutationError,
  });

  const importParsedMutation = api.transaction.importParsed.useMutation({
    onSuccess: onImportSuccess,
    onError: onMutationError,
  });

  const isPending = importCsvMutation.isPending || importParsedMutation.isPending;

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setStatus(null);

    const isPdf = file.name.toLowerCase().endsWith(".pdf");
    const isCsv = file.name.toLowerCase().endsWith(".csv");

    if (!isPdf && !isCsv) {
      setStatus({ type: "error", message: "Please select a .csv or .pdf file" });
      e.target.value = "";
      return;
    }

    if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
      setStatus({ type: "error", message: `File is too large (max ${MAX_FILE_SIZE_MB} MB)` });
      e.target.value = "";
      return;
    }

    const buffer = await file.arrayBuffer().catch(() => null);
    if (!buffer) {
      setStatus({ type: "error", message: "Could not read the file" });
      e.target.value = "";
      return;
    }

    if (isPdf) {
      try {
        const { extractSberbankPdfText, parseSberbankLines } = await import("~/lib/sberbank-parser");
        const lines = await extractSberbankPdfText(buffer);
        const parsed = parseSberbankLines(lines);

        if (parsed.length === 0) {
          setStatus({ type: "error", message: "No transactions found. Make sure this is a Sberbank PDF statement." });
          e.target.value = "";
          return;
        }

        importParsedMutation.mutate({
          transactions: parsed,
          fileName: file.name,
          format: "sberbank",
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to parse PDF";
        setStatus({ type: "error", message: msg });
      }
    } else {
      const csvContent = decodeCsvBuffer(buffer);
      importCsvMutation.mutate({ csvContent, fileName: file.name });
    }

    e.target.value = "";
  }

  return (
    <div className="flex items-center gap-2">
      <input
        ref={inputRef}
        type="file"
        accept=".csv,.pdf"
        className="hidden"
        onChange={handleFileChange}
      />
      <Button
        size="sm"
        variant="outline"
        disabled={isPending}
        onClick={() => {
          setStatus(null);
          inputRef.current?.click();
        }}
      >
        <Upload className="mr-1.5 h-4 w-4" />
        {isPending ? "Importing…" : "Import CSV / PDF"}
      </Button>
      {status && (
        <span className={`text-xs ${status.type === "success" ? "text-emerald-500" : "text-red-500"}`}>
          {status.message}
        </span>
      )}
    </div>
  );
}
