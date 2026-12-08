import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronRight,
  FileCheck2,
  Lock,
  Package,
  Plus,
  Pencil,
  Truck,
  Upload,
  Loader2,
  XCircle,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { missingRequired } from "@/lib/form-required";
import { Button } from "@/components/ui/button";
import { SearchableSelect } from "@/components/ui/searchable-select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { companies, money as moneyFormat, type Order } from "@/lib/workspace-data";
import { ROLE_NAMES, SYSTEM_USERS, type UserProfile } from "@/lib/auth-service";
import { useWorkspace } from "./workspace-provider";
import { PRESET_UNITS } from "./module-workspace";
import {
  readCustomerPoFromFile,
  type CustomerPoReadResult,
} from "./customer-po-extract-review";
import {
  createOrder,
  approveOrder,
  rejectOrder,
  generateInvoice,
  fetchProducts,
  fetchCustomers,
  fetchPurchaseOrders,
  updateCustomer,
  deleteOrder,
  parsePurchaseReference,
  parseOrderItemsSummary,
  updateCustomerOrder,
  type DBOrder,
  type DBProduct,
  type DBCustomer,
  type DBPurchaseOrder,
} from "@/lib/erp-service";

/** Resolve who owns/created an order from notes, owner, or assigned_to. */
export function getOrderManager(order: Order | DBOrder | null | undefined): string {
  if (!order) return "—";
  if ("owner" in order && typeof order.owner === "string" && order.owner.trim()) {
    return order.owner.trim();
  }
  const notes = "notes" in order && typeof order.notes === "string" ? order.notes : "";
  const tagged = notes.match(/\[Managed by:\s*([^\]]+)\]/i);
  if (tagged?.[1]?.trim()) return tagged[1].trim();
  const assigned =
    "assigned_to" in order && typeof order.assigned_to === "string" ? order.assigned_to.trim() : "";
  // Ignore UUID-looking assigned_to values — UI expects a display name.
  if (assigned && !/^[0-9a-f-]{36}$/i.test(assigned)) return assigned;
  return "Ravi Kumar";
}

function findStaffProfile(name: string): UserProfile | null {
  const needle = name.trim().toLowerCase();
  if (!needle) return null;
  return (
    SYSTEM_USERS.find(
      (u) =>
        u.name.toLowerCase() === needle ||
        u.name.toLowerCase().includes(needle) ||
        needle.includes(u.name.toLowerCase().split(" (")[0] || ""),
    ) || null
  );
}

