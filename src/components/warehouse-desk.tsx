import { useEffect, useMemo, useState } from "react";
import { Camera, Package, Truck } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { companies } from "@/lib/workspace-data";
import { takeLivePhoto } from "@/lib/live-capture";
import { saveWarehouseInboundPhoto } from "@/lib/po-documents";
import {
  getWarehousePrefs,
  setWarehousePrefs,
  subscribeWarehousePrefs,
  warehouseUi,
  WAREHOUSE_FONT_SCALE,
  type WarehouseFontSize,
  type WarehouseLang,
  type WarehousePrefs,
} from "@/lib/warehouse-prefs";
import {
  parseOrderItemsSummary,
  poRemainingQuantity,
  receivePurchaseGoods,
  warehouseReleaseOrder,
  type DBDelivery,
  type DBOrder,
  type DBPurchaseOrder,
} from "@/lib/erp-service";

type Lane = "supplier" | "customer";
type DeskView = "desk" | "settings";

type Props = {
  orders: DBOrder[];
  purchaseOrders: DBPurchaseOrder[];
  deliveries: DBDelivery[];
  actorName: string;
  onRefresh: () => void;
  view?: DeskView;
};

/** Keep the name readable — drop PO refs and long suffixes. */
function shortGoodsLine(raw?: string | null) {
  const text = (raw || "").trim();
  if (!text) return "";
  return text
    .replace(/\s*[·•|]\s*PO\s*Ref[:\s].*$/i, "")
    .replace(/\s+PO\s*Ref[:\s].*$/i, "")
    .trim();
}

