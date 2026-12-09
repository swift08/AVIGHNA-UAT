import { createFileRoute } from "@tanstack/react-router";
import { DocumentsWorkspace } from "@/components/documents-workspace";

export const Route = createFileRoute("/tally-export")({
  head: () => ({
    meta: [
      { title: "Tally Export — Avighna One" },
      {
        name: "description",
        content: "Export company purchase orders, customer orders, receivables, and payables for TallyPrime.",
      },
    ],
  }),
  component: () => <DocumentsWorkspace tallyExportPage />,
});
