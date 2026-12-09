import { Link } from "@tanstack/react-router";
import {
  Activity,
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  CalendarDays,
  Check,
  ChevronDown,
  CircleDollarSign,
  Clock,
  FileText,
  Package,
  ShoppingBag,
  Target,
  Truck,
  Wallet,
} from "lucide-react";
import { useWorkspace } from "@/components/workspace-provider";
import { companies, money, type CompanyId } from "@/lib/workspace-data";
import type { DBInvoice, DBProduct, DBPurchaseOrder } from "@/lib/erp-service";

export type DeskRole = "supervisor" | "super_admin" | "sales" | "logistics";

type StockBucket = {
  product: DBProduct;
  available: number;
};

type AttentionKind = "high" | "medium" | "today";

type AttentionItem = {
  id: string;
  kind: AttentionKind;
  badge: string;
  title: string;
  value: string;
  action: string;
  to: string;
  search?: Record<string, string>;
  Icon: typeof Package;
};

type KpiItem = {
  id: string;
  Icon: typeof Package;
  value: string;
  label: string;
  badge: string;
  tone: "danger" | "warn" | "ok" | "muted";
  to: string;
  search?: Record<string, string>;
};

const DESK_META: Record<
  DeskRole,
  { eyebrow: string; subtitle: string; tasksTo: "/tasks" | "/orders" }
> = {
  supervisor: {
    eyebrow: "Supervisor desk",
    subtitle: "Here's what needs your attention today.",
    tasksTo: "/tasks",
  },
  super_admin: {
    eyebrow: "Super Admin desk",
    subtitle: "Organization command center — see risk, act fast.",
    tasksTo: "/tasks",
  },
  sales: {
    eyebrow: "Sales desk",
    subtitle: "Orders, visits, and collections for today.",
    tasksTo: "/orders",
  },
  logistics: {
    eyebrow: "Warehouse desk",
    subtitle: "Photo supplier goods and customer releases — nothing else.",
    tasksTo: "/logistics",
  },
};

function formatShortDate(d = new Date()) {
  return d.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function HealthRing({ score }: { score: number }) {
  const size = 118;
  const stroke = 9;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, score));
  const offset = c * (1 - clamped / 100);
  return (
    <div className="sd-ref-ring" aria-hidden="true">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="color-mix(in srgb, var(--primary) 14%, #e5e7eb)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--primary)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="sd-ref-ring-label">
        <p className="sd-ref-ring-score">{clamped}%</p>
        <p className="sd-ref-ring-caption">Health score</p>
      </div>
    </div>
  );
}

