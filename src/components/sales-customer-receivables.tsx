import { useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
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

const isOpenInvoice = (inv: DBInvoice) =>
  inv.status !== "Paid" && (Number(inv.remaining_amount) || 0) > 0;

const invoicesForCustomer = (customer: DBCustomer, invoices: DBInvoice[]) =>
  invoices
    .filter((inv) =>
      inv.customer_id ? inv.customer_id === customer.id : inv.customer_name === customer.name,
    )
    .filter(isOpenInvoice)
    .sort((a, b) => (a.due_date || "").localeCompare(b.due_date || ""));

type CollectionFilter = "today" | "due" | "all";

export function SalesCustomerReceivables({
  customers,
  invoices,
  money,
  onCollect,
  onAddCustomer,
  onOpenProfile,
}: Props) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<CollectionFilter>("today");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const today = new Date().toISOString().split("T")[0] || "";

  const rows = useMemo(
    () =>
      customers.map((customer) => {
        const open = invoicesForCustomer(customer, invoices);
        const due = open.reduce((sum, inv) => sum + (Number(inv.remaining_amount) || 0), 0);
        const dueTodayList = open.filter((inv) => Boolean(inv.due_date && inv.due_date <= today));
        const dueToday = dueTodayList.reduce(
          (sum, inv) => sum + (Number(inv.remaining_amount) || 0),
          0,
        );
        const overdueCount = open.filter((inv) => Boolean(inv.due_date && inv.due_date < today)).length;
        const earliestDue = open[0]?.due_date || "";
        return {
          key: customer.id || customer.name,
          customer,
          open,
          due,
          dueTodayList,
          dueToday,
          overdueCount,
          earliestDue,
        };
      }),
    [customers, invoices, today],
  );

  const dueTodayRows = useMemo(
    () =>
      rows
        .filter((r) => r.dueToday > 0)
        .sort((a, b) => a.earliestDue.localeCompare(b.earliestDue) || b.dueToday - a.dueToday),
    [rows],
  );
  const allDueRows = useMemo(
    () =>
      rows
        .filter((r) => r.due > 0)
        .sort((a, b) => (a.earliestDue || "9999").localeCompare(b.earliestDue || "9999") || b.due - a.due),
    [rows],
  );

  const baseRows =
    filter === "today"
      ? dueTodayRows
      : filter === "due"
        ? allDueRows
        : [...rows].sort((a, b) => b.dueToday - a.dueToday || b.due - a.due);

  const term = query.trim().toLowerCase();
  const filtered = baseRows.filter(
    (r) =>
      !term ||
      `${r.customer.name} ${r.customer.city || ""} ${r.customer.contact_person || ""}`
        .toLowerCase()
        .includes(term),
  );
  const selected = filtered.find((r) => r.key === selectedKey) ?? filtered[0] ?? null;
  const totalDue = rows.reduce((sum, r) => sum + r.due, 0);
  const totalDueToday = dueTodayRows.reduce((sum, r) => sum + r.dueToday, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          <span>
            Collect today{" "}
            <b className="font-semibold text-foreground">{money(totalDueToday)}</b>
            {" "}({dueTodayRows.length})
          </span>
          <span aria-hidden>·</span>
          <span>
            Total receivables <b className="font-semibold text-foreground">{money(totalDue)}</b>
          </span>
        </div>
        {onAddCustomer && (
          <Button size="sm" className="h-9 gap-1.5 px-4 text-xs font-bold" onClick={onAddCustomer}>
            <Plus className="size-3.5" />
            Add customer
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Collection filter">
        {(
          [
            { id: "today" as const, label: `Collect today (${dueTodayRows.length})` },
            { id: "due" as const, label: `All due (${allDueRows.length})` },
            { id: "all" as const, label: `All customers (${customers.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={filter === t.id}
            onClick={() => setFilter(t.id)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
              filter === t.id
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card text-muted-foreground border-border hover:text-foreground"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <section className="panel">
          <div className="p-3 border-b border-border">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground pointer-events-none" />
              <input
                type="text"
                placeholder="Search customers…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full text-xs font-medium pl-9 pr-3 h-9 rounded-lg border border-border bg-background focus:border-primary focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>
          <div className="max-h-[60vh] overflow-y-auto divide-y divide-border">
            {filtered.length === 0 ? (
              <div className="p-6 text-center space-y-2">
                <p className="text-xs text-muted-foreground">
                  {filter === "today" && !term
                    ? "No payments due for collection today."
                    : "No customers found"}
                </p>
                {filter === "today" && !term && allDueRows.length > 0 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs"
                    onClick={() => setFilter("due")}
                  >
                    View {allDueRows.length} upcoming due
                  </Button>
                )}
              </div>
            ) : (
              filtered.map((r) => (
                <button
                  type="button"
                  key={r.key}
                  onClick={() => setSelectedKey(r.key)}
                  className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 transition-colors hover:bg-muted/40 ${
                    selected?.key === r.key ? "bg-primary/5" : ""
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">{r.customer.name}</p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {r.customer.contact_person || r.customer.city || "—"}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`text-xs font-bold ${
                        r.dueToday > 0
                          ? "text-danger"
                          : r.due > 0
                            ? "text-foreground"
                            : "text-emerald-600"
                      }`}
                    >
                      {r.dueToday > 0
                        ? money(r.dueToday)
                        : r.due > 0
                          ? money(r.due)
                          : "Settled"}
                    </p>
                    {r.dueToday > 0 ? (
                      <p className="text-[10px] font-semibold text-danger">
                        {r.overdueCount > 0 ? `${r.overdueCount} overdue` : "Due today"}
                      </p>
                    ) : r.open.length > 0 ? (
                      <p className="text-[10px] text-muted-foreground">
                        Due {r.earliestDue || `${r.open.length} open`}
                      </p>
                    ) : null}
                  </div>
                </button>
              ))
            )}
          </div>
        </section>

        <section className="panel">
          {!selected ? (
            <p className="p-8 text-center text-xs text-muted-foreground">Select a customer</p>
          ) : (
            <>
              <div className="p-4 border-b border-border flex items-center justify-between gap-2">
                <h2 className="panel-title truncate">{selected.customer.name}</h2>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 px-2.5 text-xs shrink-0"
                  onClick={() => onOpenProfile(selected.customer)}
                >
                  Open profile
                </Button>
              </div>

              <div className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    {filter === "today" ? "Due today & overdue" : "Receivables"}
                  </h3>
                  <span className="text-sm font-black text-foreground">
                    {money(filter === "today" ? selected.dueToday : selected.due)}
                  </span>
                </div>
                {(filter === "today" ? selected.dueTodayList : selected.open).length === 0 ? (
                  <p className="py-6 text-center text-xs text-muted-foreground">
                    No pending receivables
                  </p>
                ) : (
                  <div className="divide-y divide-border">
                    {(filter === "today" ? selected.dueTodayList : selected.open).map((inv) => {
                      const overdue = Boolean(inv.due_date && inv.due_date < today);
                      const isDueToday = Boolean(inv.due_date && inv.due_date === today);
                      return (
                        <div key={inv.id} className="py-3 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold font-mono text-foreground truncate">
                              #{inv.id}
                            </p>
                            <p
                              className={`text-[11px] ${
                                overdue
                                  ? "text-danger font-semibold"
                                  : isDueToday
                                    ? "text-amber-600 font-semibold"
                                    : "text-muted-foreground"
                              }`}
                            >
                              Due {inv.due_date || "—"}
                              {overdue ? " · Overdue" : isDueToday ? " · Due today" : ""}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-sm font-bold text-foreground">
                              {money(Number(inv.remaining_amount) || 0)}
                            </span>
                            <Button
                              size="sm"
                              className="h-7 px-2.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                              onClick={() => onCollect(inv)}
                            >
                              Collect
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
