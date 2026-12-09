import { companies } from "@/lib/workspace-data";
import { amountInWords, indianFiscalYear } from "@/lib/sales-invoice";
import type { DBPurchaseOrder, DBSupplier } from "@/lib/erp-service";

export type PoDocumentMeta = {
  remark?: string;
  otherReferences?: string;
  paymentTerms?: string;
  deliveryTerms?: string;
  documentName?: string;
  documentKey?: string;
  /** Supplier tax invoice uploaded by Accounts for this item */
  documentType?: "supplier_invoice" | "purchase_order";
  itemName?: string;
  invoiceNumber?: string;
  ewayBillNumber?: string;
  invoiceDate?: string;
  batchNumber?: string;
  invoiceAmount?: number;
  hsnSac?: string;
  /** Supplier GSTIN for Tally PARTYGSTIN (Purchase_9025). */
  supplierGstin?: string;
  /** Supplier address lines for Tally ADDRESS.LIST. */
  supplierAddress?: string | string[];
};

/** Suggest PO reference like GI/PO/55/26-27 */
export function suggestPurchaseOrderNumber(companyId: string, serialHint?: string) {
  const company = companies.find((c) => c.id === companyId);
  const code = (company?.invPrefix || "INV/S").split("/")[0] || "INV";
  const digits = (serialHint || "").replace(/\D/g, "").slice(-2) || String(Date.now()).slice(-2);
  const serial = digits.padStart(2, "0");
  return `${code}/PO/${serial}/${indianFiscalYear()}`;
}

export function parsePoNotes(notes?: string | null): PoDocumentMeta & { text: string } {
  if (!notes?.trim()) return { text: "" };
  try {
    const parsed = JSON.parse(notes) as PoDocumentMeta & { text?: string };
    if (parsed && typeof parsed === "object") {
      return {
        text: String(parsed.text || parsed.remark || ""),
        remark: parsed.remark,
        otherReferences: parsed.otherReferences,
        paymentTerms: parsed.paymentTerms,
        deliveryTerms: parsed.deliveryTerms,
        documentName: parsed.documentName,
        documentKey: parsed.documentKey,
        documentType: parsed.documentType,
        itemName: parsed.itemName,
        invoiceNumber: parsed.invoiceNumber,
        ewayBillNumber: parsed.ewayBillNumber,
        invoiceDate: parsed.invoiceDate,
        batchNumber: parsed.batchNumber,
        invoiceAmount:
          parsed.invoiceAmount !== undefined ? Number(parsed.invoiceAmount) : undefined,
        hsnSac: parsed.hsnSac,
        supplierGstin: parsed.supplierGstin,
        supplierAddress: parsed.supplierAddress,
      };
    }
  } catch {
    // plain text notes
  }
  const docMatch = notes.match(/^\[DOC\]\s*(.+)$/m);
  const invoiceFromText = notes.match(/Invoice\s*No\.?\s*([A-Za-z0-9/.\-]{4,30})/i)?.[1];
  const ewayFromText = notes.match(/e-?Way\s*Bill\s*([0-9]{10,15})/i)?.[1];
  const batchFromText = notes.match(/\bbatch\s+([A-Za-z0-9/.\-_]+)/i)?.[1];
  return {
    text: notes.replace(/^\[DOC\]\s*.+$/m, "").trim(),
    documentName: docMatch?.[1]?.trim(),
    invoiceNumber: invoiceFromText?.trim(),
    ewayBillNumber: ewayFromText?.trim(),
    batchNumber: batchFromText?.trim(),
  };
}

export function encodePoNotes(meta: PoDocumentMeta & { text?: string }) {
  return JSON.stringify({
    text: meta.text || meta.remark || "",
    remark: meta.remark || meta.text || "",
    otherReferences: meta.otherReferences || undefined,
    paymentTerms: meta.paymentTerms || undefined,
    deliveryTerms: meta.deliveryTerms || undefined,
    documentName: meta.documentName || undefined,
    documentKey: meta.documentKey || undefined,
    documentType: meta.documentType || undefined,
    itemName: meta.itemName || undefined,
    invoiceNumber: meta.invoiceNumber || undefined,
    ewayBillNumber: meta.ewayBillNumber || undefined,
    invoiceDate: meta.invoiceDate || undefined,
    batchNumber: meta.batchNumber || undefined,
    invoiceAmount:
      meta.invoiceAmount !== undefined && Number.isFinite(meta.invoiceAmount)
        ? meta.invoiceAmount
        : undefined,
    hsnSac: meta.hsnSac || undefined,
    supplierGstin: meta.supplierGstin || undefined,
    supplierAddress: meta.supplierAddress || undefined,
  });
}