export function OrderDetail({
  order,
  onClose,
  onUpdate,
  allOrders = [],
  onOpenOrder,
}: {
  order: Order | DBOrder | null;
  onClose: () => void;
  onUpdate?: () => void;
  allOrders?: (Order | DBOrder)[];
  onOpenOrder?: (next: Order | DBOrder) => void;
}) {
  const { hasPermission, currentUser } = useWorkspace();
  const canViewAmounts = hasPermission("finance.view_amounts");
  const money = (value: number) => (canViewAmounts ? moneyFormat(value) : "—");
  const [rejectMode, setRejectMode] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [managerOpen, setManagerOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editCustomerName, setEditCustomerName] = useState("");
  const [editQuantity, setEditQuantity] = useState("");
  const [editUnit, setEditUnit] = useState("");
  const [editUnitPrice, setEditUnitPrice] = useState("");
  const [editDeliveryAddress, setEditDeliveryAddress] = useState("");
  const [editExpectedDelivery, setEditExpectedDelivery] = useState("");
  const [editSaving, setEditSaving] = useState(false);

  useEffect(() => {
    if (order) {
      setManagerOpen(false);
      setEditOpen(false);
    }
  }, [order?.id]);

  const isSuperAdmin = currentUser?.role === "super_admin" || hasPermission("*");
  const orderNotes =
    order && "notes" in order && typeof order.notes === "string" ? order.notes : "";
  const isPriceOverride = Boolean(
    orderNotes.includes("PRICE OVERRIDE") || orderNotes.includes("Super Admin Approval Required"),
  );
  const canApprove = isPriceOverride ? isSuperAdmin : hasPermission("orders.approve");
  const canInvoice = hasPermission("invoices.generate");

  if (!order) return null;

  const orderCompany = "company" in order ? order.company : order.company_id;
  const orderAmount = "amount" in order ? order.amount : order.total_amount;
  const orderCustomer = "customer" in order ? order.customer : order.customer_name;
  const orderItems = "items" in order ? order.items : order.items_summary;
  const parsedOrderLine = parseOrderItemsSummary(typeof orderItems === "string" ? orderItems : undefined);
  const orderLine = "line_items" in order ? order.line_items?.[0] : undefined;
  const orderQuantity = Number(orderLine?.quantity ?? parsedOrderLine?.quantity) || 0;
  const orderUnit = orderLine?.unit || (typeof orderItems === "string" ? orderItems.match(/·\s*[\d.]+\s+([^·]+)/)?.[1]?.trim() : "") || "—";
  const orderRemaining = Math.max(0, Number(orderLine?.remaining_quantity ?? ("items_remaining_quantity" in order ? order.items_remaining_quantity : undefined) ?? orderQuantity) || 0);
  const orderSubtotal = Number("subtotal" in order ? order.subtotal : orderAmount) || 0;
  const orderDiscount = Number("discount" in order ? order.discount : 0) || 0;
  const orderTax = Number("tax" in order ? order.tax : 0) || 0;
  const orderRate = Number(orderLine?.unit_price) || (orderQuantity > 0 ? orderSubtotal / orderQuantity : 0);
  const storedOrderLines = "line_items" in order ? order.line_items || [] : [];
  const displayOrderLines = storedOrderLines.length
    ? storedOrderLines
    : parsedOrderLine
      ? [{
          product_name: parsedOrderLine.productName,
          quantity: parsedOrderLine.quantity,
          unit: orderUnit,
          unit_price: orderRate,
          remaining_quantity: orderRemaining,
        }]
      : [];
  const purchaseReference = parsePurchaseReference(
    typeof orderItems === "string" ? orderItems : undefined,
  );
  const orderOwner = getOrderManager(order);
  const managerProfile = findStaffProfile(orderOwner);
  const managerOrders = allOrders.filter(
    (o) => getOrderManager(o).toLowerCase() === orderOwner.toLowerCase(),
  );
  const orderInitials =
    "initials" in order
      ? order.initials
      : orderCustomer
          .split(" ")
          .map((w) => w[0])
          .slice(0, 2)
          .join("")
          .toUpperCase();

  const handleApprove = async () => {
    setActionLoading(true);
    try {
      const approverName = isSuperAdmin
        ? `${currentUser?.name || "Harshith"} (Super Admin / Owner)`
        : `${currentUser?.name || "Arun Nair"} (Sales Supervisor)`;
      await approveOrder(order.id, approverName, orderCompany, isSuperAdmin);
      if (onUpdate) onUpdate();
      onClose();
    } catch (err) {
      console.warn("Could not persist approval, updating session state:", err);
      if (canApprove) {
        order.status = "Approved";
      }
      if (onUpdate) onUpdate();
      onClose();
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    if (!rejectReason) return;
    setActionLoading(true);
    try {
      await rejectOrder(order.id, "Ravi Kumar", orderCompany, rejectReason);
      if (onUpdate) onUpdate();
      onClose();
    } catch (err) {
      console.warn("Could not persist rejection, updating session state:", err);
      order.status = "Rejected";
      if (onUpdate) onUpdate();
      onClose();
    } finally {
      setActionLoading(false);
    }
  };

  const handleGenerateInvoice = async () => {
    setActionLoading(true);
    try {
      await generateInvoice(
        {
          id: order.id,
          company_id: orderCompany,
          customer_name: orderCustomer,
          customer_id: "customer_id" in order ? order.customer_id : undefined,
          total_amount: orderAmount,
          status: order.status,
          subtotal: orderAmount,
          discount: 0,
          tax: 0,
          shortage_approved: true,
          created_at: new Date().toISOString(),
        },
        "Suresh Rao (Accounts)",
      );
      order.status = "Ready to dispatch";
      if (onUpdate) onUpdate();
      onClose();
    } catch (err) {
      console.warn("Could not persist invoice:", err);
      order.status = "Ready to dispatch";
      if (onUpdate) onUpdate();
      onClose();
    } finally {
      setActionLoading(false);
    }
  };

  const openEditOrder = () => {
    const summary = parseOrderItemsSummary(typeof orderItems === "string" ? orderItems : undefined);
    const summaryUnit = typeof orderItems === "string" ? orderItems.match(/·\s*[\d.]+\s+([^·]+)/)?.[1]?.trim() : "";
    const quantity = summary?.quantity || 0;
    const subtotal = "subtotal" in order ? Number(order.subtotal) : Number(orderAmount);
    setEditCustomerName(orderCustomer);
    setEditQuantity(quantity ? String(quantity) : "");
    setEditUnit(summaryUnit || "kg");
    setEditUnitPrice(quantity && subtotal ? (subtotal / quantity).toFixed(2).replace(/\.00$/, "") : "");
    setEditDeliveryAddress("delivery_address" in order ? order.delivery_address || "" : "");
    setEditExpectedDelivery("expected_delivery" in order ? order.expected_delivery?.slice(0, 10) || "" : "");
    setEditOpen(true);
  };

  const saveOrderEdits = async () => {
    setEditSaving(true);
    try {
      await updateCustomerOrder({
        orderId: order.id,
        customerName: editCustomerName,
        quantity: Number(editQuantity),
        unit: editUnit,
        unitPrice: Number(editUnitPrice),
        deliveryAddress: editDeliveryAddress,
        expectedDelivery: editExpectedDelivery,
        updatedByName: currentUser?.name || "Supervisor",
      });
      toast.success("Order updated");
      setEditOpen(false);
      onUpdate?.();
      onClose();
    } catch (error) {
      toast.error("Could not update order", {
        description: error instanceof Error ? error.message : "Please check the values and try again.",
      });
    } finally {
      setEditSaving(false);
    }
  };

  return (
    <>
      <Sheet
        open={!!order}
        onOpenChange={(v) => {
          if (!v) {
            setRejectMode(false);
            setRejectReason("");
            onClose();
          }
        }}
      >
        <SheetContent className="app-sheet fixed inset-0 h-[100dvh] w-screen max-w-none sm:max-w-none md:max-w-none items-center overflow-y-auto">
          <SheetHeader className="mx-auto w-full max-w-5xl text-left pr-12">
            <SheetTitle className="text-base sm:text-lg break-all">{order.id}</SheetTitle>
            <SheetDescription>Order & approval</SheetDescription>
          </SheetHeader>
          <div className="mx-auto mt-5 w-full max-w-5xl space-y-5">
            <div className="flex items-center gap-3">
              <span className="avatar size-12 text-sm">{orderInitials}</span>
              <div>
                <h2 className="font-bold">{orderCustomer}</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {companies.find((c) => c.id === orderCompany)?.name}
                </p>
              </div>
            </div>

            <div className="flex justify-between border-y border-border py-5">
              <div>
                <p className="text-xs text-muted-foreground">Order value</p>
                <p className="mt-2 text-2xl font-bold">{money(orderAmount)}</p>
              </div>
              <span
                className={`status self-center ${
                  order.status === "Delivered"
                    ? "success"
                    : order.status === "Pending approval"
                      ? "warning"
                      : order.status === "Approved"
                        ? "brand"
                        : order.status === "Rejected"
                          ? "danger"
                          : "brand"
                }`}
              >
                {order.status}
              </span>
            </div>

            <section className="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold">Order summary</h3>
                  <p className="mt-1 text-xs text-muted-foreground">Products, quantities, pricing, and delivery information.</p>
                </div>
                {"customer_po_number" in order && order.customer_po_number && (
                  <span className="rounded-md bg-muted px-2.5 py-1 text-xs font-semibold">PO {order.customer_po_number}</span>
                )}
              </div>

              <div className="space-y-3">
                {displayOrderLines.length ? displayOrderLines.map((line, index) => {
                  const quantity = Number(line.quantity) || 0;
                  const remaining = Math.max(0, Number(line.remaining_quantity ?? (displayOrderLines.length === 1 ? orderRemaining : quantity)) || 0);
                  const delivered = Math.max(0, quantity - remaining);
                  const unit = line.unit || "—";
                  const rate = Number(line.unit_price) || (quantity > 0 ? orderSubtotal / quantity : 0);
                  return (
                    <div key={`${index}-${line.product_name}`} className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-muted/10 p-3 sm:grid-cols-2 xl:grid-cols-5">
                      <div className="min-w-0 sm:col-span-2 xl:col-span-1">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Product</p>
                        <p className="mt-1 break-words text-sm font-semibold">{line.product_name || "—"}</p>
                        {index === 0 && purchaseReference && <p className="mt-1 text-[11px] text-muted-foreground">Reference: {purchaseReference}</p>}
                      </div>
                      <div><p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Ordered quantity</p><p className="mt-1 text-sm font-semibold">{quantity ? `${quantity.toLocaleString("en-IN")} ${unit}` : "—"}</p></div>
                      <div><p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Rate per unit</p><p className="mt-1 text-sm font-semibold">{rate ? money(rate) : "—"}</p></div>
                      <div><p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Delivered</p><p className="mt-1 text-sm font-semibold">{delivered.toLocaleString("en-IN")} {unit}</p></div>
                      <div><p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Remaining</p><p className="mt-1 text-sm font-semibold">{remaining.toLocaleString("en-IN")} {unit}</p></div>
                    </div>
                  );
                }) : (
                  <div className="rounded-lg border border-dashed border-border p-3 text-sm text-muted-foreground">No product line details are attached to this order.</div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                <div className="rounded-lg border border-border p-3">
                  <p className="text-xs font-semibold">Amount breakdown</p>
                  <dl className="mt-2 space-y-2 text-xs">
                    <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Taxable value</dt><dd className="font-medium">{money(Math.max(0, orderSubtotal - orderDiscount))}</dd></div>
                    {orderDiscount > 0 && <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Discount</dt><dd className="font-medium">−{money(orderDiscount)}</dd></div>}
                    <div className="flex justify-between gap-4"><dt className="text-muted-foreground">GST / tax</dt><dd className="font-medium">{money(orderTax)}</dd></div>
                    <div className="flex justify-between gap-4 border-t border-border pt-2"><dt className="font-semibold">Order total</dt><dd className="font-bold">{money(Number(orderAmount) || 0)}</dd></div>
                  </dl>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <p className="text-xs font-semibold">Delivery &amp; PO details</p>
                  <dl className="mt-2 space-y-2 text-xs">
                    <div className="flex justify-between gap-4"><dt className="shrink-0 text-muted-foreground">Expected delivery</dt><dd className="text-right">{"expected_delivery" in order && order.expected_delivery ? order.expected_delivery.slice(0, 10) : "Not specified"}</dd></div>
                    {"customer_po_date" in order && order.customer_po_date && <div className="flex justify-between gap-4"><dt className="shrink-0 text-muted-foreground">PO date</dt><dd className="text-right">{order.customer_po_date}</dd></div>}
                    <div className="border-t border-border pt-2">
                      <dt className="text-muted-foreground">Delivery address</dt>
                      <dd className="mt-1 break-words text-foreground">{"delivery_address" in order && order.delivery_address ? order.delivery_address : "Not specified"}</dd>
                    </div>
                  </dl>
                </div>
              </div>
            </section>

            {hasPermission("orders.edit") && order.status !== "Delivered" && (
              <div className="rounded-lg border border-border bg-card p-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold">Order details</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">Edit customer, quantity, rate, and delivery details.</p>
                  </div>
                  {!editOpen && (
                    <Button size="sm" variant="outline" onClick={openEditOrder}>
                      <Pencil className="mr-1.5 size-3.5" /> Edit order
                    </Button>
                  )}
                </div>
                {editOpen && (
                  <div className="space-y-3">
                    <label className="block text-xs font-medium">Customer
                      <input className="mt-1 w-full text-sm" value={editCustomerName} onChange={(event) => setEditCustomerName(event.target.value)} />
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="block text-xs font-medium">Quantity
                        <input className="mt-1 w-full text-sm" type="number" min="0.001" step="any" value={editQuantity} onChange={(event) => setEditQuantity(event.target.value)} />
                      </label>
                      <label className="block text-xs font-medium">Unit
                        <input className="mt-1 w-full text-sm" value={editUnit} onChange={(event) => setEditUnit(event.target.value)} />
                      </label>
                    </div>
                    <label className="block text-xs font-medium">Rate per unit (₹)
                      <input className="mt-1 w-full text-sm" type="number" min="0" step="any" value={editUnitPrice} onChange={(event) => setEditUnitPrice(event.target.value)} />
                    </label>
                    <label className="block text-xs font-medium">Delivery address
                      <textarea className="mt-1 w-full text-sm" rows={2} value={editDeliveryAddress} onChange={(event) => setEditDeliveryAddress(event.target.value)} />
                    </label>
                    <label className="block text-xs font-medium">Expected delivery
                      <input className="mt-1 w-full text-sm" type="date" value={editExpectedDelivery} onChange={(event) => setEditExpectedDelivery(event.target.value)} />
                    </label>
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="outline" disabled={editSaving} onClick={() => setEditOpen(false)}>Cancel</Button>
                      <Button size="sm" disabled={editSaving} onClick={saveOrderEdits}>{editSaving ? "Saving…" : "Save changes"}</Button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* APPROVAL & INVOICE ACTION CONTROLS */}
            {(order.status === "Pending approval" || order.status === "Procuring") && (
              <div className="rounded-lg border border-border bg-card p-4 space-y-3">
                <p className="text-xs font-semibold">Workflow Action</p>
                {isPriceOverride && (
                  <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs">
                    <div className="flex items-center gap-1.5 font-bold text-amber-700 dark:text-amber-400">
                      <AlertTriangle className="size-4" />
                      <span>Super Admin Price Authorization Required</span>
                    </div>
                    <p className="mt-1 text-[11px] text-amber-800 dark:text-amber-300">
                      This order includes a discounted unit price below the product catalog Selling
                      Price.
                      {isSuperAdmin
                        ? " As Super Admin / Owner, you have exclusive authorization to approve this price discount."
                        : " Locked: Only Super Admin (Harshith) can approve orders with discounted prices."}
                    </p>
                  </div>
                )}
                {canApprove ? (
                  !rejectMode ? (
                    <div className="flex gap-3">
                      <Button
                        size="sm"
                        className="flex-1 bg-primary text-primary-foreground font-semibold"
                        disabled={actionLoading}
                        onClick={handleApprove}
                      >
                        <Check className="mr-1 size-3.5" />
                        {isPriceOverride ? "Approve Price Override & Order" : "Approve Order"}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-danger"
                        disabled={actionLoading}
                        onClick={() => setRejectMode(true)}
                      >
                        <XCircle className="mr-1 size-3.5" />
                        Reject
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <input
                        className="w-full text-xs"
                        placeholder="Enter reason for rejection..."
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                      />
                      <div className="flex gap-3">
                        <Button
                          size="sm"
                          variant="destructive"
                          className="flex-1"
                          disabled={actionLoading || !rejectReason}
                          onClick={handleReject}
                        >
                          Confirm Rejection
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setRejectMode(false)}>
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )
                ) : (
                  <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
                    <div className="flex items-center gap-1.5 font-semibold text-foreground">
                      <Lock className="size-3.5 text-warning" />
                      <span>
                        {isPriceOverride
                          ? "Super Admin Authorization Required"
                          : "Supervisor Approval Required"}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px]">
                      {isPriceOverride
                        ? "This order was placed with a price below catalog Selling Price. Only Super Admin (Harshith) can approve it before it moves to Accounts."
                        : "This order requires approval from Arun Nair (Supervisor) or Harshith (Owner) before progressing."}
                    </p>
                  </div>
                )}
              </div>
            )}

            {order.status === "Approved" && (
              <div className="rounded-lg border border-border bg-card p-4 space-y-2">
                <p className="text-xs font-semibold">Finance & Invoicing</p>
                <p className="text-[11px] text-muted-foreground">
                  Order is approved. Generate the commercial invoice to release this order to the
                  logistics dispatch queue.
                </p>
                {canInvoice ? (
                  <Button
                    size="sm"
                    className="w-full mt-2"
                    disabled={actionLoading}
                    onClick={handleGenerateInvoice}
                  >
                    <FileCheck2 className="mr-1.5 size-3.5" />
                    Generate Invoice & Release to Logistics
                  </Button>
                ) : (
                  <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground mt-2">
                    <div className="flex items-center gap-1.5 font-semibold text-foreground">
                      <Lock className="size-3.5 text-warning" />
                      <span>Accounts Invoicing Required</span>
                    </div>
                    <p className="mt-1 text-[11px]">
                      Commercial invoices must be generated by Suresh Rao (Accounts) or Harshith
                      (Owner).
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* TRANSPORT & VEHICLE ASSIGNMENT STATUS CARD */}
            <div className="rounded-lg border border-border bg-card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Truck className="size-4 text-primary" />
                  <span className="text-xs font-bold text-foreground">
                    Transport & Vehicle Details
                  </span>
                </div>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-muted text-foreground">
                  {"transport_mode" in order && order.transport_mode
                    ? order.transport_mode
                    : "Logistics / Assigned Vehicle"}
                </span>
              </div>

              {"transport_mode" in order && order.transport_mode === "Manufacturer Vehicle" ? (
                <div className="rounded-md border border-blue-500/20 bg-blue-500/5 p-3 text-xs space-y-1">
                  <p className="font-semibold text-foreground flex items-center gap-1.5">
                    <Check className="size-3.5 text-blue-600" />
                    Manufacturer-Arranged Transport
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    The manufacturer has their own vehicle and will directly collect this order. No
                    company logistics vehicle is required.
                  </p>
                  {"assigned_driver" in order && order.assigned_driver && (
                    <p className="text-[11px] text-foreground pt-1">
                      <strong>Driver / Representative:</strong> {order.assigned_driver}{" "}
                      {"assigned_driver_phone" in order && order.assigned_driver_phone
                        ? `(${order.assigned_driver_phone})`
                        : ""}
                    </p>
                  )}
                </div>
              ) : (
                <div className="rounded-md border border-border bg-muted/20 p-3 text-xs space-y-2">
                  {"assigned_vehicle" in order &&
                  order.assigned_vehicle &&
                  order.assigned_vehicle !== "Manufacturer Arranged" ? (
                    <div className="flex justify-between items-center">
                      <div>
                        <p className="font-semibold text-foreground">
                          Assigned Vehicle: {order.assigned_vehicle}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          Driver:{" "}
                          {("assigned_driver" in order && order.assigned_driver) || "Unassigned"}
                          {"assigned_driver_phone" in order && order.assigned_driver_phone
                            ? ` · ${order.assigned_driver_phone}`
                            : ""}
                        </p>
                      </div>
                      <span className="status success">Vehicle Assigned</span>
                    </div>
                  ) : (
                    <div className="flex justify-between items-center gap-2">
                      <div>
                        <p className="font-semibold text-amber-600 dark:text-amber-400">
                          Awaiting warehouse release
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          Warehouse Manager will release this order with a photo (Going for
                          delivery).
                        </p>
                      </div>
                      <span className="status warning shrink-0">Pending warehouse</span>
                    </div>
                  )}
                </div>
              )}

              {(order.status === "Ready to dispatch" || order.status === "Approved") && (
                <p className="text-[11px] text-muted-foreground rounded-lg border border-border bg-muted/20 px-3 py-2">
                  Warehouse Manager releases this order with a photo → Going for delivery. Supervisor
                  can then mark Delivered, Partial, Incomplete, or Failed.
                </p>
              )}
            </div>

            <p className="eyebrow mb-2">Order lifecycle</p>
            {[
              "Order created",
              "Approval",
              "Invoice generated",
              "Warehouse release",
              "Delivery completed",
            ].map((step, i) => {
              const isDone =
                (i === 0 && order.status !== "Draft") ||
                (i === 1 &&
                  ["Approved", "Ready to dispatch", "Out for delivery", "Delivered"].includes(
                    order.status,
                  )) ||
                (i === 2 &&
                  ["Ready to dispatch", "Out for delivery", "Delivered"].includes(order.status)) ||
                (i === 3 && ["Out for delivery", "Delivered"].includes(order.status)) ||
                (i === 4 && order.status === "Delivered");

              return (
                <div key={step} className="flex gap-4">
                  <div className="flex flex-col items-center">
                    <span
                      className={`flex size-7 items-center justify-center rounded-full ${
                        isDone ? "bg-accent text-primary" : "bg-secondary text-muted-foreground"
                      }`}
                    >
                      {isDone ? <Check size={12} /> : <span className="text-xs">{i + 1}</span>}
                    </span>
                    {i < 4 && <span className="h-7 border-l border-border" />}
                  </div>
                  <div className="pt-1 text-xs">
                    <span className="font-semibold">{step}</span>
                  </div>
                </div>
              );
            })}

            <div className="border-t border-border pt-5">
              <p className="eyebrow">Line items</p>
              <div className="mt-4 flex items-center gap-3">
                <Package size={20} className="text-primary" />
                <div className="min-w-0">
                  <span className="text-sm">{orderItems}</span>
                  {purchaseReference ? (
                    <p className="mt-1 text-xs font-semibold text-foreground">
                      Purchase Ref:{" "}
                      <span className="font-mono text-primary">{purchaseReference}</span>
                    </p>
                  ) : (
                    <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">
                      No purchase reference on this product line
                    </p>
                  )}
                </div>
              </div>
              <p className="mt-6 text-xs text-muted-foreground">
                Managed by{" "}
                <button
                  type="button"
                  onClick={() => setManagerOpen(true)}
                  className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-1.5 py-0.5 font-semibold text-primary underline-offset-2 hover:bg-primary/15 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer"
                  title={`View ${orderOwner}'s orders and details`}
                >
                  {orderOwner}
                </button>
              </p>
              {hasPermission("orders.edit") && (
                <div className="border-t border-border pt-4 mt-6">
                  <Button
                    variant="destructive"
                    size="sm"
                    className="w-full text-xs font-bold gap-1.5 cursor-pointer"
                    onClick={async () => {
                      if (!confirm(`Permanently delete Order #${order.id}, including its linked invoices, payments, and delivery records? This cannot be undone.`)) return;
                      setActionLoading(true);
                      try {
                        await deleteOrder(order.id, currentUser?.name);
                        toast.success(`Order #${order.id} deleted`);
                        onUpdate?.();
                        onClose();
                      } catch (error) {
                        toast.error("Could not delete order", {
                          description: error instanceof Error ? error.message : "Please try again.",
                        });
                      } finally {
                        setActionLoading(false);
                      }
                    }}
                    disabled={actionLoading}
                  >
                    <Trash2 className="size-3.5" />
                    {actionLoading ? "Deleting…" : "Delete order"}
                  </Button>
                </div>
              )}
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* MANAGER / CREATOR PROFILE + ORDERS */}
      <Sheet open={managerOpen} onOpenChange={setManagerOpen}>
        <SheetContent className="w-full sm:max-w-md overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                {(managerProfile?.initials ||
                  orderOwner
                    .split(" ")
                    .map((w) => w[0])
                    .slice(0, 2)
                    .join("")
                    .toUpperCase())}
              </span>
              {orderOwner}
            </SheetTitle>
            <SheetDescription>
              Orders and profile for this sales owner.
            </SheetDescription>
          </SheetHeader>

          <div className="mt-6 space-y-5">
            <div className="rounded-xl border border-border bg-card p-4 space-y-2">
              <p className="eyebrow !text-[9px]">Profile</p>
              <p className="text-sm font-semibold text-foreground">{orderOwner}</p>
              <p className="text-xs text-muted-foreground">
                {managerProfile?.roleName ||
                  ROLE_NAMES[managerProfile?.role || "sales"] ||
                  "Sales"}
              </p>
              {managerProfile?.email && (
                <p className="text-xs text-muted-foreground">{managerProfile.email}</p>
              )}
              {managerProfile?.phone && (
                <p className="text-xs text-muted-foreground">{managerProfile.phone}</p>
              )}
              {managerProfile?.company && (
                <p className="text-xs text-muted-foreground">
                  Company scope:{" "}
                  {managerProfile.company === "all"
                    ? "All companies"
                    : companies.find((c) => c.id === managerProfile.company)?.short ||
                      managerProfile.company}
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <p className="eyebrow !text-[9px]">Orders created / managed</p>
                <span className="text-[11px] font-semibold text-muted-foreground">
                  {managerOrders.length} order{managerOrders.length === 1 ? "" : "s"}
                </span>
              </div>
              <div className="space-y-2">
                {managerOrders.length === 0 && (
                  <p className="text-xs text-muted-foreground rounded-lg border border-dashed border-border px-3 py-4 text-center">
                    No other orders found for {orderOwner} in this view.
                  </p>
                )}
                {managerOrders.map((o) => {
                  const cust = "customer" in o ? o.customer : o.customer_name;
                  const amt = "amount" in o ? o.amount : o.total_amount;
                  const comp = "company" in o ? o.company : o.company_id;
                  const dateStr = "date" in o ? o.date : o.created_at?.split("T")[0];
                  const isCurrent = o.id === order.id;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      disabled={isCurrent || !onOpenOrder}
                      onClick={() => {
                        if (!onOpenOrder || isCurrent) return;
                        setManagerOpen(false);
                        onOpenOrder(o);
                      }}
                      className={`w-full text-left rounded-xl border px-3 py-2.5 transition-colors ${
                        isCurrent
                          ? "border-primary/40 bg-primary/5"
                          : "border-border bg-card hover:border-primary/30 hover:bg-muted/40 cursor-pointer"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-foreground">{cust}</p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            #{o.id} · {dateStr || "—"} ·{" "}
                            {companies.find((c) => c.id === comp)?.short || comp}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-xs font-bold">{money(Number(amt) || 0)}</p>
                          <p className="mt-0.5 text-[10px] text-muted-foreground">{o.status}</p>
                        </div>
                      </div>
                      {isCurrent && (
                        <p className="mt-1.5 text-[10px] font-semibold text-primary">
                          Currently open
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </SheetContent>
      </Sheet>

    </>
  );
}

function normalizeMeasureUnit(raw: string): "kg" | "g" | "l" | "ml" | null {
  const u = raw.trim().toLowerCase();
  if (u === "kg" || u === "kgs" || u === "kilogram" || u === "kilograms") return "kg";
  if (u === "g" || u === "gm" || u === "gms" || u === "gram" || u === "grams") return "g";
  if (u === "l" || u === "ltr" || u === "ltrs" || u === "liter" || u === "liters" || u === "litre" || u === "litres") return "l";
  if (u === "ml" || u === "milliliter" || u === "milliliters" || u === "millilitre" || u === "millilitres") return "ml";
  return null;
}

/** Multiplier to convert a quantity in `orderUnit` into `productBaseUnit` (e.g. g -> kg = 0.001). */
export function unitConversionFactor(orderUnit: string, productBaseUnit: string): number {
  const from = normalizeMeasureUnit(orderUnit);
  const to = normalizeMeasureUnit(productBaseUnit);
  if (!from || !to || from === to) return 1;
  if (from === "g" && to === "kg") return 0.001;
  if (from === "kg" && to === "g") return 1000;
  if (from === "ml" && to === "l") return 0.001;
  if (from === "l" && to === "ml") return 1000;
  return 1;
}

export function OrderTable({
  rows,
  compact = false,
  onRefresh,
  initialCustomerName,
  initialCompanyId,
  initialNotes,
  openCreateOnMount,
  customerPoFirst = false,
}: {
  rows: (Order | DBOrder)[];
  compact?: boolean | undefined;
  onRefresh?: (() => void) | undefined;
  initialCustomerName?: string | undefined;
  initialCompanyId?: string | undefined;
  initialNotes?: string | undefined;
  openCreateOnMount?: boolean | undefined;
  customerPoFirst?: boolean | undefined;
}) {
  const { hasPermission, currentUser, company } = useWorkspace();
  const canViewAmounts = hasPermission("finance.view_amounts");
  const isSales = currentUser?.role === "sales";
  const money = (value: number) => (canViewAmounts ? moneyFormat(value) : "—");
  const [selected, setSelected] = useState<Order | DBOrder | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  // Create Order state
  const [companyId, setCompanyId] = useState("asian");
  const [customerName, setCustomerName] = useState("");
  const [productName, setProductName] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<DBProduct | null>(null);
  const [quantity, setQuantity] = useState("50");
  const [unit, setUnit] = useState("kg");
  const [isCustomUnit, setIsCustomUnit] = useState(false);
  const [customUnit, setCustomUnit] = useState("");
  const [unitPrice, setUnitPrice] = useState("300");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [gstRate, setGstRate] = useState("18");
  const [isInterstate, setIsInterstate] = useState(false);
  const [dispatchDetails, setDispatchDetails] = useState("");
  const [termsAndConditions, setTermsAndConditions] = useState("");
  const [notes, setNotes] = useState("");
  const [shortageNotice, setShortageNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [productsList, setProductsList] = useState<DBProduct[]>([]);
  const [customersList, setCustomersList] = useState<DBCustomer[]>([]);
  const [purchaseOrdersList, setPurchaseOrdersList] = useState<DBPurchaseOrder[]>([]);
  const [purchaseReference, setPurchaseReference] = useState("");
  const [purchaseRefMode, setPurchaseRefMode] = useState<"select" | "manual">("select");
  const [salesOrderMore, setSalesOrderMore] = useState(false);
  const [poOcrBusy, setPoOcrBusy] = useState(false);
  const [poOcrFileName, setPoOcrFileName] = useState("");
  const [poOcrWarning, setPoOcrWarning] = useState("");
  const [poOcrDetails, setPoOcrDetails] = useState<CustomerPoReadResult | null>(null);
  const [poOcrApplied, setPoOcrApplied] = useState(false);
  const [poProfileUpdating, setPoProfileUpdating] = useState(false);

  // Fulfillment path on create (warehouse release vs other means)
  const [createTransportMode, setCreateTransportMode] = useState<
    "Manufacturer Vehicle" | "Logistics / Assigned Vehicle"
  >("Logistics / Assigned Vehicle");
  const [createDriverName, setCreateDriverName] = useState("");
  const [createDriverPhone, setCreateDriverPhone] = useState("");

  useEffect(() => {
    // Detect customer prefill from query params, sessionStorage, or props
    if (typeof window === "undefined") return;

    let targetCustomer = initialCustomerName || "";
    let targetCompany = initialCompanyId || "";
    let targetNotes = initialNotes || "";
    let shouldOpen = Boolean(openCreateOnMount);

    try {
      const searchParams = new URLSearchParams(window.location.search);
      const qCust = searchParams.get("customer");
      const qComp = searchParams.get("company");
      const qNotes = searchParams.get("notes");
      const qOpen = searchParams.get("openCreate");

      if (qCust) {
        targetCustomer = qCust;
        shouldOpen = true;
      }
      if (qComp) targetCompany = qComp;
      if (qNotes) targetNotes = qNotes;
      if (qOpen === "true" || qOpen === "1") shouldOpen = true;

      const stored = sessionStorage.getItem("prefill_customer_order");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.customer) targetCustomer = parsed.customer;
        if (parsed.company) targetCompany = parsed.company;
        if (parsed.notes) targetNotes = parsed.notes;
        shouldOpen = true;
        sessionStorage.removeItem("prefill_customer_order");
      }
    } catch {
      // Ignore URL parsing errors
    }

    if (targetCustomer) {
      setCustomerName(targetCustomer);
    }
    if (targetCompany) {
      setCompanyId(targetCompany);
    } else if (isSales && company && company !== "all") {
      setCompanyId(company);
    }
    if (targetNotes) {
      setNotes(targetNotes);
    }
    if (shouldOpen) {
      setCreateOpen(true);
    }
  }, [initialCustomerName, initialCompanyId, initialNotes, openCreateOnMount, isSales, company]);

  useEffect(() => {
    if (!createOpen || !isSales) return;
    if (company && company !== "all") setCompanyId(company);
  }, [createOpen, isSales, company]);

  useEffect(() => {
    if (createOpen) {
      fetchProducts("all").then((prods) => {
        setProductsList(prods);
      });
      fetchCustomers(companyId as "asian" | "avighna" | "ganesh" | "atharva" | "all").then(
        (custs) => {
          setCustomersList(custs);
          if (customerName) {
            const matched = custs.find(
              (c) => c.name.trim().toLowerCase() === customerName.trim().toLowerCase(),
            );
            if (matched?.address && !deliveryAddress) {
              setDeliveryAddress(matched.address);
            }
          }
        },
      );
      fetchPurchaseOrders(companyId as "asian" | "avighna" | "ganesh" | "atharva" | "all").then(
        setPurchaseOrdersList,
      );
    }
  }, [createOpen, companyId, customerName, deliveryAddress]);

  const inventoryItems = productsList.filter(
    (product) =>
      !companyId ||
      companyId === "all" ||
      product.company_id === companyId ||
      product.company_id === "all",
  );
  const parseMoney = (value?: string) => Number((value || "").replace(/[^\d.]/g, "")) || 0;
  const poTaxableAmount = parseMoney(poOcrDetails?.lineAmount);
  const poGstAmount = parseMoney(poOcrDetails?.poGstAmount);
  const poTotalAmount =
    poOcrDetails?.poNetAmount ||
    (poTaxableAmount + poGstAmount > 0
      ? (poTaxableAmount + poGstAmount).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      : "");
  const editablePoFieldKeys: Record<string, keyof CustomerPoReadResult> = {
    Customer: "customerName",
    "PO number": "poNumber",
    "PO date": "poDate",
    "PO validity": "poValidity",
    Product: "productName",
    "Product code": "productCode",
    Quantity: "quantity",
    Unit: "unit",
    Rate: "rate",
    "Taxable value": "lineAmount",
    "Total value": "poNetAmount",
    "GST amount": "poGstAmount",
    "GST split": "poGstBreakdown",
    GSTIN: "gstin",
    Email: "email",
    Phone: "phone",
    Website: "website",
    CIN: "cin",
    Address: "address",
  };

  const handleCustomerPoUpload = async (file: File) => {
    setPoOcrBusy(true);
    setPoOcrFileName(file.name);
    setPoOcrWarning("");
    setPoOcrDetails(null);
    try {
      const [products, customers] = await Promise.all([
        fetchProducts("all"),
        fetchCustomers(companyId as "asian" | "avighna" | "ganesh" | "atharva" | "all"),
      ]);
      setProductsList(products);
      setCustomersList(customers);
      const companyProducts = products.filter(
        (product) => product.company_id === companyId || product.company_id === "all",
      );
      let extracted = await readCustomerPoFromFile({
        file,
        actorRole: currentUser?.role,
        companyId,
        products: companyProducts,
        customers,
      });
      const matchedCustomer = customers.find((customer) => customer.id === extracted.customerId);
      if (matchedCustomer) {
        const noteValue = (label: string) =>
          matchedCustomer.notes?.split("·").map((part) => part.trim())
            .find((part) => part.toLowerCase().startsWith(`${label.toLowerCase()}:`))
            ?.slice(label.length + 1).trim() || "";
        extracted = {
          ...extracted,
          customerName: matchedCustomer.name,
          phone: extracted.phone || matchedCustomer.phone || "",
          email: extracted.email || matchedCustomer.email || "",
          address: extracted.address || matchedCustomer.address || "",
          gstin: extracted.gstin || noteValue("GSTIN"),
          cin: extracted.cin || noteValue("CIN"),
          website: extracted.website || noteValue("Web"),
        };
      }
      setPoOcrDetails(extracted);

      if (extracted.customerName) setCustomerName(extracted.customerName);
      if (extracted.address) setDeliveryAddress(extracted.address);
      if (extracted.quantity) setQuantity(extracted.quantity);
      if (extracted.rate) setUnitPrice(extracted.rate);
      if (extracted.productName) setProductName(extracted.productName);

      const matchedProduct = companyProducts.find((product) =>
        extracted.productId
          ? product.id === extracted.productId
          : product.name.trim().toLowerCase() === extracted.productName.trim().toLowerCase(),
      );
      setSelectedProduct(matchedProduct || null);
      if (matchedProduct) {
        setProductName(matchedProduct.name);
        const extractedUnit = extracted.unit?.trim();
        const presetUnit = PRESET_UNITS.find(
          (candidate) => candidate.value.toLowerCase() === extractedUnit?.toLowerCase(),
        );
        if (presetUnit) {
          setIsCustomUnit(false);
          setUnit(presetUnit.value);
        } else if (extractedUnit) {
          setIsCustomUnit(true);
          setCustomUnit(extractedUnit);
          setUnit(extractedUnit);
        } else {
          setIsCustomUnit(false);
          setUnit(matchedProduct.unit);
        }
      }

      const net = Number((extracted.lineAmount || extracted.poNetAmount || "").replace(/[^\d.]/g, ""));
      const gst = Number((extracted.poGstAmount || "").replace(/[^\d.]/g, ""));
      if (net > 0 && gst > 0) setGstRate(String(Math.round((gst / net) * 10000) / 100));
      const poDetails = [
        extracted.poNumber && `Customer PO: ${extracted.poNumber}`,
        extracted.poDate && `PO date: ${extracted.poDate}`,
        extracted.poValidity && `PO validity: ${extracted.poValidity}`,
        extracted.poGstBreakdown,
      ].filter(Boolean).join(" · ");
      if (poDetails) setNotes(poDetails);
      if (extracted.warning) setPoOcrWarning(extracted.warning);
      if (!matchedProduct && extracted.productName) {
        setPoOcrWarning((current) => [current, `No matching inventory item found for “${extracted.productName}”. Select the catalog item before saving.`].filter(Boolean).join(" "));
      }
      toast.success("PO details extracted", {
        description: "Review the filled fields and correct anything the document did not contain.",
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not read this document.";
      setPoOcrWarning(message);
      toast.error("PO OCR failed", { description: message });
    } finally {
      setPoOcrBusy(false);
    }
  };

  const applyReviewedCustomerPo = async () => {
    if (!poOcrDetails) return;
    const extracted = poOcrDetails;
    const selectedCustomer = customersList.find((customer) => customer.id === extracted.customerId) ||
      customersList.find((customer) => customer.name.trim().toLowerCase() === extracted.customerName.trim().toLowerCase());
    if (selectedCustomer?.id) {
      setPoProfileUpdating(true);
      try {
        const profileNotes = (selectedCustomer.notes || "")
          .split("·")
          .map((part) => part.trim())
          .filter((part) => part && !/^(GSTIN|CIN|Web):/i.test(part));
        if (extracted.gstin) profileNotes.push(`GSTIN: ${extracted.gstin}`);
        if (extracted.cin) profileNotes.push(`CIN: ${extracted.cin}`);
        if (extracted.website) profileNotes.push(`Web: ${extracted.website}`);

        const updatedCustomer = await updateCustomer({
          id: selectedCustomer.id,
          name: extracted.customerName.trim() || selectedCustomer.name,
          phone: extracted.phone || selectedCustomer.phone,
          email: extracted.email || selectedCustomer.email,
          address: extracted.address || selectedCustomer.address,
          notes: profileNotes.join(" · "),
          companyId: selectedCustomer.company_id,
          userName: currentUser?.name || "Supervisor",
        });
        setCustomersList((current) => current.map((customer) => customer.id === updatedCustomer.id ? updatedCustomer : customer));
        setCustomerName(updatedCustomer.name);
        toast.success("Customer profile updated", {
          description: `${updatedCustomer.name} was matched to the PO and the available details were updated.`,
        });
      } catch (error) {
        toast.error("Could not update customer profile", {
          description: error instanceof Error ? error.message : "Check the customer profile and retry.",
        });
        setPoProfileUpdating(false);
        return;
      } finally {
        setPoProfileUpdating(false);
      }
    } else {
      setCustomerName(extracted.customerName);
    }
    setDeliveryAddress(extracted.address || selectedCustomer?.address || "");
    setQuantity(extracted.quantity || "");
    setUnitPrice(extracted.rate || "");
    setProductName(extracted.productName || "");

    const productNameKey = extracted.productName.trim().toLowerCase();
    const productCodeKey = extracted.productCode?.trim().toLowerCase();
    const matchedProduct = inventoryItems.find(
      (product) =>
        product.name.trim().toLowerCase() === productNameKey ||
        Boolean(productCodeKey && product.code?.trim().toLowerCase() === productCodeKey),
    ) || inventoryItems.find((product) => product.id === extracted.productId);
    setSelectedProduct(matchedProduct || null);
    if (matchedProduct) setProductName(matchedProduct.name);
    setPoOcrWarning(matchedProduct ? extracted.warning || "" : [
      extracted.warning,
      extracted.productName && `No matching inventory item found for “${extracted.productName}”. Select the catalog item before saving.`,
    ].filter(Boolean).join(" "));

    const poUnit = extracted.unit?.trim() || matchedProduct?.unit || "kg";
    const presetUnit = PRESET_UNITS.find(
      (candidate) => candidate.value.toLowerCase() === poUnit.toLowerCase(),
    );
    if (presetUnit) {
      setIsCustomUnit(false);
      setUnit(presetUnit.value);
    } else {
      setIsCustomUnit(true);
      setCustomUnit(poUnit);
      setUnit(poUnit);
    }

    const taxable = parseMoney(extracted.lineAmount || extracted.poNetAmount);
    const gst = parseMoney(extracted.poGstAmount);
    if (taxable > 0 && gst > 0) {
      setGstRate(String(Math.round((gst / taxable) * 10000) / 100));
    }
    setNotes([
      extracted.poNumber && `Customer PO: ${extracted.poNumber}`,
      extracted.poDate && `PO date: ${extracted.poDate}`,
      extracted.poValidity && `PO validity: ${extracted.poValidity}`,
      extracted.poGstBreakdown,
    ].filter(Boolean).join(" · "));
    setPoOcrApplied(true);
  };

  const matchingPurchaseOrders = useMemo(() => {
    const productKey = (selectedProduct?.name || productName).trim().toLowerCase();
    if (!productKey) return purchaseOrdersList;
    const matched = purchaseOrdersList.filter(
      (po) =>
        po.product_name.trim().toLowerCase() === productKey ||
        po.product_name.toLowerCase().includes(productKey) ||
        (selectedProduct?.id && po.product_id === selectedProduct.id),
    );
    return matched.length > 0 ? matched : purchaseOrdersList;
  }, [purchaseOrdersList, productName, selectedProduct]);

  useEffect(() => {
    if (!isSales || !selectedProduct) return;
    if (purchaseReference.trim()) return;
    const first = matchingPurchaseOrders[0];
    if (first?.id) setPurchaseReference(first.id);
  }, [isSales, selectedProduct, matchingPurchaseOrders, purchaseReference]);

  const availableStock = useMemo(() => {
    if (!selectedProduct) return null;
    return Math.max(0, Number(selectedProduct.on_hand) - Number(selectedProduct.reserved || 0));
  }, [selectedProduct]);

  const activeOrderUnit = isCustomUnit ? customUnit.trim() || "units" : unit;
  const qtyConversionFactor = selectedProduct
    ? unitConversionFactor(activeOrderUnit, selectedProduct.unit)
    : 1;
  const requestedQty = parseFloat(quantity) || 0;
  const requestedQtyInBaseUnit = requestedQty * qtyConversionFactor;
  const exceedsAvailable =
    availableStock !== null && requestedQty > 0 && requestedQtyInBaseUnit > availableStock;

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalUnit = isCustomUnit ? customUnit.trim() || "units" : unit;
    const qty = parseFloat(quantity);
    const purchaseRef = purchaseReference.trim();
    const requiredError =
      missingRequired([
        { label: "Customer name", value: customerName },
        { label: "Inventory item", value: selectedProduct?.id || productName },
        { label: "Unit", value: finalUnit },
      ]) ||
      (!Number.isFinite(qty) || qty <= 0
        ? "Quantity is required (must be greater than 0)."
        : null);
    if (requiredError) {
      toast.error("Required fields missing", { description: requiredError });
      return;
    }
    if (!selectedProduct) return;
    const available = Math.max(
      0,
      Number(selectedProduct.on_hand) - Number(selectedProduct.reserved || 0),
    );
    const factor = unitConversionFactor(finalUnit, selectedProduct.unit);
    const qtyInBaseUnit = qty * factor;

    const shortageQty = Math.max(0, qtyInBaseUnit - available);
    if (shortageQty > 0) {
      setShortageNotice(
        `This order will be created for the full quantity. ${available} ${selectedProduct.unit} are available now; ${shortageQty} ${selectedProduct.unit} will remain to fulfill after replenishment.`,
      );
    }

    setIsSubmitting(true);
    setShortageNotice(null);

    const price = parseFloat(unitPrice) || 100;
    const effectiveUnitPrice = price * factor;
    const gstPct = Math.max(0, parseFloat(gstRate) || 0);
    const subtotalVal = qtyInBaseUnit * price;
    const taxAmount = Math.round(((subtotalVal * gstPct) / 100) * 100) / 100;
    const catalogPrice = selectedProduct ? Number(selectedProduct.unit_price) * factor : undefined;
    const wholesalePrice = selectedProduct
      ? Number(selectedProduct.wholesale_price) * factor
      : undefined;

    const noteParts: string[] = [];
    if (notes.trim()) noteParts.push(notes.trim());
    if (isInterstate) {
      noteParts.push(`[IGST: ${gstPct}% (₹${taxAmount.toFixed(2)})]`);
    } else {
      const halfPct = gstPct / 2;
      const halfAmt = Math.round((taxAmount / 2) * 100) / 100;
      noteParts.push(
        `[CGST: ${halfPct}% (₹${halfAmt.toFixed(2)}) + SGST: ${halfPct}% (₹${halfAmt.toFixed(2)})]`,
      );
    }
    if (dispatchDetails.trim()) noteParts.push(`[Dispatch: ${dispatchDetails.trim()}]`);
    if (termsAndConditions.trim()) noteParts.push(`[Terms: ${termsAndConditions.trim()}]`);
    const combinedNotes = noteParts.join(" · ");

    const createPayload: {
      companyId: string;
      customerName: string;
      productId?: string;
      productName: string;
      quantity: number;
      unit: string;
      unitPrice: number;
      tax?: number;
      purchaseReference?: string;
      catalogPrice?: number;
      wholesalePrice?: number;
      deliveryAddress?: string;
      notes?: string;
      creatorName: string;
      transportMode?: "Manufacturer Vehicle" | "Logistics / Assigned Vehicle";
      assignedVehicle?: string;
      assignedDriver?: string;
      assignedDriverPhone?: string;
    } = {
      companyId,
      customerName: customerName.trim(),
      productName,
      quantity: qty,
      unit: finalUnit,
      unitPrice: effectiveUnitPrice,
      tax: taxAmount,
      purchaseReference: purchaseRef,
      creatorName: currentUser?.name || "Sales Executive",
      transportMode: createTransportMode,
    };
    if (selectedProduct?.id) createPayload.productId = selectedProduct.id;
    if (catalogPrice !== undefined) createPayload.catalogPrice = catalogPrice;
    if (wholesalePrice !== undefined) createPayload.wholesalePrice = wholesalePrice;
    if (deliveryAddress) createPayload.deliveryAddress = deliveryAddress;
    if (combinedNotes) createPayload.notes = combinedNotes;

    if (createTransportMode === "Manufacturer Vehicle") {
      createPayload.assignedVehicle = "Manufacturer Arranged";
      if (createDriverName) createPayload.assignedDriver = createDriverName;
      if (createDriverPhone) createPayload.assignedDriverPhone = createDriverPhone;
    }

    const res = await createOrder(createPayload);

    setIsSubmitting(false);

    if (!res.success) {
      const msg = res.error || "Order could not be created.";
      setShortageNotice(msg);
      toast.error("Order not created", { description: msg });
      return;
    }

    const needsApproval = res.order?.status === "Pending approval";
    const needsReplenishment = Boolean(res.shortage);
    toast.success(
      needsApproval
        ? "Order sent for price approval"
        : needsReplenishment
          ? "Order created — stock replenishment needed"
          : "Order created",
      {
        description: needsApproval
          ? `Order #${res.orderId} for ${customerName} is below catalog selling price and needs Super Admin approval.`
          : needsReplenishment
            ? `Order #${res.orderId} is recorded for the full quantity, with ${res.shortageQty} ${finalUnit} still to fulfill. Approve the order, then record each delivery as stock becomes available.`
            : `Order #${res.orderId} for ${customerName} is ready for invoicing — no approval needed.`,
    });
    if (onRefresh) onRefresh();
    setCreateOpen(false);
    setCustomerName("");
    setDeliveryAddress("");
    setGstRate("18");
    setIsInterstate(false);
    setDispatchDetails("");
    setTermsAndConditions("");
    setNotes("");
    setIsCustomUnit(false);
    setCustomUnit("");
    setShortageNotice(null);
    setPurchaseReference("");
    setPurchaseRefMode("select");
    setCreateTransportMode("Logistics / Assigned Vehicle");
    setCreateDriverName("");
    setCreateDriverPhone("");
  };

  const renderStatus = (o: Order | DBOrder) => {
    const needsSaApproval = Boolean(
      "notes" in o &&
        typeof o.notes === "string" &&
        (o.notes.includes("PRICE OVERRIDE") ||
          o.notes.includes("Super Admin Approval Required")) &&
        o.status === "Pending approval",
    );

    return (
      <div className="flex flex-col gap-1 items-start min-w-0">
        <span
          className={`status ${
            o.status === "Delivered"
              ? "success"
              : o.status === "Pending approval" || o.status === "Procuring"
                ? "warning"
                : "brand"
          }`}
        >
          {o.status}
        </span>
        {needsSaApproval ? (
          <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-400">
            Super Admin Approval
          </span>
        ) : null}
      </div>
    );
  };

  const renderRowActions = (o: Order | DBOrder) => {
    return (
      <div className="flex items-center gap-2 justify-end shrink-0">
        {hasPermission("orders.edit") ? (
          <Button
            variant="ghost"
            size="icon"
            className="size-6 text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
            title="Delete order"
            aria-label={`Delete order ${o.id}`}
            onClick={async (e) => {
              e.stopPropagation();
              if (!confirm(`Permanently delete Order #${o.id}, including its linked invoices, payments, and delivery records? This cannot be undone.`)) return;
              try {
                await deleteOrder(o.id, currentUser?.name);
                toast.success(`Order #${o.id} deleted`);
                onRefresh?.();
              } catch (error) {
                toast.error("Could not delete order", {
                  description: error instanceof Error ? error.message : "Please try again.",
                });
              }
            }}
          >
            <Trash2 className="size-3.5" />
          </Button>
        ) : null}
        <Button
          variant="ghost"
          size="icon"
          className="size-6 text-muted-foreground"
          onClick={() => setSelected(o)}
          aria-label={`Open order ${o.id}`}
          title="Open order"
        >
          <ChevronRight />
        </Button>
      </div>
    );
  };

  return (
    <>
      {!compact && !isSales && (
        <div className="panel-head orders-directory-head border-b border-border">
          <div>
            <h2 className="panel-title">Orders Directory</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {rows.length} orders in this view
            </p>
          </div>
          {hasPermission("orders.create") && !customerPoFirst && (
            <Button
              size="sm"
              className="h-8 gap-1.5 text-xs font-semibold"
              onClick={() => setCreateOpen(true)}
            >
              <Plus className="size-3.5" />
              Create Order
            </Button>
          )}
        </div>
      )}
      {!compact && isSales && hasPermission("orders.create") && !customerPoFirst ? (
        <div className="orders-sales-actions">
          <Button
            size="sm"
            className="h-9 w-full gap-1.5 text-xs font-semibold"
            onClick={() => setCreateOpen(true)}
          >
            <Plus className="size-3.5" />
            Create Order
          </Button>
        </div>
      ) : null}

      <div className="orders-directory-cards">
        {rows.length === 0 ? (
          <p className="px-3 py-10 text-center text-xs text-muted-foreground">
            No orders match this view.
          </p>
        ) : (
          rows.map((o) => {
            const comp = "company" in o ? o.company : o.company_id;
            const amt = "amount" in o ? o.amount : o.total_amount;
            const cust = "customer" in o ? o.customer : o.customer_name;
            const dateStr = "date" in o ? o.date : o.created_at?.split("T")[0];
            const companyShort = companies.find((c) => c.id === comp)?.short || "—";

            return (
              <article
                key={o.id}
                className="orders-directory-card"
                onClick={() => setSelected(o)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelected(o);
                  }
                }}
                role="button"
                tabIndex={0}
              >
                <div className="orders-directory-card-top">
                  <div className="min-w-0">
                    <p className="orders-directory-card-title">{cust}</p>
                    <p className="orders-directory-card-meta">
                      #{o.id}
                      {dateStr ? ` · ${dateStr}` : ""}
                      {` · ${companyShort}`}
                    </p>
                  </div>
                  {renderStatus(o)}
                </div>
                <div className="orders-directory-card-actions">
                  <strong className="text-sm tabular-nums">{money(Number(amt) || 0)}</strong>
                  <div
                    onClick={(e) => e.stopPropagation()}
                    onKeyDown={(e) => e.stopPropagation()}
                  >
                    {renderRowActions(o)}
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>

      <div className="table-scroll orders-directory-table">
        <table className="data-table">
          <thead>
            <tr>
              <th>ORDER / CUSTOMER</th>
              <th>COMPANY</th>
              <th>AMOUNT</th>
              <th>STATUS</th>
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {rows.map((o) => {
              const comp = "company" in o ? o.company : o.company_id;
              const amt = "amount" in o ? o.amount : o.total_amount;
              const cust = "customer" in o ? o.customer : o.customer_name;
              const dateStr = "date" in o ? o.date : o.created_at?.split("T")[0];

              return (
                <tr
                  key={o.id}
                  className="cursor-pointer hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
                  role="button"
                  tabIndex={0}
                  aria-label={`Open order details for ${cust}`}
                  onClick={() => setSelected(o)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setSelected(o);
                    }
                  }}
                >
                  <td>
                    <div>
                      <p className="font-semibold text-foreground">{cust}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        #{o.id} · {dateStr}
                      </p>
                    </div>
                  </td>
                  <td>
                    <span className="text-muted-foreground">
                      {companies.find((c) => c.id === comp)?.short}
                    </span>
                  </td>
                  <td className="font-semibold">{money(amt)}</td>
                  <td>{renderStatus(o)}</td>
                  <td>{renderRowActions(o)}</td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="py-12 text-center text-xs text-muted-foreground">
                  No orders match this view.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <OrderDetail
        order={selected}
        allOrders={rows}
        onClose={() => setSelected(null)}
        onOpenOrder={(next) => setSelected(next)}
        onUpdate={() => {
          if (onRefresh) onRefresh();
        }}
      />

      {/* CREATE ORDER DRAWER */}
      <Sheet
        open={createOpen}
        onOpenChange={(open) => {
          setCreateOpen(open);
          if (!open) {
            setSalesOrderMore(false);
            setPoOcrApplied(false);
            setPoOcrDetails(null);
            setPoOcrFileName("");
            setPoOcrWarning("");
          }
        }}
      >
        <SheetContent className="app-sheet w-full sm:max-w-lg overflow-y-auto">
          <SheetHeader className="text-left pr-12">
            <SheetTitle className="text-base sm:text-lg">
              {isSales ? "New order" : "Create Order"}
            </SheetTitle>
            {isSales && (
              <p className="text-sm text-muted-foreground">
                1) Customer  2) Product  3) Quantity — then Save.
              </p>
            )}
          </SheetHeader>
          <form onSubmit={handleCreateOrder} className="mt-4 space-y-4 pb-[max(1rem,env(safe-area-inset-bottom,0px))]">
            {customerPoFirst && !isSales && (
              <label className="drawer-field">
                Company
                <select
                  value={companyId}
                  onChange={(event) => {
                    setCompanyId(event.target.value);
                    setPoOcrApplied(false);
                    setPoOcrDetails(null);
                    setPoOcrFileName("");
                    setPoOcrWarning("");
                    setCustomerName("");
                    setSelectedProduct(null);
                    setProductName("");
                    setQuantity("50");
                    setUnit("kg");
                    setUnitPrice("300");
                    setDeliveryAddress("");
                  }}
                >
                  {companies.map((companyOption) => (
                    <option key={companyOption.id} value={companyOption.id}>
                      {companyOption.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <section className="rounded-lg border border-primary/25 bg-primary/5 p-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-foreground">Fill from customer PO</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    Upload a PDF or photo to read customer, item, quantity, rate, PO date, and address.
                  </p>
                </div>
                <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border border-border bg-background px-3 text-xs font-semibold shadow-sm hover:bg-muted/50">
                  {poOcrBusy ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
                  {poOcrBusy ? "Reading PO…" : "Upload & extract"}
                  <input
                    type="file"
                    accept="application/pdf,image/*,.pdf"
                    className="sr-only"
                    disabled={poOcrBusy}
                    onChange={(event) => {
                      const file = event.currentTarget.files?.[0];
                      if (file) void handleCustomerPoUpload(file);
                      event.currentTarget.value = "";
                    }}
                  />
                </label>
              </div>
              {poOcrFileName && !poOcrBusy && (
                <p className="mt-2 text-[11px] text-muted-foreground">Read: {poOcrFileName}</p>
              )}
              {poOcrWarning && (
                <p className="mt-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-2 text-[11px] text-amber-800 dark:text-amber-300">
                  {poOcrWarning}
                </p>
              )}
              {poOcrDetails && (
                <>
                <label className="mt-3 block text-[11px] font-semibold text-foreground">
                  Customer profile
                  <select
                    className="mt-1 w-full"
                    value={poOcrDetails.customerId || "NEW"}
                    onChange={(event) => {
                      const selected = customersList.find((customer) => customer.id === event.target.value);
                      setPoOcrDetails((current) => current ? {
                        ...current,
                        customerId: selected?.id || "",
                        customerName: selected?.name || current.customerName,
                        phone: current.phone || selected?.phone || "",
                        email: current.email || selected?.email || "",
                        address: current.address || selected?.address || "",
                      } : current);
                    }}
                  >
                    <option value="NEW">No existing profile selected</option>
                    {customersList.map((customer) => (
                      <option key={customer.id || customer.name} value={customer.id || "NEW"}>
                        {customer.name}
                      </option>
                    ))}
                  </select>
                </label>
                <dl className="mt-3 grid grid-cols-1 gap-2 border-t border-primary/15 pt-3 text-[11px] sm:grid-cols-2">
                  {[
                    ["Customer", poOcrDetails.customerName],
                    ["PO number", poOcrDetails.poNumber],
                    ["PO date", poOcrDetails.poDate],
                    ["PO validity", poOcrDetails.poValidity],
                    ["Product", poOcrDetails.productName],
                    ["Product code", poOcrDetails.productCode],
                    ["Quantity", poOcrDetails.quantity],
                    ["Unit", poOcrDetails.unit],
                    ["Rate", poOcrDetails.rate ? `₹${poOcrDetails.rate}` : ""],
                    ["Taxable value", poOcrDetails.lineAmount ? `₹${poOcrDetails.lineAmount}` : ""],
                    ["Total value", poTotalAmount ? `₹${poTotalAmount}` : ""],
                    ["GST amount", poOcrDetails.poGstAmount ? `₹${poOcrDetails.poGstAmount}` : ""],
                    ["GST split", poOcrDetails.poGstBreakdown],
                    ["GSTIN", poOcrDetails.gstin],
                    ["Email", poOcrDetails.email],
                    ["Phone", poOcrDetails.phone],
                    ["Website", poOcrDetails.website],
                    ["CIN", poOcrDetails.cin],
                    ["Address", poOcrDetails.address],
                  ].filter(([, value]) => Boolean(value)).map(([label, value]) => {
                    const fieldKey = editablePoFieldKeys[label];
                    const fieldValue = label === "Total value" ? poTotalAmount : String(value ?? "");
                    const isPrimary = [
                      "Product",
                      "Quantity",
                      "Rate",
                      "Taxable value",
                      "Total value",
                      "GST amount",
                    ].includes(label);
                    const isTotal = label === "Total value";
                    return (
                      <div
                        key={label}
                        className={`min-w-0 rounded-md border p-2.5 ${
                          isTotal
                            ? "border-primary/40 bg-primary/10 sm:col-span-2"
                            : isPrimary
                              ? "border-emerald-600/25 bg-emerald-500/10"
                              : "border-border/70 bg-background/70"
                        } ${label === "Address" ? "sm:col-span-2" : ""}`}
                      >
                        <dt className={`text-[10px] font-semibold uppercase tracking-wide ${isPrimary ? "text-emerald-800 dark:text-emerald-300" : "text-muted-foreground"}`}>
                          {label}
                        </dt>
                        <dd className="mt-1 min-w-0">
                          {label === "Address" ? (
                            <textarea
                              rows={3}
                              value={fieldValue}
                              onChange={(event) => setPoOcrDetails((current) => current ? { ...current, [fieldKey]: event.target.value } : current)}
                              className="w-full resize-y rounded border border-input bg-background/80 px-2 py-1.5 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary"
                            />
                          ) : (
                            <input
                              value={fieldValue}
                              onChange={(event) => setPoOcrDetails((current) => current ? { ...current, [fieldKey]: event.target.value } : current)}
                              className={`w-full min-w-0 rounded border border-input bg-background/80 px-2 py-1.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary ${isPrimary ? "font-bold" : "font-medium"}`}
                            />
                          )}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
                {customerPoFirst && !poOcrApplied && (
                  <Button
                    type="button"
                    className="mt-3 w-full"
                    onClick={applyReviewedCustomerPo}
                    disabled={poProfileUpdating}
                  >
                    {poProfileUpdating ? "Updating customer profile…" : "OK — update profile & fill order form"}
                  </Button>
                )}
                </>
              )}
            </section>
            {(!customerPoFirst || poOcrApplied) && <>
            {(exceedsAvailable || shortageNotice) && (
              <div className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                <AlertTriangle className="size-4 shrink-0 mt-0.5" />
                <p>
                  {shortageNotice ||
                    `Stock warning: ${availableStock} ${unit} available now. The order can still be created; the unfulfilled quantity will remain open for later delivery.`}
                </p>
              </div>
            )}
            {!isSales && !customerPoFirst && (
              <label className="drawer-field">
                Company
                <select
                  value={companyId}
                  onChange={(e) => {
                    setCompanyId(e.target.value);
                    setSelectedProduct(null);
                    setProductName("");
                    setPurchaseReference("");
                  }}
                >
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="drawer-field">
              Customer <span className="text-destructive">*</span>
              {customersList.length > 0 && (
                <select
                  className="mb-1 text-xs"
                  value={
                    customersList.find(
                      (x) => x.name.trim().toLowerCase() === customerName.trim().toLowerCase(),
                    )?.name || "NEW"
                  }
                  onChange={(e) => {
                    if (e.target.value !== "NEW") {
                      setCustomerName(e.target.value);
                      const c = customersList.find((x) => x.name === e.target.value);
                      if (c?.address) setDeliveryAddress(c.address);
                    }
                  }}
                >
                  <option value="NEW">Select customer or type below...</option>
                  {customersList.map((c) => (
                    <option key={c.id || c.name} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
              <input
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Enter customer name"
              />
            </label>
            <label className="drawer-field">
              {isSales ? "Product" : "Inventory item"} <span className="text-destructive">*</span>
              <SearchableSelect
                required
                value={selectedProduct?.id || ""}
                placeholder={
                  inventoryItems.length
                    ? isSales
                      ? "Select product"
                      : "Select an item from inventory"
                    : "No inventory items for this company"
                }
                searchPlaceholder="Search inventory item by name or code..."
                emptyText="No matching inventory items"
                onChange={(val) => {
                  const product = inventoryItems.find((item) => item.id === val);
                  setSelectedProduct(product || null);
                  setProductName(product?.name || "");
                  setPurchaseReference("");
                  setPurchaseRefMode("select");
                  if (product) {
                    setIsCustomUnit(false);
                    setUnit(product.unit);
                    setUnitPrice(String(product.unit_price));
                  }
                }}
                options={inventoryItems.map((product) => {
                  const available = Number(product.on_hand) - Number(product.reserved);
                  return {
                    value: product.id || product.code,
                    label: isSales
                      ? `${product.name} — ${available} ${product.unit}`
                      : `${product.name} (${product.code}) — ${available} ${product.unit} available${canViewAmounts ? ` · ₹${product.unit_price}` : ""}`,
                    keywords: `${product.name} ${product.code} ${product.category} ${product.unit}`,
                  };
                })}
              />
              {selectedProduct && canViewAmounts && !isSales && (
                <div className="mt-1 flex items-center justify-between rounded border border-border bg-muted/40 px-2.5 py-1.5 text-[11px]">
                  <div>
                    <span className="text-muted-foreground font-medium">Selling Price: </span>
                    <span className="font-bold text-foreground">
                      ₹{selectedProduct.unit_price} / {selectedProduct.unit}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground font-medium">Wholesale Price: </span>
                    <span className="font-bold text-foreground">
                      ₹{selectedProduct.wholesale_price} / {selectedProduct.unit}
                    </span>
                  </div>
                </div>
              )}
            </label>
            <div className={isSales ? "space-y-3" : "grid grid-cols-2 gap-3"}>
              <label className="drawer-field">
                Quantity <span className="text-destructive">*</span>
                {availableStock !== null && (
                  <span className="ml-1 text-[10px] font-medium text-muted-foreground">
                    (max {availableStock} {selectedProduct?.unit || unit}
                    {isSales ? "" : " available"})
                  </span>
                )}
                <input
                  type="number"
                  required
                  min="0.001"
                  step="any"
                  max={
                    availableStock !== null && qtyConversionFactor > 0
                      ? availableStock / qtyConversionFactor
                      : undefined
                  }
                  value={quantity}
                  onChange={(e) => {
                    setQuantity(e.target.value);
                    setShortageNotice(null);
                  }}
                  className={exceedsAvailable ? "border-amber-500 focus-visible:ring-amber-500" : undefined}
                />
              </label>
              {(!isSales || salesOrderMore) && (
              <label className="drawer-field">
                Unit <span className="text-destructive">*</span>
                <select
                  value={isCustomUnit ? "custom" : unit}
                  onChange={(e) => {
                    if (e.target.value === "custom") {
                      setIsCustomUnit(true);
                      setCustomUnit("");
                    } else {
                      setIsCustomUnit(false);
                      setUnit(e.target.value);
                    }
                  }}
                >
                  {PRESET_UNITS.map((u) => (
                    <option key={u.value} value={u.value}>
                      {u.label}
                    </option>
                  ))}
                  <option value="custom">+ Custom Unit...</option>
                </select>
                {isCustomUnit && (
                  <div className="mt-1 flex items-center gap-1.5 animate-in fade-in">
                    <input
                      type="text"
                      required
                      value={customUnit}
                      onChange={(e) => {
                        setCustomUnit(e.target.value);
                        setUnit(e.target.value);
                      }}
                      placeholder="e.g. rolls, bundles"
                      className="w-full text-xs font-semibold h-8 px-2.5 rounded border border-primary bg-background focus:ring-1 focus:ring-primary"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomUnit(false);
                        setUnit("kg");
                      }}
                      className="text-[10px] font-bold text-muted-foreground hover:text-foreground px-1.5 py-1 rounded border border-border bg-muted/40 cursor-pointer shrink-0"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </label>
              )}
            </div>
            {isSales && selectedProduct && (
              <p className="text-[11px] text-muted-foreground">
                Unit: <strong className="text-foreground">{unit}</strong>
                {purchaseReference ? (
                  <>
                    {" "}
                    · PO: <span className="font-mono text-foreground">{purchaseReference}</span>
                  </>
                ) : null}
              </p>
            )}
            {(!isSales || salesOrderMore) && (
              <>
            {canViewAmounts ? (
              <label className="drawer-field">
                Selling Price per Unit (₹)
                <input
                  type="number"
                  required
                  step="any"
                  value={unitPrice}
                  onChange={(e) => setUnitPrice(e.target.value)}
                />
                {selectedProduct && parseFloat(unitPrice) < Number(selectedProduct.unit_price) && (
                  <div className="mt-1.5 flex items-start gap-1.5 rounded-md border border-amber-500/30 bg-amber-500/10 p-2 text-[11px] text-amber-800 dark:text-amber-300">
                    <AlertTriangle className="size-3.5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                    <div>
                      <span className="font-bold">Super Admin approval required:</span> Entered
                      selling price (₹{unitPrice}) is below catalog Selling Price (₹
                      {selectedProduct.unit_price}). This order requires Super Admin authorization
                      before moving to Accounts.
                    </div>
                  </div>
                )}
              </label>
            ) : !isSales ? (
              <p className="text-[11px] text-muted-foreground rounded-md border border-border bg-muted/30 px-2.5 py-2">
                Order will use the catalog selling price. Revenue amounts are visible only to
                Accounts and Super Admin.
              </p>
            ) : null}
            <label className="drawer-field">
              Delivery Address
              <input
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="Client delivery destination"
              />
            </label>
            {!isSales && (
            <div className="rounded-lg border border-border bg-card p-3.5 space-y-3">
              <div>
                <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <Truck className="size-3.5 text-primary" />
                  Fulfillment
                </span>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Warehouse Manager releases ready orders with a photo (Going for delivery). No
                  vehicle or driver assignment on create.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCreateTransportMode("Logistics / Assigned Vehicle")}
                  className={`text-left p-2.5 rounded-md border text-xs cursor-pointer transition-all ${
                    createTransportMode === "Logistics / Assigned Vehicle"
                      ? "border-primary bg-primary/5 ring-1 ring-primary font-semibold"
                      : "border-border bg-background hover:bg-muted/40"
                  }`}
                >
                  <p className="font-semibold text-foreground text-[11px]">1. Warehouse release</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">
                    Godown release with photo after invoice.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCreateTransportMode("Manufacturer Vehicle");
                    setCreateDriverName("");
                    setCreateDriverPhone("");
                  }}
                  className={`text-left p-2.5 rounded-md border text-xs cursor-pointer transition-all ${
                    createTransportMode === "Manufacturer Vehicle"
                      ? "border-primary bg-primary/5 ring-1 ring-primary font-semibold"
                      : "border-border bg-background hover:bg-muted/40"
                  }`}
                >
                  <p className="font-semibold text-foreground text-[11px]">2. Other Means</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">
                    Direct collection or third-party transport.
                  </p>
                </button>
              </div>

              {createTransportMode === "Manufacturer Vehicle" ? (
                <div className="space-y-2.5 rounded border border-blue-500/20 bg-blue-500/5 p-2.5">
                  <p className="text-[11px] text-muted-foreground">
                    Tracked as <strong>Other Means / Third-Party Transport</strong>. No company fleet
                    required.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-medium text-foreground block mb-0.5">
                        Driver / Rep Name (Optional)
                      </label>
                      <input
                        className="w-full text-xs rounded border border-border bg-background px-2.5 py-1"
                        placeholder="e.g. Ramesh"
                        value={createDriverName}
                        onChange={(e) => setCreateDriverName(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-medium text-foreground block mb-0.5">
                        Phone (Optional)
                      </label>
                      <input
                        className="w-full text-xs rounded border border-border bg-background px-2.5 py-1"
                        placeholder="e.g. 9876543210"
                        value={createDriverPhone}
                        onChange={(e) => setCreateDriverPhone(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded border border-border bg-muted/20 p-2.5 text-[11px] text-muted-foreground">
                  After invoice, Warehouse Manager opens <strong>Warehouse</strong>, selects this
                  order, uploads a photo, and marks <strong>Going for delivery</strong>.
                </div>
              )}
            </div>
            )}

            <div className="space-y-2.5 rounded-lg border border-border bg-muted/20 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-foreground">GST Tax Breakdown</span>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-foreground cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={isInterstate}
                    onChange={(e) => setIsInterstate(e.target.checked)}
                    className="size-4 !w-4 !h-4 accent-primary cursor-pointer"
                  />
                  <span>Interstate supply (IGST)</span>
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                <label className="drawer-field">
                  GST (%)
                  <select value={gstRate} onChange={(e) => setGstRate(e.target.value)}>
                    <option value="0">0% (Exempt / Nil)</option>
                    <option value="5">5% GST</option>
                    <option value="12">12% GST</option>
                    <option value="18">18% GST</option>
                    <option value="28">28% GST</option>
                  </select>
                </label>
                <div className="rounded-lg border border-border bg-background px-3 py-2 text-xs space-y-1">
                  {(() => {
                    const sub = requestedQtyInBaseUnit * (parseFloat(unitPrice) || 0);
                    const pct = Math.max(0, parseFloat(gstRate) || 0);
                    const gstAmt = (sub * pct) / 100;
                    const halfPct = pct / 2;
                    const halfAmt = gstAmt / 2;
                    return (
                      <>
                        {qtyConversionFactor !== 1 && selectedProduct && (
                          <div className="flex justify-between text-[11px] text-primary font-medium">
                            <span>Converted qty</span>
                            <span>
                              {requestedQtyInBaseUnit} {selectedProduct.unit}
                            </span>
                          </div>
                        )}
                        <div className="flex justify-between text-muted-foreground">
                          <span>Subtotal</span>
                          <span>{money(sub)}</span>
                        </div>
                        {isInterstate ? (
                          <div className="flex justify-between text-muted-foreground">
                            <span>IGST ({pct}%)</span>
                            <span>{money(gstAmt)}</span>
                          </div>
                        ) : (
                          <>
                            <div className="flex justify-between text-muted-foreground">
                              <span>CGST ({halfPct}%)</span>
                              <span>{money(halfAmt)}</span>
                            </div>
                            <div className="flex justify-between text-muted-foreground">
                              <span>SGST ({halfPct}%)</span>
                              <span>{money(halfAmt)}</span>
                            </div>
                          </>
                        )}
                        <div className="flex justify-between font-bold text-foreground pt-1 border-t border-border/60">
                          <span>Total incl. GST</span>
                          <span>{money(sub + gstAmt)}</span>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>
            </div>

            <label className="drawer-field">
              Dispatch Details
              <input
                value={dispatchDetails}
                onChange={(e) => setDispatchDetails(e.target.value)}
                placeholder="e.g. Dispatch from Bangalore godown, LR / packaging / schedule"
              />
            </label>

            <label className="drawer-field">
              Terms & Conditions
              <textarea
                rows={2}
                value={termsAndConditions}
                onChange={(e) => setTermsAndConditions(e.target.value)}
                placeholder="e.g. Payment within 30 days. Goods once sold will not be taken back."
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </label>

            <label className="drawer-field">
              Notes
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={isSales ? "Optional notes" : "Special handling or delivery instructions"}
              />
            </label>
              </>
            )}

            {isSales && (
              <button
                type="button"
                onClick={() => setSalesOrderMore((v) => !v)}
                className="text-sm font-semibold text-primary hover:underline cursor-pointer text-left min-h-11"
              >
                {salesOrderMore ? "Hide extra details" : "+ Address / notes (optional)"}
              </button>
            )}
            <Button
              type="submit"
              className="w-full mt-2 min-h-12 text-base font-bold"
              disabled={isSubmitting || !selectedProduct}
            >
              {isSubmitting
                ? "Saving…"
                : selectedProduct && parseFloat(unitPrice) < Number(selectedProduct.unit_price)
                  ? "Save (needs approval)"
                  : isSales
                    ? "Save order"
                    : "Submit Order"}
            </Button>
            </>}
          </form>
        </SheetContent>
      </Sheet>
    </>
  );
}
