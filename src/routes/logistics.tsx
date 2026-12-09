import { createFileRoute } from "@tanstack/react-router";
import { ModuleWorkspace } from "@/components/module-workspace";

type LogisticsSearch = {
  view?: "settings";
};

export const Route = createFileRoute("/logistics")({
  validateSearch: (search: Record<string, unknown>): LogisticsSearch => {
    if (search["view"] === "settings") return { view: "settings" };
    return {};
  },
  head: () => ({
    meta: [
      { title: "Logistics — Avighna One" },
      {
        name: "description",
        content: "Manage logistics across your four company workspaces with Avighna One.",
      },
      { property: "og:title", content: "Logistics — Avighna One" },
      {
        property: "og:description",
        content: "A connected view of logistics across your organization.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LogisticsPage,
});

function LogisticsPage() {
  const { view } = Route.useSearch();
  return (
    <ModuleWorkspace
      module="logistics"
      warehouseView={view === "settings" ? "settings" : "desk"}
    />
  );
}