export function WarehouseDesk({
  orders,
  purchaseOrders,
  deliveries,
  actorName,
  onRefresh,
  view = "desk",
}: Props) {
  const [lane, setLane] = useState<Lane>("customer");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [prefs, setPrefs] = useState<WarehousePrefs>(() => getWarehousePrefs());

  useEffect(() => subscribeWarehousePrefs(setPrefs), []);

  const t = (key: Parameters<typeof warehouseUi>[1]) => warehouseUi(prefs.lang, key);
  const scale = WAREHOUSE_FONT_SCALE[prefs.fontSize];

  const customerRows = useMemo(() => {
    return orders
      .filter((order) => {
        const line = parseOrderItemsSummary(order.items_summary);
        const orderedQty = Number(line?.quantity) || 0;
        const deliveredBefore = deliveries
          .filter(
            (d) =>
              d.order_id === order.id &&
              ["Delivered", "Partially Delivered"].includes(d.status),
          )
          .reduce((sum, d) => {
            const qty = Number(d.delivered_quantity);
            if (Number.isFinite(qty) && qty > 0) return sum + qty;
            return d.status === "Delivered" ? sum + orderedQty : sum;
          }, 0);
        const remaining = Math.max(0, orderedQty - deliveredBefore);
        return (
          order.status === "Ready to dispatch" ||
          order.status === "Approved" ||
          (order.status === "Partially Delivered" && remaining > 0)
        );
      })
      .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));
  }, [orders, deliveries]);

  const supplierRows = useMemo(() => {
    return purchaseOrders
      .filter((po) => po.status === "In transit" && poRemainingQuantity(po) > 0)
      .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));
  }, [purchaseOrders]);

  const photoCustomer = async (order: DBOrder) => {
    if (busyId) return;
    setBusyId(order.id);
    try {
      const photoDataUrl = await takeLivePhoto();
      await warehouseReleaseOrder({
        orderId: order.id,
        companyId: order.company_id,
        photoDataUrl,
        releasedByName: actorName,
      });
      toast.success(t("photoSaved"), {
        description: order.customer_name,
      });
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  };

  const photoSupplier = async (po: DBPurchaseOrder) => {
    if (busyId) return;
    setBusyId(po.id);
    try {
      const photoDataUrl = await takeLivePhoto();
      const remaining = poRemainingQuantity(po);
      saveWarehouseInboundPhoto(po.id, photoDataUrl);
      await receivePurchaseGoods(po.id, po.company_id, actorName, {
        receiveQty: remaining,
        notes: [
          `Warehouse supplier photo by ${actorName}`,
          `Photo captured ${new Date().toLocaleString()}`,
        ].join(" · "),
        requireProductId: Boolean(po.product_id),
      });
      toast.success(t("photoSaved"), {
        description: po.supplier_name,
      });
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  };

  const updateFont = (fontSize: WarehouseFontSize) => {
    setPrefs(setWarehousePrefs({ fontSize }));
  };

  const updateLang = (lang: WarehouseLang) => {
    setPrefs(setWarehousePrefs({ lang }));
  };

  const count = lane === "customer" ? customerRows.length : supplierRows.length;

  if (view === "settings") {
    return (
      <div className="warehouse-desk" style={{ ["--wh-scale" as string]: String(scale) }}>
        <header className="warehouse-desk-head">
          <h1 className="warehouse-desk-heading">{t("settingsTitle")}</h1>
          <p className="warehouse-desk-help">{t("settingsHelp")}</p>
        </header>

        <section className="warehouse-settings-block" aria-labelledby="wh-font-label">
          <h2 id="wh-font-label" className="warehouse-settings-label">
            {t("fontSize")}
          </h2>
          <div className="warehouse-settings-options">
            {(
              [
                ["normal", "fontNormal"],
                ["large", "fontLarge"],
                ["xlarge", "fontXlarge"],
              ] as const
            ).map(([value, labelKey]) => (
              <button
                key={value}
                type="button"
                className={`warehouse-settings-option ${prefs.fontSize === value ? "is-active" : ""}`}
                onClick={() => updateFont(value)}
              >
                {t(labelKey)}
              </button>
            ))}
          </div>
        </section>

        <section className="warehouse-settings-block" aria-labelledby="wh-lang-label">
          <h2 id="wh-lang-label" className="warehouse-settings-label">
            {t("language")}
          </h2>
          <div className="warehouse-settings-options">
            <button
              type="button"
              className={`warehouse-settings-option ${prefs.lang === "en" ? "is-active" : ""}`}
              onClick={() => updateLang("en")}
            >
              {t("langEnglish")}
            </button>
            <button
              type="button"
              className={`warehouse-settings-option ${prefs.lang === "kn" ? "is-active" : ""}`}
              onClick={() => updateLang("kn")}
            >
              {t("langKannada")}
            </button>
          </div>
        </section>

        <Link to="/logistics" className="warehouse-settings-back">
          {t("backToList")}
        </Link>
      </div>
    );
  }

  return (
    <div className="warehouse-desk" style={{ ["--wh-scale" as string]: String(scale) }}>
      <header className="warehouse-desk-head">
        <h1 className="warehouse-desk-heading">{t("heading")}</h1>
        <p className="warehouse-desk-help">{t("help")}</p>
      </header>

      <div className="warehouse-desk-tabs" role="tablist" aria-label={t("heading")}>
        <button
          type="button"
          role="tab"
          aria-selected={lane === "customer"}
          className={`warehouse-desk-tab ${lane === "customer" ? "is-active" : ""}`}
          onClick={() => setLane("customer")}
        >
          {t("customer")}
          <span className="warehouse-desk-tab-count">{customerRows.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={lane === "supplier"}
          className={`warehouse-desk-tab ${lane === "supplier" ? "is-active" : ""}`}
          onClick={() => setLane("supplier")}
        >
          {t("supplier")}
          <span className="warehouse-desk-tab-count">{supplierRows.length}</span>
        </button>
      </div>

      {lane === "customer" ? (
        <div className="warehouse-desk-list">
          {customerRows.map((order) => {
            const companyShort =
              companies.find((c) => c.id === order.company_id)?.short || "";
            const goods = shortGoodsLine(order.items_summary);
            const busy = busyId === order.id;
            return (
              <article key={order.id} className="warehouse-desk-card">
                <div className="warehouse-desk-card-body">
                  {companyShort ? (
                    <p className="warehouse-desk-company">{companyShort}</p>
                  ) : null}
                  <h2 className="warehouse-desk-title">{order.customer_name}</h2>
                  {goods ? <p className="warehouse-desk-meta">{goods}</p> : null}
                </div>
                <button
                  type="button"
                  className="warehouse-desk-photo-btn"
                  disabled={Boolean(busyId)}
                  onClick={() => void photoCustomer(order)}
                >
                  <Camera className="warehouse-desk-photo-icon" aria-hidden />
                  {busy ? t("openingCamera") : t("takePhoto")}
                </button>
              </article>
            );
          })}
          {count === 0 ? (
            <div className="warehouse-desk-empty">
              <Truck className="warehouse-desk-empty-icon" aria-hidden />
              <p className="warehouse-desk-empty-title">{t("emptyTitle")}</p>
              <p className="warehouse-desk-empty-text">{t("emptyCustomer")}</p>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="warehouse-desk-list">
          {supplierRows.map((po) => {
            const companyShort =
              companies.find((c) => c.id === po.company_id)?.short || "";
            const goods = shortGoodsLine(po.product_name);
            const busy = busyId === po.id;
            return (
              <article key={po.id} className="warehouse-desk-card">
                <div className="warehouse-desk-card-body">
                  {companyShort ? (
                    <p className="warehouse-desk-company">{companyShort}</p>
                  ) : null}
                  <h2 className="warehouse-desk-title">{po.supplier_name}</h2>
                  {goods ? <p className="warehouse-desk-meta">{goods}</p> : null}
                </div>
                <button
                  type="button"
                  className="warehouse-desk-photo-btn"
                  disabled={Boolean(busyId)}
                  onClick={() => void photoSupplier(po)}
                >
                  <Camera className="warehouse-desk-photo-icon" aria-hidden />
                  {busy ? t("openingCamera") : t("takePhoto")}
                </button>
              </article>
            );
          })}
          {count === 0 ? (
            <div className="warehouse-desk-empty">
              <Package className="warehouse-desk-empty-icon" aria-hidden />
              <p className="warehouse-desk-empty-title">{t("emptyTitle")}</p>
              <p className="warehouse-desk-empty-text">{t("emptySupplier")}</p>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
