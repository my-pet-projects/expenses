import { UserButton } from "@clerk/nextjs";
import { Wallet } from "lucide-react";
import { CsvUpload } from "./_components/csv-upload";
import { DashboardClient } from "./_components/dashboard-client";

export default function DashboardPage() {
  return (
    <main className="min-h-screen bg-background">
      <header className="border-b">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2">
            <Wallet className="h-5 w-5 text-primary" />
            <span className="text-lg font-semibold tracking-tight">Expenses</span>
          </div>
          <div className="flex items-center gap-3">
            <CsvUpload />
            <UserButton />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl space-y-6 px-6 py-8">
        <DashboardClient />
      </div>
    </main>
  );
}
