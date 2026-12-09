/**
 * Handover wipe: clear POs, customer orders, receivables, payables.
 * Keep inventory product masters; zero on_hand / reserved / batch qty.
 */
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function loadEnv() {
  const raw = readFileSync(resolve(process.cwd(), ".env"), "utf8");
  const out = {};
  for (const line of raw.split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!m) continue;
    out[m[1]] = m[2].replace(/^['"]|['"]$/g, "").trim();
  }
  return out;
}

const env = loadEnv();
const url = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
const key = env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const sb = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function count(table) {
  const { count, error } = await sb.from(table).select("*", { count: "exact", head: true });
  if (error) return { table, error: error.message, count: null };
  return { table, count: count ?? 0 };
}

async function wipe(table, filterCol = "created_at") {
  // Delete all rows via a always-true filter (PostgREST requires a filter).
  const { error, count } = await sb
    .from(table)
    .delete({ count: "exact" })
    .gte(filterCol, "1970-01-01");
  if (error) {
    // Fallback: try id-based for TEXT/UUID tables
    const alt = await sb.from(table).delete({ count: "exact" }).not("id", "is", null);
    if (alt.error) throw new Error(`${table}: ${error.message} | alt: ${alt.error.message}`);
    return alt.count ?? 0;
  }
  return count ?? 0;
}

async function nullify(table, column) {
  const { error, count } = await sb
    .from(table)
    .update({ [column]: null })
    .not(column, "is", null)
    .select("id", { count: "exact", head: true });
  if (error) {
    // Some schemas may not have the column — ignore
    if (/column|schema cache/i.test(error.message)) {
      console.warn(`skip nullify ${table}.${column}: ${error.message}`);
      return 0;
    }
    throw new Error(`nullify ${table}.${column}: ${error.message}`);
  }
  return count ?? 0;
}

async function zeroProducts() {
  const { data, error } = await sb.from("products").select("id, on_hand, reserved");
  if (error) throw new Error(`products select: ${error.message}`);
  let n = 0;
  for (const p of data || []) {
    const { error: upErr } = await sb
      .from("products")
      .update({ on_hand: 0, reserved: 0 })
      .eq("id", p.id);
    if (upErr) throw new Error(`products update ${p.id}: ${upErr.message}`);
    n += 1;
  }
  return n;
}

async function zeroBatches() {
  const { data, error } = await sb.from("product_batches").select("id, quantity");
  if (error) {
    if (/relation|schema cache|does not exist/i.test(error.message)) {
      console.warn(`skip product_batches: ${error.message}`);
      return 0;
    }
    throw new Error(`batches select: ${error.message}`);
  }
  let n = 0;
  for (const b of data || []) {
    const { error: upErr } = await sb
      .from("product_batches")
      .update({ quantity: 0 })
      .eq("id", b.id);
    if (upErr) throw new Error(`batch update ${b.id}: ${upErr.message}`);
    n += 1;
  }
  return n;
}

const watch = [
  "orders",
  "order_items",
  "purchase_orders",
  "invoices",
  "payments",
  "supplier_payments",
  "deliveries",
  "credit_notes",
  "inventory_logs",
  "deal_cost_entries",
  "products",
  "product_batches",
  "customers",
  "suppliers",
];

console.log("Before:");
for (const t of watch) console.log(" ", await count(t));

console.log("\nClearing transactional data…");

// Break FKs that block PO / order deletes
try {
  await nullify("product_batches", "purchase_order_id");
} catch (e) {
  console.warn(String(e.message || e));
}
try {
  await nullify("field_visits", "created_order_id");
} catch (e) {
  console.warn(String(e.message || e));
}

const steps = [
  ["payments", "created_at"],
  ["supplier_payments", "created_at"],
  ["credit_notes", "created_at"],
  ["deliveries", "created_at"],
  ["deal_cost_entries", "created_at"],
  ["invoices", "created_at"],
  ["order_items", "id"], // uuid — use not-null id via wipe fallback
  ["orders", "created_at"],
  ["purchase_orders", "created_at"],
  ["inventory_logs", "created_at"],
];

for (const [table, col] of steps) {
  try {
    const deleted = await wipe(table, col === "id" ? "created_at" : col);
    // order_items may not have created_at
    console.log(`  deleted ${table}: ${deleted}`);
  } catch (e) {
    if (table === "order_items") {
      try {
        const deleted = await wipe("order_items", "order_id");
        console.log(`  deleted order_items: ${deleted}`);
      } catch (e2) {
        // Cascaded from orders already
        console.warn(`  ${table}: ${e2.message}`);
      }
    } else if (/deal_cost|credit_notes|inventory_logs/i.test(table) && /does not exist|schema cache/i.test(e.message)) {
      console.warn(`  skip ${table}: missing`);
    } else {
      console.warn(`  ${table}: ${e.message}`);
      // retry after dependents
    }
  }
}

// Ensure order_items / invoices leftovers gone (if FK blocked earlier)
for (const table of ["payments", "supplier_payments", "credit_notes", "deliveries", "invoices", "orders", "purchase_orders", "inventory_logs", "deal_cost_entries"]) {
  try {
    const left = await count(table);
    if (left.count && left.count > 0) {
      const deleted = await wipe(table);
      console.log(`  retry deleted ${table}: ${deleted}`);
    }
  } catch (e) {
    console.warn(`  retry ${table}: ${e.message}`);
  }
}

console.log("\nZeroing inventory quantities (keeping items)…");
const productsZeroed = await zeroProducts();
const batchesZeroed = await zeroBatches();
console.log(`  products updated: ${productsZeroed}`);
console.log(`  batches qty zeroed: ${batchesZeroed}`);

console.log("\nAfter:");
for (const t of watch) console.log(" ", await count(t));

const products = await sb.from("products").select("id, code, name, on_hand, reserved").limit(20);
console.log("\nSample products (qty should be 0):");
for (const p of products.data || []) {
  console.log(`  ${p.code} | ${p.name} | on_hand=${p.on_hand} reserved=${p.reserved}`);
}

console.log("\nDone.");
