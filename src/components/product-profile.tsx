import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  Building2,
  Download,
  Eye,
  FileText,
  Loader2,
  Package,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";
import { companies } from "@/lib/workspace-data";
import { getBatchCoaAccess, listProductBatches } from "@/lib/coa-service";

type ProductRow = {
  id: string;
  company_id: string;
  sku: string;
  name: string;
  category?: string | null;
  unit: string;
  on_hand: number;
  reserved?: number | null;
  reorder_level?: number | null;
  unit_price?: number | null;
};

type BatchRow = {
  id: string;
  batch_number: string;
  mfg_date: string | null;
  expiry_date: string | null;
  quantity: number | null;
  unit: string | null;
  supplier_name: string | null;
  manufacturer_name: string | null;
  purchase_order_id: string | null;
  coa_file_name: string | null;
  has_coa: boolean;
  notes: string | null;
};

function fmtDate(raw: string | null | undefined) {
  if (!raw) return "—";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function ProductProfilePage({ productId }: { productId: string }) {
  const navigate = useNavigate();
  const [product, setProduct] = useState<ProductRow | null>(null);
  const [batches, setBatches] = useState<BatchRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyCoaId, setBusyCoaId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([
      supabase.from("products").select("*").eq("id", productId).maybeSingle(),
      listProductBatches({ data: { productId } }),
    ])
      .then(([prodRes, batchRes]) => {
        if (cancelled) return;
        if (prodRes.error) {
          setError(prodRes.error.message);
        } else {
          setProduct((prodRes.data as ProductRow | null) || null);
        }
        if (batchRes.ok) {
          setBatches(batchRes.batches as unknown as BatchRow[]);
        } else if (batchRes.error) {
          toast.error(batchRes.error);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load product profile.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [productId]);

  const openCoa = async (batch: BatchRow, mode: "view" | "download") => {
    setBusyCoaId(`${batch.id}:${mode}`);
    try {
      const res = await getBatchCoaAccess({
        data: {
          batchId: batch.id,
          ...(product?.name ? { productName: product.name } : {}),
        },
      });
      if (!res.ok) {
        toast.error(res.error || "Could not open COA.");
        return;
      }
      const url = mode === "download" ? res.downloadUrl || res.viewUrl : res.viewUrl || res.downloadUrl;
      if (!url) {
        toast.error("No COA file URL available.");
        return;
      }
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not access COA.");
    } finally {
      setBusyCoaId(null);
    }
  };

  if (loading) {
    return (
      <main className="content">
        <div className="panel p-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          Loading product profile...
        </div>
      </main>
    );
  }

  if (error || !product) {
    return (
      <main className="content">
        <Button
          size="sm"
          variant="outline"
          className="mb-4 gap-1.5"
          onClick={() => navigate({ to: "/inventory" })}
        >
          <ArrowLeft className="size-4" />
          Back to inventory
        </Button>
        <div className="panel p-8 text-center text-sm text-muted-foreground">
          {error || "Product not found."}
        </div>
      </main>
    );
  }

  const companyName =
    companies.find((c) => c.id === product.company_id)?.name || product.company_id;
  const cleanCategory =
    String(product.category || "")
      .replace(/\s*#ws:.*$/i, "")
      .trim() || "Uncategorized";
  const onHand = Number(product.on_hand) || 0;
  const reorder = Number(product.reorder_level) || 0;
  const totalBatchQty = batches.reduce((sum, b) => sum + (Number(b.quantity) || 0), 0);

  return (
    <main className="content space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          size="sm"
          variant="outline"
          className="gap-1.5"
          onClick={() => navigate({ to: "/inventory" })}
        >
          <ArrowLeft className="size-4" />
          Back to inventory
        </Button>
        <span className={`status ${onHand <= 0 ? "danger" : onHand < reorder ? "warning" : "success"}`}>
          {onHand <= 0 ? "Out of stock" : onHand < reorder ? "Low stock" : "Healthy"}
        </span>
      </div>

      <section className="panel p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Package className="size-3.5 text-primary" />
              <span className="font-mono">{product.sku}</span>
              <span>·</span>
              <span>{cleanCategory}</span>
            </div>
            <h1 className="text-xl font-bold text-foreground">{product.name}</h1>
            <p className="text-xs text-muted-foreground flex items-center gap-1.5">
              <Building2 className="size-3.5 text-primary" />
              {companyName}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-right">
            <div className="rounded-lg border border-border px-3.5 py-2 bg-muted/20">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">On hand</p>
              <p className="text-base font-bold text-foreground">
                {onHand.toLocaleString("en-IN")} {product.unit}
              </p>
            </div>
            <div className="rounded-lg border border-border px-3.5 py-2 bg-muted/20">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Batches</p>
              <p className="text-base font-bold text-foreground">
                {batches.length} ({totalBatchQty.toLocaleString("en-IN")} {product.unit})
              </p>
            </div>
            <div className="rounded-lg border border-border px-3.5 py-2 bg-muted/20">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Selling price</p>
              <p className="text-base font-bold text-foreground">
                ₹{(Number(product.unit_price) || 0).toLocaleString("en-IN")}/{product.unit}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="panel overflow-hidden">
        <div className="px-5 py-3.5 border-b border-border flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-foreground">Batch List &amp; COA</h2>
            <p className="text-xs text-muted-foreground">
              Quantity per batch with Certificate of Analysis (COA) view &amp; download.
            </p>
          </div>
          <span className="text-xs text-muted-foreground">
            {batches.length} batch{batches.length === 1 ? "" : "es"}
          </span>
        </div>

        {batches.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            No batches recorded for this product yet. Receive a Supplier Purchase Invoice or import a COA to add a batch.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table w-full text-xs">
              <thead>
                <tr>
                  <th className="text-left">Batch / Lot #</th>
                  <th className="text-right">Quantity</th>
                  <th className="text-left">Mfg Date</th>
                  <th className="text-left">Expiry Date</th>
                  <th className="text-left">Supplier / PO</th>
                  <th className="text-right">COA</th>
                </tr>
              </thead>
              <tbody>
                {batches.map((b) => {
                  const qty = Number(b.quantity) || 0;
                  const unit = b.unit || product.unit;
                  const viewBusy = busyCoaId === `${b.id}:view`;
                  const dlBusy = busyCoaId === `${b.id}:download`;
                  return (
                    <tr key={b.id}>
                      <td className="font-mono font-semibold text-foreground">
                        {b.batch_number}
                      </td>
                      <td className="text-right font-semibold text-foreground">
                        {qty.toLocaleString("en-IN")} {unit}
                      </td>
                      <td>{fmtDate(b.mfg_date)}</td>
                      <td>{fmtDate(b.expiry_date)}</td>
                      <td>
                        <div className="text-foreground">{b.supplier_name || "—"}</div>
                        {b.purchase_order_id && (
                          <div className="text-[10px] font-mono text-muted-foreground">
                            PO #{b.purchase_order_id}
                          </div>
                        )}
                      </td>
                      <td className="text-right">
                        {b.has_coa ? (
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 px-2.5 text-xs gap-1"
                              disabled={viewBusy || dlBusy}
                              onClick={() => openCoa(b, "view")}
                              title={b.coa_file_name || "View COA"}
                            >
                              {viewBusy ? (
                                <Loader2 className="size-3 animate-spin" />
                              ) : (
                                <Eye className="size-3" />
                              )}
                              View
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 px-2.5 text-xs gap-1"
                              disabled={viewBusy || dlBusy}
                              onClick={() => openCoa(b, "download")}
                              title={`Download ${b.coa_file_name || "COA"}`}
                            >
                              {dlBusy ? (
                                <Loader2 className="size-3 animate-spin" />
                              ) : (
                                <Download className="size-3" />
                              )}
                              Download
                            </Button>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                            <FileText className="size-3 opacity-50" />
                            No COA
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
