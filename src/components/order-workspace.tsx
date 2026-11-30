import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronRight,
  FileCheck2,
  Lock,
  Package,
  Plus,
  Truck,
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
  createOrder,
  approveOrder,
  rejectOrder,
  generateInvoice,
  fetchProducts,
  fetchCustomers,
  fetchPurchaseOrders,
  fetchVehicles,
  assignOrderVehicle,
  deleteOrder,
  parsePurchaseReference,
  type DBOrder,
  type DBProduct,
  type DBCustomer,
  type DBPurchaseOrder,
  type DBVehicle,
} from "@/lib/erp-service";
import { listStaffLogins } from "@/lib/login-admin";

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

  // Transport and Vehicle Assignment state
  const [assignVehicleMode, setAssignVehicleMode] = useState(false);
  const [selectedTransportMode, setSelectedTransportMode] = useState<
    "Manufacturer Vehicle" | "Logistics / Assigned Vehicle"
  >("Logistics / Assigned Vehicle");
  const [assignPlateNumber, setAssignPlateNumber] = useState("");
  const [assignDriverName, setAssignDriverName] = useState("");
  const [assignDriverPhone, setAssignDriverPhone] = useState("");
  const [vehiclesList, setVehiclesList] = useState<DBVehicle[]>([]);
  const [driverChoices, setDriverChoices] = useState<{ name: string; phone: string }[]>([]);
  const [assignLoading, setAssignLoading] = useState(false);
  const [assignError, setAssignError] = useState<string | null>(null);

  useEffect(() => {
    listStaffLogins()
      .then((res) => {
        if (!res.ok) return;
        setDriverChoices(
          res.users
            .filter((user) => user.role === "logistics" && user.status === "Active")
            .map((user) => ({ name: user.name, phone: user.phone })),
        );
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (order) {
      setManagerOpen(false);
      const mode =
        "transport_mode" in order && order.transport_mode === "Manufacturer Vehicle"
          ? "Manufacturer Vehicle"
          : "Logistics / Assigned Vehicle";
      setSelectedTransportMode(mode);
      setAssignPlateNumber(
        "assigned_vehicle" in order &&
          order.assigned_vehicle &&
          order.assigned_vehicle !== "Manufacturer Arranged"
          ? order.assigned_vehicle
          : "",
      );
      setAssignDriverName(
        "assigned_driver" in order && order.assigned_driver ? order.assigned_driver : "",
      );
      setAssignDriverPhone(
        "assigned_driver_phone" in order && order.assigned_driver_phone
          ? order.assigned_driver_phone
          : "",
      );
      fetchVehicles().then(setVehiclesList);
    }
  }, [order]);

  // Supervisor: open assign sheet when sales left the vehicle empty.
  useEffect(() => {
    if (!order) {
      setAssignVehicleMode(false);
      return;
    }
    const supervisor =
      currentUser?.role === "supervisor" ||
      Boolean(currentUser?.roleName?.toLowerCase().includes("supervisor"));
    if (!supervisor) return;
    const manufacturer =
      ("transport_mode" in order && order.transport_mode === "Manufacturer Vehicle") ||
      ("assigned_vehicle" in order && order.assigned_vehicle === "Manufacturer Arranged");
    const fleet =
      "assigned_vehicle" in order &&
      order.assigned_vehicle &&
      order.assigned_vehicle !== "Manufacturer Arranged";
    if (!manufacturer && !fleet) {
      setAssignVehicleMode(true);
    }
  }, [order, currentUser?.role, currentUser?.roleName]);

  const isSuperAdmin = currentUser?.role === "super_admin" || hasPermission("*");
  const isSupervisor =
    currentUser?.role === "supervisor" ||
    Boolean(currentUser?.roleName?.toLowerCase().includes("supervisor"));
  const isSales = currentUser?.role === "sales";
  const orderNotes =
    order && "notes" in order && typeof order.notes === "string" ? order.notes : "";
  const isPriceOverride = Boolean(
    orderNotes.includes("PRICE OVERRIDE") || orderNotes.includes("Super Admin Approval Required"),
  );
  const canApprove = isPriceOverride ? isSuperAdmin : hasPermission("orders.approve");
  const canInvoice = hasPermission("invoices.generate");

  if (!order) return null;

  const isManufacturerTransport =
    ("transport_mode" in order && order.transport_mode === "Manufacturer Vehicle") ||
    ("assigned_vehicle" in order && order.assigned_vehicle === "Manufacturer Arranged");
  const hasFleetVehicle = Boolean(
    "assigned_vehicle" in order &&
      order.assigned_vehicle &&
      order.assigned_vehicle !== "Manufacturer Arranged",
  );
  // Supervisor fills the gap when sales skipped vehicle; sales can assign anytime.
  const needsVehicleAssignment = !isManufacturerTransport && !hasFleetVehicle;
  const canAssignVehicle =
    !isSuperAdmin &&
    ((isSales && hasPermission("orders.create")) ||
      (isSupervisor &&
        needsVehicleAssignment &&
        (hasPermission("orders.approve") || hasPermission("orders.edit") || hasPermission("orders.create"))));

  const orderCompany = "company" in order ? order.company : order.company_id;
  const orderAmount = "amount" in order ? order.amount : order.total_amount;
  const orderCustomer = "customer" in order ? order.customer : order.customer_name;
  const orderItems = "items" in order ? order.items : order.items_summary;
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

  const handleSaveTransport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      selectedTransportMode === "Logistics / Assigned Vehicle" &&
      (!assignPlateNumber.trim() || !assignDriverName.trim())
    ) {
      setAssignError("Select a company vehicle and a Logistics / Driver login.");
      return;
    }
    setAssignLoading(true);
    setAssignError(null);
    try {
      await assignOrderVehicle(order.id, {
        transportMode: selectedTransportMode,
        vehicleNumber:
          selectedTransportMode === "Manufacturer Vehicle" ? undefined : assignPlateNumber,
        driverName: assignDriverName,
        driverPhone: assignDriverPhone,
        assignedByName: currentUser?.name || "Staff",
        assignedByRole: currentUser?.role || "sales",
      });
      order.transport_mode = selectedTransportMode;
      order.assigned_vehicle =
        selectedTransportMode === "Manufacturer Vehicle"
          ? "Manufacturer Arranged"
          : assignPlateNumber;
      order.assigned_driver = assignDriverName;
      order.assigned_driver_phone = assignDriverPhone;
      setAssignVehicleMode(false);
      if (onUpdate) onUpdate();
    } catch (err: unknown) {
      setAssignError(err instanceof Error ? err.message : String(err));
    } finally {
      setAssignLoading(false);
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
        <SheetContent className="app-sheet w-full sm:max-w-lg overflow-y-auto">
          <SheetHeader className="text-left pr-12">
            <SheetTitle className="text-base sm:text-lg break-all">{order.id}</SheetTitle>
            <SheetDescription>Order & approval</SheetDescription>
          </SheetHeader>
          <div className="mt-5 space-y-5">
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
                          No Vehicle Assigned
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {isSupervisor
                            ? "Sales left this empty — assign a company vehicle and driver."
                            : "Assign now, or leave for Supervisor to assign later."}
                        </p>
                      </div>
                      <span className="status warning shrink-0">Pending Vehicle</span>
                    </div>
                  )}
                </div>
              )}

              {canAssignVehicle && (
                <Button
                  size="sm"
                  variant={isSupervisor && needsVehicleAssignment ? "default" : "outline"}
                  className="w-full text-xs font-semibold gap-1.5 cursor-pointer"
                  onClick={() => {
                    setAssignVehicleMode(true);
                    setSelectedTransportMode(
                      ("transport_mode" in order && order.transport_mode) ||
                        "Logistics / Assigned Vehicle",
                    );
                    setAssignPlateNumber(
                      "assigned_vehicle" in order &&
                        order.assigned_vehicle &&
                        order.assigned_vehicle !== "Manufacturer Arranged"
                        ? order.assigned_vehicle
                        : "",
                    );
                    setAssignDriverName(
                      ("assigned_driver" in order && order.assigned_driver) || "",
                    );
                    setAssignDriverPhone(
                      ("assigned_driver_phone" in order && order.assigned_driver_phone) || "",
                    );
                  }}
                >
                  <Truck className="size-3.5" />
                  {isSupervisor && needsVehicleAssignment
                    ? "Assign Vehicle (sales did not)"
                    : hasFleetVehicle
                      ? "Reassign Vehicle / Transport"
                      : "Assign Vehicle / Transport"}
                </Button>
              )}
            </div>

            <p className="eyebrow mb-2">Order lifecycle</p>
            {[
              "Order created",
              "Approval",
              "Invoice generated",
              "Logistics dispatch",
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
              {currentUser?.role === "super_admin" && (
                <div className="border-t border-border pt-4 mt-6">
                  <Button
                    variant="destructive"
                    size="sm"
                    className="w-full text-xs font-bold gap-1.5 cursor-pointer"
                    onClick={async () => {
                      if (
                        confirm(
                          `Super Admin: Permanently delete Order #${order.id}? This action cannot be undone.`,
                        )
                      ) {
                        await deleteOrder(order.id, currentUser?.name);
                        if (onUpdate) onUpdate();
                        onClose();
                      }
                    }}
                  >
                    <Trash2 className="size-3.5" />
                    Delete Order (Super Admin)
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

      {/* VEHICLE / TRANSPORT ASSIGNMENT MODAL/SHEET */}
      <Sheet open={assignVehicleMode} onOpenChange={setAssignVehicleMode}>
        <SheetContent className="w-full sm:max-w-md overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <Truck className="size-5 text-primary" />
              Assign Transport / Vehicle
            </SheetTitle>
            <SheetDescription>
              Select fulfillment transport path for Order #{order.id}
            </SheetDescription>
          </SheetHeader>

          <div className="mt-6 space-y-5 text-xs">
            {assignError && (
              <div className="p-3 bg-destructive/10 text-destructive rounded-lg border border-destructive/20 text-xs">
                {assignError}
              </div>
            )}

            {/* Path 1 vs Path 2 Selection */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-foreground">Transport Path</label>
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTransportMode("Manufacturer Vehicle");
                    setAssignPlateNumber("");
                  }}
                  className={`flex flex-col text-left p-3 rounded-lg border transition-all cursor-pointer ${
                    selectedTransportMode === "Manufacturer Vehicle"
                      ? "border-primary bg-primary/5 ring-1 ring-primary"
                      : "border-border bg-card hover:bg-muted/50"
                  }`}
                >
                  <span className="font-semibold text-foreground flex items-center justify-between">
                    1. Manufacturer Vehicle
                    {selectedTransportMode === "Manufacturer Vehicle" && (
                      <span className="size-2 rounded-full bg-primary" />
                    )}
                  </span>
                  <span className="text-[11px] text-muted-foreground mt-1">
                    Manufacturer sends its own vehicle to collect the order. No company logistics
                    vehicle is required.
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedTransportMode("Logistics / Assigned Vehicle")}
                  className={`flex flex-col text-left p-3 rounded-lg border transition-all cursor-pointer ${
                    selectedTransportMode === "Logistics / Assigned Vehicle"
                      ? "border-primary bg-primary/5 ring-1 ring-primary"
                      : "border-border bg-card hover:bg-muted/50"
                  }`}
                >
                  <span className="font-semibold text-foreground flex items-center justify-between">
                    2. Logistics / Assigned Vehicle
                    {selectedTransportMode === "Logistics / Assigned Vehicle" && (
                      <span className="size-2 rounded-full bg-primary" />
                    )}
                  </span>
                  <span className="text-[11px] text-muted-foreground mt-1">
                    Company vehicle + driver must be arranged for delivery from godown.
                  </span>
                </button>
              </div>
            </div>

            {selectedTransportMode === "Manufacturer Vehicle" ? (
              <div className="space-y-4 rounded-lg border border-blue-500/20 bg-blue-500/5 p-3.5">
                <p className="text-[11px] text-muted-foreground">
                  Order will be tracked as <strong>Manufacturer-Arranged Transport</strong>.
                </p>
                <div>
                  <label className="text-[11px] font-medium text-foreground block mb-1">
                    Manufacturer Driver / Rep Name (Optional)
                  </label>
                  <input
                    className="w-full text-xs rounded-md border border-border bg-background px-3 py-1.5"
                    placeholder="e.g. Ramesh (Driver)"
                    value={assignDriverName}
                    onChange={(e) => setAssignDriverName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-foreground block mb-1">
                    Driver / Rep Phone (Optional)
                  </label>
                  <input
                    className="w-full text-xs rounded-md border border-border bg-background px-3 py-1.5"
                    placeholder="e.g. 9876543210"
                    value={assignDriverPhone}
                    onChange={(e) => setAssignDriverPhone(e.target.value)}
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-4 rounded-lg border border-border bg-card p-3.5">
                <div>
                  <label className="text-[11px] font-semibold text-foreground block mb-1">
                    Select Company Vehicle *
                  </label>
                  <select
                    className="w-full text-xs rounded-md border border-border bg-background px-3 py-2 text-foreground"
                    value={assignPlateNumber}
                    onChange={(e) => setAssignPlateNumber(e.target.value)}
                  >
                    <option value="">-- Choose Company Vehicle --</option>
                    {vehiclesList.map((v) => {
                      const unavailable =
                        v.status === "Dispatched / On Delivery" ||
                        v.status === "Assigned / Booked";
                      return (
                        <option key={v.id} value={v.plate_number} disabled={unavailable}>
                          {v.plate_number} ({v.make_model}) — [{v.status}]
                          {unavailable ? " ⚠️ UNAVAILABLE" : ""}
                        </option>
                      );
                    })}
                  </select>
                  <p className="text-[10px] text-muted-foreground mt-1">
                    Vehicles that are <strong>Assigned / Booked</strong> or{" "}
                    <strong>Dispatched / On Delivery</strong> cannot be assigned to another order.
                  </p>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-foreground block mb-1">
                    Logistics / Driver login *
                  </label>
                  <select
                    className="w-full text-xs rounded-md border border-border bg-background px-3 py-2 text-foreground"
                    value={
                      driverChoices.some((d) => d.name === assignDriverName) ? assignDriverName : ""
                    }
                    onChange={(e) => {
                      const value = e.target.value;
                      setAssignDriverName(value);
                      const match = driverChoices.find((d) => d.name === value);
                      setAssignDriverPhone(match?.phone || "");
                    }}
                    required
                  >
                    <option value="">-- Select driver --</option>
                    {driverChoices.length === 0 ? (
                      <option value="" disabled>
                        No Active Logistics / Driver logins — create one in Team logins
                      </option>
                    ) : (
                      driverChoices.map((driver) => (
                        <option key={driver.name} value={driver.name}>
                          {driver.name}
                          {driver.phone ? ` · ${driver.phone}` : ""}
                        </option>
                      ))
                    )}
                  </select>
                  <p className="text-[10px] text-muted-foreground mt-1">
                    Pick an Active Logistics / Driver account. The order shows on that login’s desk.
                  </p>
                </div>

                <div>
                  <label className="text-[11px] font-medium text-foreground block mb-1">
                    Driver Contact Phone
                  </label>
                  <input
                    className="w-full text-xs rounded-md border border-border bg-background px-3 py-1.5"
                    placeholder="Filled from the driver login"
                    value={assignDriverPhone}
                    onChange={(e) => setAssignDriverPhone(e.target.value)}
                    readOnly={driverChoices.some((d) => d.name === assignDriverName)}
                  />
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-4 border-t border-border">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setAssignVehicleMode(false)}
                disabled={assignLoading}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                className="font-semibold"
                disabled={
                  assignLoading ||
                  (selectedTransportMode === "Logistics / Assigned Vehicle" &&
                    (!assignPlateNumber || !assignDriverName))
                }
                onClick={handleSaveTransport}
              >
                {assignLoading ? "Saving..." : "Save Assignment"}
              </Button>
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
}: {
  rows: (Order | DBOrder)[];
  compact?: boolean | undefined;
  onRefresh?: (() => void) | undefined;
  initialCustomerName?: string | undefined;
  initialCompanyId?: string | undefined;
  initialNotes?: string | undefined;
  openCreateOnMount?: boolean | undefined;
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

  // Transport and vehicle state for creation
  const [createTransportMode, setCreateTransportMode] = useState<
    "Manufacturer Vehicle" | "Logistics / Assigned Vehicle"
  >("Logistics / Assigned Vehicle");
  const [createVehiclePlate, setCreateVehiclePlate] = useState("");
  const [createDriverName, setCreateDriverName] = useState("");
  const [createDriverPhone, setCreateDriverPhone] = useState("");
  const [vehiclesList, setVehiclesList] = useState<DBVehicle[]>([]);
  const [driverChoices, setDriverChoices] = useState<{ name: string; phone: string }[]>([]);

  useEffect(() => {
    listStaffLogins()
      .then((res) => {
        if (!res.ok) return;
        setDriverChoices(
          res.users
            .filter((user) => user.role === "logistics" && user.status === "Active")
            .map((user) => ({ name: user.name, phone: user.phone })),
        );
      })
      .catch(() => {});
  }, []);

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
      if (qOpen === "true") shouldOpen = true;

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
      fetchVehicles().then(setVehiclesList);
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

    if (qtyInBaseUnit > available) {
      const msg = `Insufficient stock. Only ${available} ${selectedProduct.unit} available, but order requests ${qty} ${finalUnit}${factor !== 1 ? ` (${qtyInBaseUnit} ${selectedProduct.unit})` : ""}.`;
      setShortageNotice(msg);
      toast.error("Order blocked — not enough stock", { description: msg });
      return;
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
      if (createDriverName) createPayload.assignedDriver = createDriverName;
      if (createDriverPhone) createPayload.assignedDriverPhone = createDriverPhone;
    } else {
      if (createVehiclePlate) createPayload.assignedVehicle = createVehiclePlate;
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
    toast.success(needsApproval ? "Order sent for price approval" : "Order created", {
      description: needsApproval
        ? `Order #${res.orderId} for ${customerName} is below catalog selling price and needs Super Admin approval.`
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
    setCreateVehiclePlate("");
    setCreateDriverName("");
    setCreateDriverPhone("");
  };

  const renderStatus = (o: Order | DBOrder) => {
    const manufacturer =
      ("transport_mode" in o && o.transport_mode === "Manufacturer Vehicle") ||
      ("assigned_vehicle" in o && o.assigned_vehicle === "Manufacturer Arranged");
    const fleet =
      "assigned_vehicle" in o &&
      o.assigned_vehicle &&
      o.assigned_vehicle !== "Manufacturer Arranged";
    const needsVehicle =
      !manufacturer &&
      !fleet &&
      (currentUser?.role === "supervisor" ||
        Boolean(currentUser?.roleName?.toLowerCase().includes("supervisor")) ||
        currentUser?.role === "sales");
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
        {needsVehicle ? (
          <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-400">
            Needs vehicle
          </span>
        ) : null}
      </div>
    );
  };

  const renderRowActions = (o: Order | DBOrder) => {
    const manufacturer =
      ("transport_mode" in o && o.transport_mode === "Manufacturer Vehicle") ||
      ("assigned_vehicle" in o && o.assigned_vehicle === "Manufacturer Arranged");
    const fleet =
      "assigned_vehicle" in o &&
      o.assigned_vehicle &&
      o.assigned_vehicle !== "Manufacturer Arranged";
    const canAssign =
      (currentUser?.role === "supervisor" ||
        Boolean(currentUser?.roleName?.toLowerCase().includes("supervisor"))) &&
      !manufacturer &&
      !fleet;

    return (
      <div className="flex items-center gap-2 justify-end shrink-0">
        {canAssign ? (
          <Button
            variant="outline"
            size="sm"
            className="h-7 gap-1 px-2 text-[10px] font-semibold"
            onClick={(e) => {
              e.stopPropagation();
              setSelected(o);
            }}
            title="Assign vehicle — sales did not assign"
          >
            <Truck className="size-3" />
            Assign vehicle
          </Button>
        ) : null}
        {currentUser?.role === "super_admin" ? (
          <Button
            variant="ghost"
            size="icon"
            className="size-6 text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
            title="Delete Order (Super Admin)"
            onClick={async (e) => {
              e.stopPropagation();
              if (
                confirm(
                  `Super Admin: Permanently delete Order #${o.id}? This action cannot be undone.`,
                )
              ) {
                await deleteOrder(o.id, currentUser?.name);
                if (onRefresh) onRefresh();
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
      {!compact && (
        <div className="panel-head orders-directory-head border-b border-border">
          <div>
            <h2 className="panel-title">Orders Directory</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {rows.length} orders in this view
            </p>
          </div>
          {hasPermission("orders.create") && (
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
                <tr key={o.id}>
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
          if (!open) setSalesOrderMore(false);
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
            {(exceedsAvailable || shortageNotice) && (
              <div className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                <AlertTriangle className="size-4 shrink-0 mt-0.5" />
                <p>
                  {shortageNotice ||
                    `Insufficient stock. Only ${availableStock} ${unit} available. Orders above available inventory are not allowed.`}
                </p>
              </div>
            )}
            {!isSales && (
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
                  className={exceedsAvailable ? "border-destructive focus-visible:ring-destructive" : undefined}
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
                  Fulfillment & Transport Mode
                </span>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Choose whether company vehicle delivers or other transport means are used.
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
                  <p className="font-semibold text-foreground text-[11px]">1. Company Vehicle</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">
                    Assign company vehicle & driver from godown.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCreateTransportMode("Manufacturer Vehicle");
                    setCreateVehiclePlate("");
                  }}
                  className={`text-left p-2.5 rounded-md border text-xs cursor-pointer transition-all ${
                    createTransportMode === "Manufacturer Vehicle"
                      ? "border-primary bg-primary/5 ring-1 ring-primary font-semibold"
                      : "border-border bg-background hover:bg-muted/40"
                  }`}
                >
                  <p className="font-semibold text-foreground text-[11px]">2. Other Means</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">
                    Direct collection or third-party transport. No company vehicle.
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
                <div className="space-y-2.5 rounded border border-border bg-muted/20 p-2.5">
                  <div>
                    <label className="text-[11px] font-semibold text-foreground block mb-1">
                      Company Vehicle (Optional - Supervisor/Admin can assign later)
                    </label>
                    <select
                      className="w-full text-xs rounded border border-border bg-background px-2.5 py-1.5 text-foreground"
                      value={createVehiclePlate}
                      onChange={(e) => setCreateVehiclePlate(e.target.value)}
                    >
                      <option value="">-- Assign Vehicle Later (Supervisor / Admin) --</option>
                      {vehiclesList.map((v) => {
                        const unavailable =
                          v.status === "Dispatched / On Delivery" ||
                          v.status === "Assigned / Booked";
                        return (
                          <option key={v.id} value={v.plate_number} disabled={unavailable}>
                            {v.plate_number} ({v.make_model}) — [{v.status}]
                            {unavailable ? " ⚠️ UNAVAILABLE" : ""}
                          </option>
                        );
                      })}
                    </select>
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      Vehicles that are <strong>Assigned / Booked</strong> or{" "}
                      <strong>Dispatched / On Delivery</strong> cannot be assigned.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-medium text-foreground block mb-0.5">
                        Logistics / Driver (Optional)
                      </label>
                      <select
                        className="w-full text-xs rounded border border-border bg-background px-2.5 py-1.5 text-foreground"
                        value={
                          driverChoices.some((d) => d.name === createDriverName)
                            ? createDriverName
                            : ""
                        }
                        onChange={(e) => {
                          const value = e.target.value;
                          setCreateDriverName(value);
                          const match = driverChoices.find((d) => d.name === value);
                          setCreateDriverPhone(match?.phone || "");
                        }}
                      >
                        <option value="">-- Select later --</option>
                        {driverChoices.map((driver) => (
                          <option key={driver.name} value={driver.name}>
                            {driver.name}
                            {driver.phone ? ` · ${driver.phone}` : ""}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-medium text-foreground block mb-0.5">
                        Driver Phone
                      </label>
                      <input
                        className="w-full text-xs rounded border border-border bg-background px-2.5 py-1"
                        placeholder="From driver login"
                        value={createDriverPhone}
                        onChange={(e) => setCreateDriverPhone(e.target.value)}
                        readOnly={driverChoices.some((d) => d.name === createDriverName)}
                      />
                    </div>
                  </div>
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
              disabled={isSubmitting || exceedsAvailable || !selectedProduct}
            >
              {isSubmitting
                ? "Saving…"
                : exceedsAvailable
                  ? "Stock too low"
                  : selectedProduct && parseFloat(unitPrice) < Number(selectedProduct.unit_price)
                    ? "Save (needs approval)"
                    : isSales
                      ? "Save order"
                      : "Submit Order"}
            </Button>
          </form>
        </SheetContent>
      </Sheet>
    </>
  );
}