function inr(amount: number) {
  return Number(amount || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatDisplayDate(iso?: string | null) {
  if (!iso) {
    return new Date().toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "2-digit",
    });
  }
  const d = new Date(iso.includes("T") ? iso : `${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "2-digit",
  });
}

function esc(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Tally-style Purchase Order layout matching Purchase Order_55.pdf
 * (Invoice To company, Supplier bill-from, voucher/reference, goods lines).
 */
export function buildPurchaseOrderHtml(po: DBPurchaseOrder, supplier?: DBSupplier) {
  const company = companies.find((c) => c.id === po.company_id);
  const meta = parsePoNotes(po.notes);
  const dated = formatDisplayDate(po.created_at || po.eta);
  const qtyLabel = `${Number(po.quantity).toLocaleString("en-IN", {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  })} ${po.unit}`;
  const amount = Number(po.total_amount || po.total_price || po.quantity * po.unit_price);
  const poId = String(po.id).trim();
  const poIdParts = poId.match(/^([A-Z0-9]+\/PO\/)([^/]+)(\/\d{2}-\d{2})$/i);
  const voucherNo = poIdParts?.[2] || poId.replace(/^PO-/i, "") || poId;
  const reference =
    (poIdParts ? poId : meta.documentName?.replace(/\.pdf$/i, "")) ||
    suggestPurchaseOrderNumber(po.company_id, voucherNo);
  const supplierAddress = (supplier?.address || "")
    .split(/\n|,\s*/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => esc(part))
    .join(",<br/>");
  const supplierState = supplier?.address
    ?.split(/\n|,\s*/)
    .map((part) => part.trim())
    .find((part) => /\b(karnataka|maharashtra|tamil nadu|telangana|andhra pradesh|kerala|gujarat|rajasthan|delhi|uttar pradesh|west bengal|madhya pradesh|odisha|punjab|haryana|bihar|goa)\b/i.test(part))
    ?.replace(/[-\s]*\d{5,6}.*$/, "") || "";
  const supplierStateCode = supplier?.gstin?.slice(0, 2) || "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Purchase Order - ${esc(String(po.id))}</title>
  <style>
    @page { size: A4; margin: 8mm; }
    * { box-sizing: border-box; }
    body { margin: 0; color: #000; font: 11px/1.35 Arial, Helvetica, sans-serif; background: #f4f4f4; }
    .bar { background:#111; color:#fff; padding:10px 14px; display:flex; justify-content:space-between; align-items:center; font-size:12px; }
    .bar button { background:#166534; color:#fff; border:0; padding:8px 14px; font-weight:700; cursor:pointer; }
    .page { width: 194mm; max-width: 100%; margin: 12px auto; background:#fff; border:1px solid #222; }
    table { width:100%; border-collapse:collapse; }
    td, th { vertical-align: top; }
    .br { border-right:1px solid #222; }
    .bb { border-bottom:1px solid #222; }
    .pad { padding:6px 8px; }
    .center { text-align:center; }
    .right { text-align:right; }
    .muted { color:#333; }
    .tiny { font-size:10px; }
    .title { font-size:16px; font-weight:800; letter-spacing:0.06em; text-transform:uppercase; padding:8px; border-bottom:1px solid #222; }
    .co { font-size:14px; font-weight:800; text-transform:uppercase; }
    .label { font-size:10px; color:#333; }
    .val { font-weight:700; }
    .meta td { border:1px solid #bbb; padding:5px 6px; }
    .meta .k { width:22%; font-size:10px; color:#333; }
    .meta .v { width:28%; font-weight:700; }
    .parties { min-height:70mm; }
    .parties > tbody > tr > td { height:70mm; }
    .party-block + .party-block { border-top:1px solid #bbb; margin-top:7px; padding-top:6px; }
    .items th { background:#f2f2f2; font-size:10px; text-transform:uppercase; padding:6px 5px; border:1px solid #222; }
    .items td { padding:6px 5px; border-left:1px solid #bbb; border-right:1px solid #bbb; border-bottom:1px solid #ddd; }
    .items tbody tr.line-item { height:58mm; }
    .items tr.total td { border-top:1px solid #222; border-bottom:1px solid #222; font-weight:800; }
    .signbox { height:58mm; border-left:1px solid #bbb; }
    .computer-generated { text-align:center; margin-top:8px; }
    @media print {
      body { background:#fff; }
      .bar { display:none !important; }
      .page { margin:0 auto; width:194mm; max-width:100%; border:1px solid #222; }
    }
  </style>
</head>
<body>
  <div class="bar">
    <div><strong>Purchase Order</strong> · ${esc(String(po.id))} · Accounts upload · Visible to logistics</div>
    <button type="button" onclick="window.print()">Print / Save as PDF</button>
  </div>

  <div class="page">
    <div class="title center">Purchase Order</div>

    <table class="parties">
      <tr>
        <td class="br bb pad" style="width:52%;">
          <div class="party-block">
            <div class="label">Invoice To</div>
            <div class="co">${esc(company?.name || "Buyer")}</div>
            <div class="muted">${esc(company?.address || "")}</div>
            <div class="muted">PAN No. ${esc(company?.pan || "—")}</div>
            <div class="muted">Mob No: ${esc(company?.phone || "—")}</div>
            <div class="muted">GSTIN/UIN: ${esc(company?.gstin || "—")}</div>
            <div class="muted">State Name: ${esc(company?.state || "—")}, Code: ${esc(company?.stateCode || "—")}</div>
            <div class="muted">E-Mail: ${esc(company?.email || "—")}</div>
          </div>
          <div class="party-block">
            <div class="label">Supplier (Bill from)</div>
            <div class="val" style="font-size:12px;margin-top:2px;">${esc(po.supplier_name)}</div>
            ${supplierAddress ? `<div class="muted">${supplierAddress}</div>` : ""}
            <div class="muted">GSTIN/UIN: ${esc(supplier?.gstin || "—")}</div>
            ${supplierState ? `<div class="muted">State Name: ${esc(supplierState)}${supplierStateCode ? `, Code: ${esc(supplierStateCode)}` : ""}</div>` : ""}
            ${supplier?.phone ? `<div class="muted">Phone: ${esc(supplier.phone)}</div>` : ""}
            ${supplier?.email ? `<div class="muted">E-Mail: ${esc(supplier.email)}</div>` : ""}
          </div>
        </td>
        <td class="bb pad" style="width:48%; padding:0;">
          <table class="meta" style="width:100%;">
            <tr><td class="k">Voucher No.</td><td class="v">${esc(voucherNo)}</td><td class="k">Dated</td><td class="v">${esc(dated)}</td></tr>
            <tr><td class="k">Reference No. &amp; Date.</td><td class="v" colspan="3">${esc(reference)}<br/><span class="tiny">dt. ${esc(dated)}</span></td></tr>
            <tr><td class="k">Mode/Terms of Payment</td><td class="v" colspan="3">${esc(meta.paymentTerms || "")}</td></tr>
            <tr><td class="k">Other References</td><td class="v" colspan="3">${esc(meta.otherReferences || "")}</td></tr>
            <tr><td class="k">Dispatched through</td><td class="v" colspan="3"></td></tr>
            <tr><td class="k">Destination</td><td class="v" colspan="3">${esc(po.warehouse || "")}</td></tr>
            <tr><td class="k">Terms of Delivery</td><td class="v" colspan="3">${esc(meta.deliveryTerms || "")}</td></tr>
          </table>
        </td>
      </tr>
    </table>

    <table class="items">
      <thead>
        <tr>
          <th style="width:36px;">Sl<br/>No.</th>
          <th>Description of Goods</th>
          <th style="width:78px;">HSN/SAC</th>
          <th style="width:88px;">Due on</th>
          <th style="width:100px;" class="right">Quantity</th>
          <th style="width:72px;" class="right">Rate</th>
          <th style="width:40px;">per</th>
          <th style="width:100px;" class="right">Amount</th>
        </tr>
      </thead>
      <tbody>
        <tr class="line-item">
          <td class="center">1</td>
          <td><div class="val">${esc(po.product_name)}</div>${meta.deliveryTerms ? `<div class="tiny" style="font-style:italic;margin:4px 0 0 12px;">${esc(meta.deliveryTerms)}</div>` : ""}</td>
          <td>${esc(meta.hsnSac || "")}</td>
          <td>${esc(formatDisplayDate(po.eta || po.created_at))}</td>
          <td class="right">${esc(qtyLabel)}</td>
          <td class="right">${inr(po.unit_price)}</td>
          <td>${esc(po.unit || "Kg")}</td>
          <td class="right">${inr(amount)}</td>
        </tr>
        <tr class="total">
          <td></td>
          <td>Total</td>
          <td></td>
          <td></td>
          <td class="right">${esc(qtyLabel)}</td>
          <td></td>
          <td></td>
          <td class="right">₹${inr(amount)}</td>
        </tr>
      </tbody>
    </table>

    <div class="pad bb">
      <div class="label">Amount Chargeable (in words) <span style="float:right;">E. &amp; O.E</span></div>
      <div class="val" style="margin-top:3px;">${esc(amountInWords(amount))}</div>
    </div>

    <table>
      <tr>
        <td class="pad" style="width:48%;height:58mm;vertical-align:top;">
          <div class="label">Remarks:</div>
          <div class="muted">${esc(meta.remark || meta.text || "")}</div>
        </td>
        <td class="pad signbox" style="width:52%;vertical-align:top;">
          <div class="right muted">for ${esc(company?.name || "Company")}</div>
          <div class="right val" style="margin-top:42mm;">Authorised Signatory</div>
        </td>
      </tr>
    </table>
  </div>
  <div class="computer-generated tiny muted">This is a Computer Generated Document</div>
</body>
</html>`;
}
