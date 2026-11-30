import { createFileRoute } from "@tanstack/react-router";
import { ModuleWorkspace } from "@/components/module-workspace";

export const Route = createFileRoute("/inventory/")({
  component: () => <ModuleWorkspace module="inventory" />,
});