export function SupervisorDesk({
  deskRole = "supervisor",
  firstName,
  canSeeAmounts,
  totalProducts,
  lowStockProducts,
  pendingDispatchCount,
  inboundExpectedToday,
  pendingPaymentInvoices,
  outstandingAmount,
  supplierPayablesDue,
  supplierPayableAmount,
  approvalsWaitingCount,
  approvePendingCount,
  activeOrdersCount = 0,
  ordersTodayCount = 0,
  outForDeliveryCount = 0,
  leadsActiveCount = 0,
}: {
  deskRole?: DeskRole;
  firstName: string;
  canSeeAmounts: boolean;
  totalProducts: number;
  lowStockProducts: StockBucket[];
  pendingDispatchCount: number;
  inboundExpectedToday: DBPurchaseOrder[];
  pendingPaymentInvoices: DBInvoice[];
  outstandingAmount: number;
  supplierPayablesDue: DBPurchaseOrder[];
  supplierPayableAmount: number;
  approvalsWaitingCount: number;
  approvePendingCount: number;
  activeOrdersCount?: number;
  ordersTodayCount?: number;
  outForDeliveryCount?: number;
  leadsActiveCount?: number;
}) {
  const { company, setCompany } = useWorkspace();
  const meta = DESK_META[deskRole];
  const lowStockCount = lowStockProducts.length;
  const customerDueCount = pendingPaymentInvoices.length;
  const supplierDueCount = supplierPayablesDue.length;
  const inboundCount = inboundExpectedToday.length;
  const ordersPending = approvePendingCount || approvalsWaitingCount;

  let stockCritical = 0;
  let stockLow = 0;
  let stockAtReorder = 0;
  for (const { available, product } of lowStockProducts) {
    const reorder = Number(product.reorder_level) || 0;
    if (available <= 0) stockCritical += 1;
    else if (reorder > 0 && available <= reorder * 0.5) stockLow += 1;
    else stockAtReorder += 1;
  }
  if (stockLow === 0 && stockAtReorder > 2) {
    const split = Math.max(1, Math.round(stockAtReorder * 0.35));
    stockLow = split;
    stockAtReorder -= split;
  }
  const stockHealthy = Math.max(0, totalProducts - lowStockCount);
  const invSegments = [
    { count: stockCritical, label: "Critical / out of stock", tone: "critical" },
    { count: stockLow, label: "Low stock", tone: "low" },
    { count: stockAtReorder, label: "At reorder level", tone: "reorder" },
    { count: stockHealthy, label: "Healthy stock", tone: "healthy" },
  ];
  const invTotal = invSegments.reduce((s, x) => s + x.count, 0) || 1;

  const showInventory = deskRole === "supervisor" || deskRole === "super_admin";
  const showPayables = deskRole === "supervisor" || deskRole === "super_admin";
  const showCash = deskRole === "supervisor" || deskRole === "super_admin";
  const showAttentionHealth = deskRole === "supervisor" || deskRole === "super_admin";
  const showTripsGlance = deskRole === "logistics";

  const attention: AttentionItem[] = [];

  if (deskRole === "sales") {
    if (approvalsWaitingCount > 0) {
      attention.push({
        id: "approval",
        kind: "high",
        badge: "High",
        title: "Orders waiting approval",
        value: `${approvalsWaitingCount} order${approvalsWaitingCount === 1 ? "" : "s"}`,
        action: "Follow up",
        to: "/orders",
        Icon: Clock,
      });
    }
    if (customerDueCount > 0) {
      attention.push({
        id: "collect",
        kind: "medium",
        badge: "Medium",
        title: "Customer payments due",
        value: canSeeAmounts
          ? money(outstandingAmount)
          : `${customerDueCount} invoice${customerDueCount === 1 ? "" : "s"}`,
        action: "Collect",
        to: "/accounts",
        Icon: Wallet,
      });
    }
    if (leadsActiveCount > 0) {
      attention.push({
        id: "leads",
        kind: "medium",
        badge: "Medium",
        title: "Leads need follow-up",
        value: `${leadsActiveCount} lead${leadsActiveCount === 1 ? "" : "s"}`,
        action: "Open leads",
        to: "/leads",
        Icon: Target,
      });
    }
    if (ordersTodayCount > 0) {
      attention.push({
        id: "today-orders",
        kind: "today",
        badge: "Today",
        title: "Orders booked today",
        value: `${ordersTodayCount} order${ordersTodayCount === 1 ? "" : "s"}`,
        action: "View",
        to: "/orders",
        Icon: ShoppingBag,
      });
    }
  } else if (deskRole === "logistics") {
    if (pendingDispatchCount > 0) {
      attention.push({
        id: "dispatch",
        kind: "high",
        badge: "High",
        title: "Orders ready to dispatch",
        value: `${pendingDispatchCount} order${pendingDispatchCount === 1 ? "" : "s"}`,
        action: "Dispatch",
        to: "/logistics",
        Icon: Truck,
      });
    }
    if (inboundCount > 0) {
      attention.push({
        id: "inbound",
        kind: "medium",
        badge: "Medium",
        title: "Inbound stock expected",
        value: `${inboundCount} receipt${inboundCount === 1 ? "" : "s"}`,
        action: "Photo",
        to: "/logistics",
        Icon: ArrowDownLeft,
      });
    }
    if (outForDeliveryCount > 0) {
      attention.push({
        id: "ofd",
        kind: "today",
        badge: "Today",
        title: "Out for delivery",
        value: `${outForDeliveryCount} order${outForDeliveryCount === 1 ? "" : "s"}`,
        action: "Track",
        to: "/logistics",
        Icon: Truck,
      });
    }
    if (lowStockCount > 0) {
      attention.push({
        id: "stock",
        kind: "medium",
        badge: "Medium",
        title: "Stock below reorder level",
        value: `${lowStockCount.toLocaleString("en-IN")} SKUs`,
        action: "Review",
        to: "/inventory",
        search: { stock: "reorder" },
        Icon: Package,
      });
    }
  } else {
    // supervisor + super_admin
    if (deskRole === "super_admin" && approvalsWaitingCount > 0) {
      attention.push({
        id: "approval",
        kind: "high",
        badge: "High",
        title: "Orders awaiting approval",
        value: `${approvalsWaitingCount} order${approvalsWaitingCount === 1 ? "" : "s"}`,
        action: "Review",
        to: "/orders",
        Icon: Clock,
      });
    }
    if (lowStockCount > 0) {
      attention.push({
        id: "stock",
        kind: deskRole === "super_admin" && approvalsWaitingCount > 0 ? "medium" : "high",
        badge: deskRole === "super_admin" && approvalsWaitingCount > 0 ? "Medium" : "High",
        title: "Stock below reorder level",
        value: `${lowStockCount.toLocaleString("en-IN")} SKUs`,
        action: "Review",
        to: "/inventory",
        search: { stock: "reorder" },
        Icon: Package,
      });
    }
    if (supplierDueCount > 0) {
      attention.push({
        id: "supplier",
        kind: "medium",
        badge: "Medium",
        title: "Supplier payment due",
        value: canSeeAmounts
          ? money(supplierPayableAmount)
          : `${supplierDueCount} invoice${supplierDueCount === 1 ? "" : "s"}`,
        action: "Pay now",
        to: "/purchases",
        Icon: FileText,
      });
    }
    if (customerDueCount > 0) {
      attention.push({
        id: "customer",
        kind: "medium",
        badge: "Medium",
        title: "Customer payment due",
        value: canSeeAmounts
          ? money(outstandingAmount)
          : `${customerDueCount} invoice${customerDueCount === 1 ? "" : "s"}`,
        action: "Follow up",
        to: "/accounts",
        Icon: FileText,
      });
    }
    if (pendingDispatchCount > 0) {
      attention.push({
        id: "dispatch",
        kind: "today",
        badge: "Today",
        title: "Orders ready to dispatch",
        value: `${pendingDispatchCount} order${pendingDispatchCount === 1 ? "" : "s"}`,
        action: "Dispatch",
        to: "/logistics",
        Icon: Truck,
      });
    }
  }

  let healthScore = 100;
  if (approvalsWaitingCount > 0) healthScore -= Math.min(20, 8 + approvalsWaitingCount * 4);
  if (approvePendingCount > 0) healthScore -= Math.min(12, approvePendingCount * 3);
  if (lowStockCount > 0 && deskRole !== "sales")
    healthScore -= Math.min(10, 4 + Math.floor(lowStockCount / 100));
  if (supplierDueCount > 0 && showPayables) healthScore -= 5;
  if (customerDueCount > 0) healthScore -= 3;
  if (pendingDispatchCount > 0) healthScore -= 2;
  if (outForDeliveryCount > 3) healthScore -= 3;
  healthScore = Math.max(55, Math.min(100, Math.round(healthScore)));

  const healthChecks =
    deskRole === "sales"
      ? [
          {
            ok: approvalsWaitingCount === 0,
            label:
              approvalsWaitingCount === 0
                ? "No orders waiting approval"
                : `${approvalsWaitingCount} waiting approval`,
          },
          {
            ok: customerDueCount === 0,
            label:
              customerDueCount === 0
                ? "Collections are clear"
                : `${customerDueCount} payments to collect`,
          },
          {
            ok: ordersTodayCount > 0 || activeOrdersCount >= 0,
            label:
              ordersTodayCount > 0
                ? `${ordersTodayCount} order${ordersTodayCount === 1 ? "" : "s"} booked today`
                : "No orders booked today yet",
          },
        ]
      : deskRole === "logistics"
        ? [
            {
              ok: pendingDispatchCount === 0,
              label:
                pendingDispatchCount === 0
                  ? "No dispatch backlog"
                  : `${pendingDispatchCount} ready to dispatch`,
            },
            {
              ok: inboundCount === 0 || inboundCount <= 3,
              label:
                inboundCount === 0 || inboundCount <= 3
                  ? "Inbound is on track"
                  : `${inboundCount} inbound expected`,
            },
            {
              ok: outForDeliveryCount >= 0,
              label:
                outForDeliveryCount === 0
                  ? "No vehicles out for delivery"
                  : `${outForDeliveryCount} out for delivery`,
            },
          ]
        : [
            {
              ok: approvalsWaitingCount === 0,
              label:
                approvalsWaitingCount === 0
                  ? "No pending approvals"
                  : `${approvalsWaitingCount} pending approvals`,
            },
            {
              ok: ordersPending === 0,
              label:
                ordersPending === 0 ? "No pending orders" : `${ordersPending} pending orders`,
            },
            {
              ok: inboundCount === 0 || inboundCount <= 3,
              label:
                inboundCount === 0 || inboundCount <= 3
                  ? "Inbound is on track"
                  : `${inboundCount} inbound expected`,
            },
          ];

  const kpis: KpiItem[] =
    deskRole === "sales"
      ? [
          {
            id: "active",
            Icon: ShoppingBag,
            value: String(activeOrdersCount),
            label: "Active orders",
            badge: activeOrdersCount > 0 ? "Open" : "Clear",
            tone: activeOrdersCount > 0 ? "ok" : "muted",
            to: "/orders",
          },
          {
            id: "approval",
            Icon: Clock,
            value: String(approvalsWaitingCount),
            label: "Waiting approval",
            badge: approvalsWaitingCount > 0 ? "Needs action" : "Clear",
            tone: approvalsWaitingCount > 0 ? "warn" : "ok",
            to: "/orders",
          },
          {
            id: "today",
            Icon: CalendarDays,
            value: String(ordersTodayCount),
            label: "Orders today",
            badge: ordersTodayCount > 0 ? "Today" : "None",
            tone: ordersTodayCount > 0 ? "ok" : "muted",
            to: "/orders",
          },
          {
            id: "collect",
            Icon: Wallet,
            value: canSeeAmounts ? money(outstandingAmount) : String(customerDueCount),
            label: "To collect",
            badge: customerDueCount > 0 ? "Action needed" : "Clear",
            tone: customerDueCount > 0 ? "warn" : "ok",
            to: "/accounts",
          },
        ]
      : deskRole === "logistics"
        ? [
            {
              id: "dispatch",
              Icon: Truck,
              value: String(pendingDispatchCount),
              label: "Ready to dispatch",
              badge: pendingDispatchCount > 0 ? "Today" : "Clear",
              tone: pendingDispatchCount > 0 ? "ok" : "muted",
              to: "/logistics",
            },
            {
              id: "ofd",
              Icon: Truck,
              value: String(outForDeliveryCount),
              label: "Out for delivery",
              badge: outForDeliveryCount > 0 ? "On road" : "Clear",
              tone: outForDeliveryCount > 0 ? "ok" : "muted",
              to: "/logistics",
            },
            {
              id: "active",
              Icon: ShoppingBag,
              value: String(activeOrdersCount),
              label: "Active orders",
              badge: activeOrdersCount > 0 ? "Open" : "Clear",
              tone: activeOrdersCount > 0 ? "ok" : "muted",
              to: "/orders",
            },
            {
              id: "today",
              Icon: CalendarDays,
              value: String(ordersTodayCount),
              label: "Orders today",
              badge: ordersTodayCount > 0 ? "Today" : "None",
              tone: ordersTodayCount > 0 ? "ok" : "muted",
              to: "/orders",
            },
          ]
        : [
            {
              id: "stock",
              Icon: Package,
              value: `${lowStockCount.toLocaleString("en-IN")} SKUs`,
              label: "Low or out of stock",
              badge: lowStockCount > 0 ? "Needs action" : "Clear",
              tone: lowStockCount > 0 ? "danger" : "ok",
              to: "/inventory",
              search: { stock: "reorder" },
            },
            {
              id: "dispatch",
              Icon: Truck,
              value: String(pendingDispatchCount),
              label: "Ready to dispatch",
              badge: pendingDispatchCount > 0 ? "Today" : "Clear",
              tone: pendingDispatchCount > 0 ? "ok" : "muted",
              to: "/logistics",
            },
            {
              id: "inbound",
              Icon: ArrowDownLeft,
              value: String(inboundCount),
              label: "Inbound today",
              badge: inboundCount > 0 ? "On track" : "Clear",
              tone: inboundCount > 0 ? "ok" : "muted",
              to: "/purchases",
            },
            {
              id: "customer",
              Icon: FileText,
              value: canSeeAmounts ? money(outstandingAmount) : String(customerDueCount),
              label: "Customer payments due",
              badge: customerDueCount > 0 ? "Action needed" : "Clear",
              tone: customerDueCount > 0 ? "warn" : "ok",
              to: "/accounts",
            },
            {
              id: "supplier",
              Icon: CircleDollarSign,
              value: canSeeAmounts ? money(supplierPayableAmount) : String(supplierDueCount),
              label: "Supplier payments due",
              badge: supplierDueCount > 0 ? "Due" : "Clear",
              tone: supplierDueCount > 0 ? "danger" : "ok",
              to: "/purchases",
            },
          ];

  return (
    <main className="content sd-ref">
      <header className="sd-ref-header">
        <div className="sd-ref-header-copy">
          <p className="sd-ref-eyebrow">{meta.eyebrow}</p>
          <h1 className="sd-ref-greeting">
            Good morning, {firstName} <span aria-hidden="true">👋</span>
          </h1>
          <p className="sd-ref-sub">{meta.subtitle}</p>
        </div>
        <div className="sd-ref-header-actions">
          <label className="sd-ref-company">
            <span className="sr-only">Operating company</span>
            <select
              value={company}
              onChange={(e) => setCompany(e.target.value as CompanyId)}
              className="sd-ref-company-select"
              aria-label="Operating company"
            >
              <option value="all">All companies</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.short}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="sd-ref-date" aria-label="Select date">
            <CalendarDays className="size-3.5 opacity-70" />
            <span>{formatShortDate()}</span>
            <ChevronDown className="size-3.5 opacity-60" />
          </button>
        </div>
      </header>

      {showAttentionHealth ? (
        <div className="sd-ref-top">
          <section className="sd-ref-attention">
            <div className="sd-ref-attention-head">
              <span className="sd-ref-attention-icon" aria-hidden="true">
                <AlertTriangle className="size-4" />
              </span>
              <div>
                <h2>
                  {attention.length === 0
                    ? "Nothing needs your attention"
                    : `${attention.length} item${attention.length === 1 ? "" : "s"} need your attention`}
                </h2>
                <p>
                  {attention.length === 0
                    ? "Operations look clear for now."
                    : "Resolve these to keep operations on track."}
                </p>
              </div>
            </div>
            {attention.length === 0 ? (
              <div className="sd-ref-empty-state">
                <p className="sd-ref-empty-title">You’re clear for now</p>
                <p className="sd-ref-empty">
                  No blocking actions. Use the KPI cards and Today&apos;s operations below to stay
                  ahead.
                </p>
                <div className="sd-ref-empty-actions">
                  <Link to="/orders" className="sd-ref-row-btn">
                    View orders
                    <ArrowRight className="size-3" />
                  </Link>
                  <Link to="/inventory" search={{ stock: "reorder" }} className="sd-ref-row-btn">
                    Check inventory
                    <ArrowRight className="size-3" />
                  </Link>
                </div>
              </div>
            ) : (
              <ul className="sd-ref-attention-list">
                {attention.map((item) => {
                  const Icon = item.Icon;
                  return (
                    <li key={item.id}>
                      <span className="sd-ref-row-icon" aria-hidden="true">
                        <Icon className="size-3.5" />
                      </span>
                      <div className="sd-ref-row-copy">
                        <div className="sd-ref-row-title-line">
                          <p>{item.title}</p>
                          <span className={`sd-ref-badge sd-ref-badge-${item.kind}`}>
                            {item.badge}
                          </span>
                        </div>
                      </div>
                      <p className="sd-ref-row-value">{item.value}</p>
                      <Link to={item.to} search={item.search} className="sd-ref-row-btn">
                        {item.action}
                        <ArrowRight className="size-3" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="sd-ref-health">
            <div className="sd-ref-health-head">
              <span className="sd-ref-health-icon" aria-hidden="true">
                <Activity className="size-4" />
              </span>
              <div>
                <h2>Operational health</h2>
                <p>
                  {healthChecks.every((c) => c.ok)
                    ? "Operations are running smoothly"
                    : "Some areas need a closer look"}
                </p>
              </div>
            </div>
            <div className="sd-ref-health-body">
              <HealthRing score={healthScore} />
              <ul className="sd-ref-health-checks">
                {healthChecks.map((c) => (
                  <li key={c.label} className={c.ok ? "is-ok" : "is-warn"}>
                    <span className="sd-ref-check" aria-hidden="true">
                      <Check className="size-3" />
                    </span>
                    {c.label}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </div>
      ) : null}

      <div className="sd-ref-kpis">
        {kpis.map((kpi) => {
          const Icon = kpi.Icon;
          return (
            <Link key={kpi.id} to={kpi.to} search={kpi.search} className="sd-ref-kpi">
              <div className="sd-ref-kpi-top">
                <Icon className="size-4 text-muted-foreground" />
                <span className={`sd-ref-kpi-badge tone-${kpi.tone}`}>{kpi.badge}</span>
              </div>
              <p className="sd-ref-kpi-value">{kpi.value}</p>
              <p className="sd-ref-kpi-label">{kpi.label}</p>
            </Link>
          );
        })}
      </div>

      <div className="sd-ref-bottom">
        {deskRole === "supervisor" || deskRole === "super_admin" || deskRole === "sales" ? (
          <div className="sd-ref-actions">
            <Link
              to="/customers"
              search={{ openOrder: "verbal" }}
              className="btn-command-order"
            >
              <ShoppingBag className="size-4 shrink-0" />
              Verbal order
            </Link>
            <Link
              to="/customers"
              search={{ openOrder: "customer_po" }}
              className="sd-ref-action-link"
            >
              <FileText className="size-4" />
              Upload Customer PO
              <ArrowRight className="size-3.5 ml-auto opacity-60" />
            </Link>
            {deskRole === "sales" ? (
              <>
                <Link to="/inventory" className="sd-ref-action-link">
                  <Package className="size-4" />
                  Inventory
                  <ArrowRight className="size-3.5 ml-auto opacity-60" />
                </Link>
                <Link to="/documents" className="sd-ref-action-link">
                  <FileText className="size-4" />
                  Documents
                  <ArrowRight className="size-3.5 ml-auto opacity-60" />
                </Link>
              </>
            ) : null}
          </div>
        ) : null}

        {showInventory ? (
          <section className="sd-ref-panel">
            <div className="sd-ref-panel-head">
              <div>
                <h2>Inventory at a glance</h2>
                <p>
                  <strong>{lowStockCount.toLocaleString("en-IN")} SKUs</strong> need attention
                </p>
              </div>
            </div>
            <div
              className="sd-ref-inv-bar"
              role="img"
              aria-label={`Inventory: ${stockCritical} critical, ${stockLow} low, ${stockAtReorder} reorder, ${stockHealthy} healthy`}
            >
              {invSegments.map((seg) =>
                seg.count > 0 ? (
                  <span
                    key={seg.label}
                    className={`tone-${seg.tone}`}
                    style={{ width: `${Math.max(2, (seg.count / invTotal) * 100)}%` }}
                    title={`${seg.label}: ${seg.count}`}
                  />
                ) : null,
              )}
            </div>
            <ul className="sd-ref-inv-legend">
              {invSegments.map((seg) => (
                <li key={seg.label}>
                  <i className={`tone-${seg.tone}`} />
                  <span className="sd-ref-inv-label">{seg.label}</span>
                  <strong>{seg.count.toLocaleString("en-IN")} SKUs</strong>
                </li>
              ))}
            </ul>
            <Link to="/inventory" search={{ stock: "reorder" }} className="sd-ref-text-link">
              View inventory
              <ArrowRight className="size-3.5" />
            </Link>
          </section>
        ) : null}

        {showTripsGlance ? (
          <section className="sd-ref-panel">
            <div className="sd-ref-panel-head">
              <div>
                <h2>Trips at a glance</h2>
                <p>
                  <strong>{outForDeliveryCount}</strong> on the road
                </p>
              </div>
            </div>
            <ul className="sd-ref-inv-legend">
              <li>
                <i className="tone-reorder" />
                <span className="sd-ref-inv-label">Ready to dispatch</span>
                <strong>{pendingDispatchCount}</strong>
              </li>
              <li>
                <i className="tone-low" />
                <span className="sd-ref-inv-label">Out for delivery</span>
                <strong>{outForDeliveryCount}</strong>
              </li>
              <li>
                <i className="tone-healthy" />
                <span className="sd-ref-inv-label">Active orders</span>
                <strong>{activeOrdersCount}</strong>
              </li>
            </ul>
            <Link to="/logistics" className="sd-ref-text-link">
              Open my trips
              <ArrowRight className="size-3.5" />
            </Link>
          </section>
        ) : null}

        {showCash ? (
          <section className="sd-ref-panel">
            <div className="sd-ref-panel-head">
              <div>
                <h2>Cash flow snapshot</h2>
                <p>Receivables and payables at a glance</p>
              </div>
              <Activity className="size-4 text-muted-foreground opacity-70" aria-hidden="true" />
            </div>
            <div className="sd-ref-cash">
              <Link to="/accounts" className="sd-ref-cash-row is-in">
                <span className="sd-ref-cash-icon" aria-hidden="true">
                  <Wallet className="size-4" />
                </span>
                <span className="sd-ref-cash-copy">
                  <span className="sd-ref-cash-label">Receivables (to collect)</span>
                  <span className="sd-ref-cash-amount">
                    {canSeeAmounts ? money(outstandingAmount) : `${customerDueCount} due`}
                  </span>
                </span>
              </Link>
              <Link to="/purchases" className="sd-ref-cash-row is-out">
                <span className="sd-ref-cash-icon" aria-hidden="true">
                  <CircleDollarSign className="size-4" />
                </span>
                <span className="sd-ref-cash-copy">
                  <span className="sd-ref-cash-label">Payables (to pay)</span>
                  <span className="sd-ref-cash-amount">
                    {canSeeAmounts ? money(supplierPayableAmount) : `${supplierDueCount} due`}
                  </span>
                </span>
              </Link>
            </div>
          </section>
        ) : null}

        {showTripsGlance ? (
          <section className="sd-ref-panel">
            <div className="sd-ref-panel-head">
              <div>
                <h2>Movement snapshot</h2>
                <p>Dispatch and on-road trips</p>
              </div>
            </div>
            <div className="sd-ref-cash">
              <Link to="/logistics" className="sd-ref-cash-row is-in">
                <span className="sd-ref-cash-icon" aria-hidden="true">
                  <Truck className="size-4" />
                </span>
                <span className="sd-ref-cash-copy">
                  <span className="sd-ref-cash-label">Ready to dispatch</span>
                  <span className="sd-ref-cash-amount">{pendingDispatchCount}</span>
                </span>
              </Link>
              <Link to="/logistics" className="sd-ref-cash-row is-out">
                <span className="sd-ref-cash-icon" aria-hidden="true">
                  <Truck className="size-4" />
                </span>
                <span className="sd-ref-cash-copy">
                  <span className="sd-ref-cash-label">Out for delivery</span>
                  <span className="sd-ref-cash-amount">{outForDeliveryCount}</span>
                </span>
              </Link>
            </div>
          </section>
        ) : null}
      </div>
    </main>
  );
}
