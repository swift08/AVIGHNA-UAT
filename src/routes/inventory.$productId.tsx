import { createFileRoute } from "@tanstack/react-router";
import { ProductProfilePage } from "@/components/product-profile";

export const Route = createFileRoute("/inventory/$productId")({
  head: () => ({
    meta: [
      { title: "Product Profile — Avighna One" },
      {
        name: "description",
        content: "Inventory product profile, batch quantities, and COA documents.",
      },
    ],
  }),
  component: function InventoryProductProfileRoute() {
    const { productId } = Route.useParams();
    return <ProductProfilePage productId={productId} />;
  },
});
