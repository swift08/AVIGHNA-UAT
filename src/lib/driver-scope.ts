/** Name-contains match used by optional assignee filters. */
export function assignedTo(field: string | null | undefined, personName: string) {
  const record = (field || "").trim().toLowerCase();
  const person = personName.trim().toLowerCase();
  if (!record || !person) return false;
  return record.includes(person);
}

type Viewer = { role?: string; name?: string } | null;

type OrderRow = {
  id: string;
  assigned_driver?: string | null | undefined;
  customer_id?: string | null | undefined;
  customer_name: string;
  items_summary?: string | null | undefined;
};
type DeliveryRow = {
  order_id: string;
  driver_name?: string | null | undefined;
  vehicle_number?: string | null | undefined;
};
type InvoiceRow = { id: string; order_id: string };
type PaymentRow = { invoice_id: string };
type CustomerRow = { id?: string | null | undefined; name: string };
type TaskRow = { assigned_to_name?: string | null | undefined };
type VehicleRow = { id: string; plate_number: string; driver_name?: string | null | undefined };
type ProductRow = {
  id?: string | null | undefined;
  name: string;
  code?: string | null | undefined;
};

export type DriverScope = {
  orders?: OrderRow[];
  deliveries?: DeliveryRow[];
  invoices?: InvoiceRow[];
  payments?: PaymentRow[];
  customers?: CustomerRow[];
  tasks?: TaskRow[];
  vehicles?: VehicleRow[];
  products?: ProductRow[];
  leads?: unknown[];
  visits?: unknown[];
  purchaseOrders?: unknown[];
  creditNotes?: unknown[];
};

/**
 * Warehouse Manager (role id `logistics`) sees the full company dataset —
 * no per-driver name filter. Other roles are unchanged by this helper.
 */
export function scopeForDriver<T extends DriverScope>(_user: Viewer, data: T): T {
  return data;
}
