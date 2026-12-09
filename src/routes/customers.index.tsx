import { createFileRoute } from "@tanstack/react-router";
import { ModuleWorkspace } from "@/components/module-workspace";

export const Route = createFileRoute("/customers/")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { openOrder?: "verbal" | "customer_po" | undefined } => {
    const raw = search["openOrder"];
    if (raw === "verbal" || raw === "customer_po") return { openOrder: raw };
    return {};
  },
  head: () => ({
    meta: [
      { title: "Customers — Avighna One" },
      {
        name: "description",
        content: "Manage customers across your four company workspaces with Avighna One.",
      },
      { property: "og:title", content: "Customers — Avighna One" },
      {
        property: "og:description",
        content: "A connected view of customers across your organization.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <ModuleWorkspace module="customers" />,
});
