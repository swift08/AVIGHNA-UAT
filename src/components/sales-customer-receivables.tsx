import { useMemo, useState } from "react";
import { ChevronDown, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { DBCustomer, DBInvoice } from "@/lib/erp-service";

type Props = {
  customers: DBCustomer[];
  invoices: DBInvoice[];
  money: (value: number) => string;
  onCollect: (invoice: DBInvoice) => void;
  onAddCustomer?: (() => void) | undefined;
  onOpenProfile: (customer: DBCustomer) => void;
};

type DueFilter = "today" | "incoming" | "overdue" | "all" | "customers";

const isOpenInvoice = (inv: DBInvoice) =>
  inv.status !== "Paid" && (Number(inv.remaining_amount) || 0) > 0;

const addDays = (iso: string, days: number) => {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().split("T")[0] || iso;
};

type CustomerDue = {
  key: string;
  customer: DBCustomer;
  dues: DBInvoice[];
  total: number;
  dueToday: number;
  incoming: number;
  overdue: number;
  creditDays: number;
};

export function SalesCustomerReceivables({
  customers,
  invoices,
  money,
  onCollect,
  onAddCustomer,
  onOpenProfile,
}: Props) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<DueFilter>("incoming");
  const [openKey, setOpenKey] = useState<string | null>(null);
  const today = new Date().toISOString().split("T")[0] || "";
  const incomingUntil = addDays(today, 3);

  const rows = useMemo<CustomerDue[]>(() => {
    return customers
      .map((customer) => {
        const creditDays = Number(customer.credit_days) || 30;
        const dues = invoices
          .filter((inv) =>
            inv.customer_id
              ? inv.customer_id === customer.id
              : inv.customer_name === customer.name,
          )
          .filter(isOpenInvoice)
          .sort((a, b) => (a.due_date || "").localeCompare(b.due_date || ""));
        const sum = (list: DBInvoice[]) =>
          list.reduce((s, inv) => s + (Number(inv.remaining_amount) || 0), 0);
        const dueTodayList = dues.filter((inv) => inv.due_date === today);
        const incomingList = dues.filter(
          (inv) => inv.due_date && inv.due_date > today && inv.due_date <= incomingUntil,
        );
        const overdueList = dues.filter((inv) => inv.due_date && inv.due_date < today);
        return {
          key: customer.id || customer.name,
          customer,
          dues,
          total: sum(dues),
          dueToday: sum(dueTodayList),
          incoming: sum(incomingList),
          overdue: sum(overdueList),
          creditDays,
        };
      })
      .sort(
        (a, b) =>
          b.dueToday - a.dueToday ||
          b.incoming - a.incoming ||
          b.overdue - a.overdue ||
          b.total - a.total ||
          a.customer.name.localeCompare(b.customer.name),
      );
  }, [customers, invoices, today, incomingUntil]);

  const withDues = useMemo(() => rows.filter((r) => r.total > 0), [rows]);
  const totalReceivable = withDues.reduce((s, r) => s + r.total, 0);
  const totalDueToday = withDues.reduce((s, r) => s + r.dueToday, 0);
  const totalIncoming = withDues.reduce((s, r) => s + r.incoming, 0);
  const todayCount = withDues.filter((r) => r.dueToday > 0).length;
  const incomingCount = withDues.filter((r) => r.incoming > 0).length;
  const overdueCount = withDues.filter((r) => r.overdue > 0).length;

  const baseRows =
    filter === "today"
      ? withDues.filter((r) => r.dueToday > 0)
      : filter === "incoming"
        ? withDues.filter((r) => r.incoming > 0)
        : filter === "overdue"
          ? withDues.filter((r) => r.overdue > 0)
          : filter === "all"
            ? withDues
            : rows;

  const term = query.trim().toLowerCase();
  const list = baseRows.filter(
    (r) =>
      !term ||
      `${r.customer.name} ${r.customer.phone || ""} ${r.customer.contact_person || ""}`
        .toLowerCase()
        .includes(term),
  );

  const visibleDues = (r: CustomerDue) => {
    if (filter === "today") return r.dues.filter((inv) => inv.due_date === today);
    if (filter === "incoming")
      return r.dues.filter(
        (inv) => inv.due_date && inv.due_date > today && inv.due_date <= incomingUntil,
      );
    if (filter === "overdue") return r.dues.filter((inv) => inv.due_date && inv.due_date < today);
    return r.dues;
  };

  const chips: { id: DueFilter; label: string }[] = [
    { id: "incoming", label: `Incoming (${incomingCount})` },
    { id: "today", label: `Due today (${todayCount})` },
    { id: "overdue", label: `Overdue (${overdueCount})` },
    { id: "all", label: `Due all time (${withDues.length})` },
    { id: "customers", label: `Customers (${customers.length})` },
  ];

  return (
    <div className="sales-receivables space-y-2">
      <div className="sd-ref-kpis" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
        <div className="sd-ref-kpi">
          <p className="sd-ref-kpi-value">{money(totalDueToday)}</p>
          <p className="sd-ref-kpi-label">Due today</p>
        </div>
        <div className="sd-ref-kpi">
          <p className="sd-ref-kpi-value">{money(totalIncoming)}</p>
          <p className="sd-ref-kpi-label">Incoming (3 days)</p>
        </div>
        <div className="sd-ref-kpi">
          <p className="sd-ref-kpi-value">{money(totalReceivable)}</p>
          <p className="sd-ref-kpi-label">Total receivable</p>
        </div>
      </div>

      <div className="field-control-lane">
        <div className="relative min-w-0 flex-1">
          <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground pointer-events-none" />
          <input
            type="search"
            placeholder="Search customer…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="field-control field-control-search"
          />
        </div>
        {onAddCustomer && filter === "customers" ? (
          <Button size="sm" className="field-control field-control-btn gap-1.5" onClick={onAddCustomer}>
            <Plus className="size-3.5" />
            Add customer
          </Button>
        ) : null}
      </div>

      <div className="field-control-lane field-control-chips">
        {chips.map((c) => (
          <button
            key={c.id}
            type="button"
            className={`field-control field-chip ${filter === c.id ? "is-active" : ""}`}
            onClick={() => setFilter(c.id)}
          >
            {c.label}
          </button>
        ))}
      </div>

      <section className="panel divide-y divide-border overflow-hidden">
        {list.length === 0 ? (
          <p className="p-8 text-center text-xs text-muted-foreground">
            {filter === "customers"
              ? "No customers yet."
              : filter === "incoming"
                ? "No collections due in the next 3 days."
                : filter === "today"
                  ? "Nothing due today."
                  : filter === "overdue"
                    ? "No overdue collections."
                    : "No open dues."}
          </p>
        ) : (
          list.map((r) => {
            const expanded = openKey === r.key;
            const dues = visibleDues(r);
            const amount =
              filter === "today"
                ? r.dueToday
                : filter === "incoming"
                  ? r.incoming
                  : filter === "overdue"
                    ? r.overdue
                    : r.total;
            return (
              <div key={r.key}>
                <button
                  type="button"
                  className="w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-muted/40"
                  onClick={() => setOpenKey(expanded ? null : r.key)}
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-foreground truncate">{r.customer.name}</p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      Credit {r.creditDays} days
                      {r.dues.length > 0 ? ` · ${r.dues.length} open` : ""}
                      {r.incoming > 0 ? ` · Incoming ${money(r.incoming)}` : ""}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`text-sm font-bold ${
                        r.dueToday > 0 || r.overdue > 0
                          ? "text-danger"
                          : amount > 0
                            ? "text-foreground"
                            : "text-muted-foreground"
                      }`}
                    >
                      {amount > 0 ? money(amount) : "—"}
                    </p>
                    {r.dueToday > 0 ? (
                      <p className="text-[10px] font-semibold text-danger">Due today</p>
                    ) : r.incoming > 0 ? (
                      <p className="text-[10px] font-semibold text-amber-600">Incoming</p>
                    ) : r.overdue > 0 ? (
                      <p className="text-[10px] font-semibold text-danger">Overdue</p>
                    ) : null}
                  </div>
                  <ChevronDown
                    className={`size-4 text-muted-foreground shrink-0 transition-transform ${
                      expanded ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {expanded ? (
                  <div className="px-4 pb-3 space-y-2 bg-muted/20">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] text-muted-foreground">
                        Profile credit: <strong className="text-foreground">{r.creditDays} days</strong>
                      </p>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 px-2.5 text-xs"
                        onClick={() => onOpenProfile(r.customer)}
                      >
                        Open profile
                      </Button>
                    </div>
                    {dues.length === 0 ? (
                      <p className="py-3 text-center text-xs text-muted-foreground">
                        No dues in this filter.
                      </p>
                    ) : (
                      dues.map((inv) => {
                        const overdue = Boolean(inv.due_date && inv.due_date < today);
                        const isToday = inv.due_date === today;
                        const isIncoming = Boolean(
                          inv.due_date && inv.due_date > today && inv.due_date <= incomingUntil,
                        );
                        return (
                          <div
                            key={inv.id}
                            className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-3 py-2.5"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold font-mono truncate">#{inv.id}</p>
                              <p
                                className={`text-[11px] ${
                                  overdue || isToday
                                    ? "text-danger font-semibold"
                                    : isIncoming
                                      ? "text-amber-600 font-semibold"
                                      : "text-muted-foreground"
                                }`}
                              >
                                Due {inv.due_date || "—"}
                                {overdue
                                  ? " · Overdue"
                                  : isToday
                                    ? " · Due today"
                                    : isIncoming
                                      ? " · Incoming collection"
                                      : ""}
                                {inv.order_id ? ` · ${inv.order_id}` : ""}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-sm font-bold">
                                {money(Number(inv.remaining_amount) || 0)}
                              </span>
                              <Button
                                size="sm"
                                className="h-8 px-2.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                                onClick={() => onCollect(inv)}
                              >
                                Collect
                              </Button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                ) : null}
              </div>
            );
          })
        )}
      </section>
    </div>
  );
}
