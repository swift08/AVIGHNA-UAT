import type {
  DBInvoice,
  DBOrder,
  DBOrderLineItem,
  DBPayment,
  DBPurchaseOrder,
  DBSupplierPayment,
} from "@/lib/erp-service";
import { parsePoNotes } from "@/lib/purchase-order-doc";
import {
  buildTallyEwayBillDetailsXml,
  emptyEwayBillDetails,
  type EwayBillDetails,
} from "@/lib/eway-bill";

export type TallyExportKind = "purchaseOrders" | "customerOrders" | "receivables" | "payables";

export type TallyGstMode = "igst" | "local";

export interface TallyExportOptions {
  companyName: string;
  /** Seller GSTIN (CMPGSTIN) — from company master / Asian Apex sample. */
  companyGstin?: string | undefined;
  companyState?: string | undefined;
  /** Buyer address lines for BASICBUYERADDRESS.LIST (Purchase_9025 / AAC_S387). */
  companyAddress?: string[] | undefined;
  dateFrom?: string | undefined;
  dateTo?: string | undefined;
  selected: Record<TallyExportKind, boolean>;
  salesLedger: string;
  purchaseLedger: string;
  cashLedger: string;
  bankLedger: string;
  /** GST % applied on Sales/Purchase item invoices (screenshot default 18). */
  gstRatePercent?: number | undefined;
  /** `igst` → Input/Output IGST (interstate); `local` → CGST+SGST. */
  gstMode?: TallyGstMode | undefined;
  roundOffLedger?: string | undefined;
  purchaseOrders: DBPurchaseOrder[];
  customerOrders: DBOrder[];
  invoices: DBInvoice[];
  invoiceLookups?: DBInvoice[] | undefined;
  customerPayments: DBPayment[];
  supplierPayments: DBSupplierPayment[];
}

/** e-Invoice IRP fields as exported by TallyPrime (AAC_S387_26-27.xml). */
export type TallyEinvoiceFields = {
  irn?: string | undefined;
  ackNo?: string | undefined;
  ackDate?: string | undefined;
  /** Signed QR JWT from IRP — not a data:image upload. */
  signedQr?: string | undefined;
  irpSource?: string | undefined;
};

/** Default ledgers matching Ganesh Inc / Asian Apex Item Invoice layout. */
export const TALLY_DEFAULT_SALES_LEDGER = "IGST Sales @ 18%";
export const TALLY_DEFAULT_PURCHASE_LEDGER = "IGST Purchase @ 18%";
export const TALLY_DEFAULT_INPUT_IGST_LEDGER = "Input IGST @ 18%";
export const TALLY_DEFAULT_OUTPUT_IGST_LEDGER = "Output IGST @ 18%";
export const TALLY_DEFAULT_INPUT_CGST_LEDGER = "Input CGST @ 9%";
export const TALLY_DEFAULT_INPUT_SGST_LEDGER = "Input SGST @ 9%";
export const TALLY_DEFAULT_OUTPUT_CGST_LEDGER = "Output CGST @ 9%";
export const TALLY_DEFAULT_OUTPUT_SGST_LEDGER = "Output SGST @ 9%";
export const TALLY_DEFAULT_ROUND_OFF_LEDGER = "Round Off";

/** Masters needed so GST Purchase/Sales vouchers open like the Item Invoice screen. */
export function tallyGstDutyLedgers(args: {
  gstMode?: TallyGstMode | undefined;
  gstRatePercent?: number | undefined;
}): TallyLedgerMaster[] {
  const mode = args.gstMode || "igst";
  const rate = Number(args.gstRatePercent) > 0 ? Number(args.gstRatePercent) : 18;
  const half = rate / 2;
  if (mode === "local") {
    return [
      { name: `Input CGST @ ${half}%`, parent: "Duties & Taxes" },
      { name: `Input SGST @ ${half}%`, parent: "Duties & Taxes" },
      { name: `Output CGST @ ${half}%`, parent: "Duties & Taxes" },
      { name: `Output SGST @ ${half}%`, parent: "Duties & Taxes" },
      { name: TALLY_DEFAULT_ROUND_OFF_LEDGER, parent: "Indirect Expenses" },
    ];
  }
  return [
    { name: `Input IGST @ ${rate}%`, parent: "Duties & Taxes" },
    { name: `Output IGST @ ${rate}%`, parent: "Duties & Taxes" },
    { name: TALLY_DEFAULT_ROUND_OFF_LEDGER, parent: "Indirect Expenses" },
  ];
}

export interface TallyLedgerMaster {
  name: string;
  parent: string;
}

export interface TallyStockItemMaster {
  name: string;
  unit: string;
}

export interface TallyUnitMaster {
  name: string;
  formalName: string;
  decimalPlaces: number;
}

/** Matches Asian Apex native Tally export marker for “Not Applicable”. */
const NA = "&#4; Not Applicable";

const xml = (value: unknown) => {
  const raw = String(value ?? "");
  // Keep Tally's literal &#4; … sentinels — do not turn them into &amp;#4;
  if (raw.startsWith("&#4;")) return raw;
  return raw
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
};

const amount = (value: number) => (Number.isFinite(value) ? value : 0).toFixed(2);
const positiveAmount = (value: number) => Math.abs(Number(value) || 0);
const money = (value: number) => Math.round((Number(value) || 0) * 100) / 100;

type GstSplit = {
  taxable: number;
  gstTotal: number;
  cgst: number;
  sgst: number;
  igst: number;
  /** Party bill total after nearest-rupee round (matches voucher Total). */
  grandTotal: number;
  /** Positive when Round Off is a credit on Purchase / debit on Sales. */
  roundOff: number;
  rate: number;
  mode: TallyGstMode;
};

function gstSplit(taxableRaw: number, ratePercent: number, mode: TallyGstMode): GstSplit {
  const taxable = money(taxableRaw);
  const rate = Number(ratePercent) > 0 ? Number(ratePercent) : 18;
  const gstTotal = money((taxable * rate) / 100);
  const igst = mode === "igst" ? gstTotal : 0;
  const cgst = mode === "local" ? money(gstTotal / 2) : 0;
  const sgst = mode === "local" ? money(gstTotal - cgst) : 0;
  const unrounded = money(taxable + gstTotal);
  // Match Item Invoice screens that show Round Off (-) for paise (e.g. 2,35,558.68 → 2,35,558.00).
  const grandTotal = Math.floor(unrounded + 1e-9);
  const roundOff = money(grandTotal - unrounded);
  return { taxable, gstTotal, cgst, sgst, igst, grandTotal, roundOff, rate, mode };
}

function taxLedgerNames(split: GstSplit): {
  input: Array<{ name: string; value: number }>;
  output: Array<{ name: string; value: number }>;
} {
  if (split.mode === "local") {
    const half = split.rate / 2;
    return {
      input: [
        { name: `Input CGST @ ${half}%`, value: split.cgst },
        { name: `Input SGST @ ${half}%`, value: split.sgst },
      ],
      output: [
        { name: `Output CGST @ ${half}%`, value: split.cgst },
        { name: `Output SGST @ ${half}%`, value: split.sgst },
      ],
    };
  }
  return {
    input: [{ name: `Input IGST @ ${split.rate}%`, value: split.igst }],
    output: [{ name: `Output IGST @ ${split.rate}%`, value: split.igst }],
  };
}

function indent(level: number, line: string): string {
  return `${" ".repeat(level)}${line}`;
}

function lines(level: number, parts: Array<string | false | null | undefined>): string {
  return parts
    .filter((part): part is string => typeof part === "string" && part.length > 0)
    .map((part) =>
      part.includes("\n")
        ? part
            .split("\n")
            .map((row) => (row.trim() ? indent(level, row.replace(/^\s+/, "")) : indent(level, row.trimEnd())))
            .join("\n")
        : indent(level, part),
    )
    .join("\n");
}

function tag(level: number, name: string, value: unknown): string {
  return indent(level, `<${name}>${xml(value)}</${name}>`);
}

function emptyList(level: number, name: string): string {
  return indent(level, `<${name}> </${name}>`);
}

function yn(level: number, name: string, yes: boolean): string {
  return tag(level, name, yes ? "Yes" : "No");
}

function remoteId(type: string, number: string): string {
  const safeType = type.replace(/[^A-Za-z0-9]/g, "");
  const safeNumber = number.replace(/[^A-Za-z0-9/_-]/g, "-");
  return `AVIGHNA-${safeType}-${safeNumber}`;
}

export function buildTallyMastersImportXml(args: {
  companyName: string;
  ledgers: TallyLedgerMaster[];
  stockItems: TallyStockItemMaster[];
  units: TallyUnitMaster[];
}): string {
  const stockGroup =
    args.stockItems.length > 0
      ? [
          indent(4, `<TALLYMESSAGE xmlns:UDF="TallyUDF">`),
          indent(5, `<STOCKGROUP NAME="Primary" Action="Alter">`),
          indent(6, `<NAME.LIST TYPE="String">`),
          tag(7, "NAME", "Primary"),
          indent(6, `</NAME.LIST>`),
          tag(6, "ISADDABLE", "Yes"),
          indent(5, `</STOCKGROUP>`),
          indent(4, `</TALLYMESSAGE>`),
        ].join("\n")
      : "";

  const godown =
    args.stockItems.length > 0
      ? [
          // Root godown first (Tally reserved tree), then Main Location under it.
          indent(4, `<TALLYMESSAGE xmlns:UDF="TallyUDF">`),
          indent(5, `<GODOWN NAME="Primary" Action="Alter">`),
          indent(6, `<NAME.LIST TYPE="String">`),
          tag(7, "NAME", "Primary"),
          indent(6, `</NAME.LIST>`),
          indent(5, `</GODOWN>`),
          indent(4, `</TALLYMESSAGE>`),
          indent(4, `<TALLYMESSAGE xmlns:UDF="TallyUDF">`),
          indent(5, `<GODOWN NAME="Main Location" Action="Alter">`),
          indent(6, `<NAME.LIST TYPE="String">`),
          tag(7, "NAME", "Main Location"),
          indent(6, `</NAME.LIST>`),
          tag(6, "PARENT", "Primary"),
          indent(5, `</GODOWN>`),
          indent(4, `</TALLYMESSAGE>`),
        ].join("\n")
      : "";

  const messages = [
    ...args.units.map((unit) =>
      [
        indent(4, `<TALLYMESSAGE xmlns:UDF="TallyUDF">`),
        indent(5, `<UNIT NAME="${xml(unit.name)}" Action="Alter">`),
        tag(6, "NAME", unit.name),
        tag(6, "ISSIMPLEUNIT", "Yes"),
        // Avoid DUPLICATE ORIGINAL NAME when formal name collides with an existing unit.
        tag(6, "ORIGINALNAME", unit.name),
        tag(6, "DECIMALPLACES", unit.decimalPlaces),
        indent(5, `</UNIT>`),
        indent(4, `</TALLYMESSAGE>`),
      ].join("\n"),
    ),
    stockGroup,
    godown,
    ...args.ledgers.map((ledger) =>
      [
        indent(4, `<TALLYMESSAGE xmlns:UDF="TallyUDF">`),
        indent(5, `<LEDGER NAME="${xml(ledger.name)}" Action="Alter">`),
        indent(6, `<NAME.LIST TYPE="String">`),
        tag(7, "NAME", ledger.name),
        indent(6, `</NAME.LIST>`),
        tag(6, "PARENT", ledger.parent),
        indent(5, `</LEDGER>`),
        indent(4, `</TALLYMESSAGE>`),
      ].join("\n"),
    ),
    ...args.stockItems.map((item) =>
      [
        indent(4, `<TALLYMESSAGE xmlns:UDF="TallyUDF">`),
        indent(5, `<STOCKITEM NAME="${xml(item.name)}" Action="Alter">`),
        indent(6, `<NAME.LIST TYPE="String">`),
        tag(7, "NAME", item.name),
        indent(6, `</NAME.LIST>`),
        tag(6, "PARENT", "Primary"),
        tag(6, "BASEUNITS", item.unit),
        indent(5, `</STOCKITEM>`),
        indent(4, `</TALLYMESSAGE>`),
      ].join("\n"),
    ),
  ]
    .filter(Boolean)
    .join("\n");

  return [
    `<?xml version="1.0"?>`,
    `<ENVELOPE>`,
    indent(1, `<HEADER>`),
    indent(2, `<TALLYREQUEST>Import Data</TALLYREQUEST>`),
    indent(1, `</HEADER>`),
    indent(1, `<BODY>`),
    indent(2, `<IMPORTDATA>`),
    indent(3, `<REQUESTDESC>`),
    indent(4, `<REPORTNAME>All Masters</REPORTNAME>`),
    indent(4, `<STATICVARIABLES>`),
    indent(5, `<SVCURRENTCOMPANY>${xml(args.companyName)}</SVCURRENTCOMPANY>`),
    indent(4, `</STATICVARIABLES>`),
    indent(3, `</REQUESTDESC>`),
    indent(3, `<REQUESTDATA>`),
    messages,
    indent(3, `</REQUESTDATA>`),
    indent(2, `</IMPORTDATA>`),
    indent(1, `</BODY>`),
    `</ENVELOPE>`,
    ``,
  ].join("\n");
}

function inDateRange(
  value: string | null | undefined,
  dateFrom?: string,
  dateTo?: string,
): boolean {
  if (!dateFrom && !dateTo) return true;
  const source = value?.trim() || "";
  const iso = source.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const dmy = source.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  const day = iso
    ? `${iso[1]}-${iso[2]}-${iso[3]}`
    : dmy
      ? `${dmy[3] ?? ""}-${(dmy[2] ?? "").padStart(2, "0")}-${(dmy[1] ?? "").padStart(2, "0")}`
      : (() => {
          const parsed = new Date(source);
          return Number.isNaN(parsed.getTime())
            ? ""
            : `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}-${String(parsed.getDate()).padStart(2, "0")}`;
        })();
  if (!day) return false;
  return (!dateFrom || day >= dateFrom) && (!dateTo || day <= dateTo);
}

function tallyDate(value?: string | null): string {
  if (!value) return new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const iso = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}${iso[2]}${iso[3]}`;
  const dmy = value.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmy) {
    return `${dmy[3] ?? ""}${(dmy[2] ?? "").padStart(2, "0")}${(dmy[1] ?? "").padStart(2, "0")}`;
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? new Date().toISOString().slice(0, 10).replace(/-/g, "")
    : `${parsed.getFullYear()}${String(parsed.getMonth() + 1).padStart(2, "0")}${String(parsed.getDate()).padStart(2, "0")}`;
}

function tallyOrderDate(value: string): string {
  const compact = tallyDate(value);
  if (!/^\d{8}$/.test(compact)) return compact;
  // Format from YYYYmmdd parts only — avoid local/UTC Date shift (was off-by-one in IST).
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ] as const;
  const y = compact.slice(0, 4);
  const m = Number(compact.slice(4, 6));
  const d = compact.slice(6, 8);
  const mon = months[m - 1];
  if (!mon) return compact;
  return `${d}-${mon}-${y}`;
}

/** Tally rejects order lines when ORDERDUEDATE is before the voucher DATE. */
function clampOrderDueDate(voucherDate: string, due?: string | null): string {
  const voucher = tallyDate(voucherDate);
  const dueCompact = tallyDate(due || voucherDate);
  // Prefer same-day-or-later due; if due is earlier, use voucher date.
  return dueCompact >= voucher ? (due && dueCompact >= voucher ? due : voucherDate) : voucherDate;
}

function qtyText(qty: number, unit: string): string {
  return ` ${Number(qty).toFixed(3)} ${unit}`;
}

function commonLedgerFlags(level: number, deemedPositive: boolean, party: boolean): string {
  return lines(level, [
    tag(0, "GSTCLASS", NA),
    tag(0, "GSTOVRDNISTAXONMRPAPPLICABLE", NA),
    yn(0, "ISDEEMEDPOSITIVE", deemedPositive),
    yn(0, "LEDGERFROMITEM", false),
    yn(0, "REMOVEZEROENTRIES", false),
    yn(0, "ISRCMAPPLICABLE", false),
    yn(0, "ISSYSTEM", false),
    yn(0, "ISPARTYLEDGER", party),
    yn(0, "GSTOVERRIDDEN", false),
    yn(0, "ISGSTASSESSABLEVALUEOVERRIDDEN", false),
    yn(0, "STRDISGSTAPPLICABLE", false),
    yn(0, "STRDGSTISPARTYLEDGER", false),
    yn(0, "STRDGSTISDUTYLEDGER", false),
    yn(0, "CONTENTNEGISPOS", false),
    yn(0, "ISLASTDEEMEDPOSITIVE", deemedPositive),
    yn(0, "ISCAPVATTAXALTERED", false),
    yn(0, "ISCAPVATNOTCLAIMED", false),
  ]);
}

function trailingLedgerLists(level: number): string {
  return lines(level, [
    emptyList(0, "SERVICETAXDETAILS.LIST"),
    emptyList(0, "INTERESTCOLLECTION.LIST"),
    emptyList(0, "OLDAUDITENTRIES.LIST"),
    emptyList(0, "ACCOUNTAUDITENTRIES.LIST"),
    emptyList(0, "AUDITENTRIES.LIST"),
    emptyList(0, "INPUTCRALLOCS.LIST"),
    emptyList(0, "DUTYHEADDETAILS.LIST"),
    emptyList(0, "EXCISEDUTYHEADDETAILS.LIST"),
    emptyList(0, "RATEDETAILS.LIST"),
    emptyList(0, "SUMMARYALLOCS.LIST"),
    emptyList(0, "STPYMTDETAILS.LIST"),
    emptyList(0, "EXCISEPAYMENTALLOCATIONS.LIST"),
    emptyList(0, "TAXBILLALLOCATIONS.LIST"),
    emptyList(0, "TAXOBJECTALLOCATIONS.LIST"),
    emptyList(0, "TDSEXPENSEALLOCATIONS.LIST"),
    emptyList(0, "VATSTATUTORYDETAILS.LIST"),
    emptyList(0, "COSTTRACKALLOCATIONS.LIST"),
  ]);
}

function billAllocations(
  level: number,
  billName: string,
  billType: "New Ref" | "Agst Ref",
  value: number,
): string {
  return [
    indent(level, `<BILLALLOCATIONS.LIST>`),
    tag(level + 1, "NAME", billName),
    tag(level + 1, "BILLTYPE", billType),
    yn(level + 1, "TDSDEDUCTEEISSPECIALRATE", false),
    tag(level + 1, "AMOUNT", amount(value)),
    emptyList(level + 1, "INTERESTCOLLECTION.LIST"),
    emptyList(level + 1, "STBILLCATEGORIES.LIST"),
    indent(level, `</BILLALLOCATIONS.LIST>`),
  ].join("\n");
}

function bankAllocations(
  level: number,
  args: {
    date?: string | null | undefined;
    reference?: string | null | undefined;
    partyName?: string | undefined;
    amount: number;
    transactionType: string;
  },
): string {
  return [
    indent(level, `<BANKALLOCATIONS.LIST>`),
    tag(level + 1, "DATE", tallyDate(args.date)),
    tag(level + 1, "INSTRUMENTDATE", tallyDate(args.date)),
    tag(level + 1, "NAME", args.reference || cryptoRandom()),
    tag(level + 1, "TRANSACTIONTYPE", args.transactionType),
    tag(level + 1, "PAYMENTFAVOURING", args.partyName || ""),
    args.transactionType === "Cheque" ? tag(level + 1, "CHEQUECROSSCOMMENT", "A/c Payee") : "",
    tag(level + 1, "UNIQUEREFERENCENUMBER", args.reference || cryptoRandom()),
    tag(level + 1, "STATUS", "No"),
    tag(level + 1, "PAYMENTMODE", "Transacted"),
    tag(level + 1, "BANKPARTYNAME", args.partyName || ""),
    yn(level + 1, "ISCONNECTEDPAYMENT", false),
    yn(level + 1, "ISSPLIT", false),
    yn(level + 1, "ISCONTRACTUSED", false),
    yn(level + 1, "ISACCEPTEDWITHWARNING", false),
    yn(level + 1, "ISTRANSFORCED", false),
    yn(level + 1, "ISBANKPAYMENTSTATUSPENDING", false),
    tag(level + 1, "AMOUNT", amount(args.amount)),
    emptyList(level + 1, "CONTRACTDETAILS.LIST"),
    emptyList(level + 1, "BANKSTATUSINFO.LIST"),
    emptyList(level + 1, "BANKOTHERREFERENCES.LIST"),
    indent(level, `</BANKALLOCATIONS.LIST>`),
  ]
    .filter(Boolean)
    .join("\n");
}

function cryptoRandom(): string {
  return `avighna-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Accounting voucher ledger line (Receipt / Payment) — ALLLEDGERENTRIES.LIST */
function allLedgerEntry(args: {
  name: string;
  value: number;
  deemedPositive: boolean;
  party?: boolean;
  billName?: string;
  billType?: "New Ref" | "Agst Ref";
  bankAllocation?: {
    date?: string | null | undefined;
    reference?: string | null | undefined;
    partyName?: string | undefined;
    amount: number;
    transactionType: string;
  } | undefined;
}): string {
  const level = 6;
  return [
    indent(level, `<ALLLEDGERENTRIES.LIST>`),
    indent(level + 1, `<OLDAUDITENTRYIDS.LIST TYPE="Number">`),
    tag(level + 2, "OLDAUDITENTRYIDS", "-1"),
    indent(level + 1, `</OLDAUDITENTRYIDS.LIST>`),
    tag(level + 1, "APPROPRIATEFOR", NA),
    tag(level + 1, "LEDGERNAME", args.name),
    commonLedgerFlags(level + 1, args.deemedPositive, Boolean(args.party)),
    tag(level + 1, "AMOUNT", amount(args.value)),
    emptyList(level + 1, "SERVICETAXDETAILS.LIST"),
    args.bankAllocation
      ? bankAllocations(level + 1, args.bankAllocation)
      : emptyList(level + 1, "BANKALLOCATIONS.LIST"),
    args.billName
      ? billAllocations(level + 1, args.billName, args.billType || "New Ref", args.value)
      : emptyList(level + 1, "BILLALLOCATIONS.LIST"),
    trailingLedgerLists(level + 1),
    indent(level, `</ALLLEDGERENTRIES.LIST>`),
  ].join("\n");
}

/** Invoice voucher party / tax line — LEDGERENTRIES.LIST (Asian Apex Sales/Purchase format) */
function invoiceLedgerEntry(args: {
  name: string;
  value: number;
  deemedPositive: boolean;
  party?: boolean;
  billName?: string;
  billType?: "New Ref" | "Agst Ref";
}): string {
  const level = 6;
  const amt = amount(args.value);
  return [
    indent(level, `<LEDGERENTRIES.LIST>`),
    indent(level + 1, `<OLDAUDITENTRYIDS.LIST TYPE="Number">`),
    tag(level + 2, "OLDAUDITENTRYIDS", "-1"),
    indent(level + 1, `</OLDAUDITENTRYIDS.LIST>`),
    tag(level + 1, "LEDGERNAME", args.name),
    commonLedgerFlags(level + 1, args.deemedPositive, Boolean(args.party)),
    tag(level + 1, "AMOUNT", amt),
    // Present on Purchase_9025 / AAC_S387 tax & party ledgers.
    tag(level + 1, "VATEXPAMOUNT", amt),
    emptyList(level + 1, "SERVICETAXDETAILS.LIST"),
    emptyList(level + 1, "BANKALLOCATIONS.LIST"),
    args.billName
      ? billAllocations(level + 1, args.billName, args.billType || "New Ref", args.value)
      : emptyList(level + 1, "BILLALLOCATIONS.LIST"),
    trailingLedgerLists(level + 1),
    indent(level, `</LEDGERENTRIES.LIST>`),
  ].join("\n");
}

type XmlInventoryLine = {
  product_name: string;
  quantity: number;
  unit?: string | null | undefined;
  unit_price?: number | null | undefined;
  total_price?: number | null | undefined;
};

function inventoryEntry(args: {
  line: XmlInventoryLine;
  direction: "in" | "out";
  ledgerName: string;
  orderDueDate?: string | null;
  batchNo?: string | null;
  taxableAmount?: number | undefined;
}): string {
  const qty = Math.max(0, Number(args.line.quantity) || 0);
  const unit = args.line.unit || "Kg";
  const total = positiveAmount(
    args.taxableAmount ??
      args.line.total_price ??
      qty * (Number(args.line.unit_price) || 0),
  );
  const rate = qty > 0 ? total / qty : Number(args.line.unit_price) || 0;
  // Purchase (in): ISDEEMEDPOSITIVE Yes + negative AMOUNT (Purchase_9025 / Ganesh Inc).
  // Sales (out): ISDEEMEDPOSITIVE No + positive AMOUNT (AAC_S387).
  const deemedPositive = args.direction === "in";
  const signedTotal = deemedPositive ? -total : total;
  const batchNo = (args.batchNo || "Primary Batch").trim() || "Primary Batch";
  const level = 6;
  const qtyStr = qtyText(qty, unit);

  return [
    indent(level, `<ALLINVENTORYENTRIES.LIST>`),
    indent(level + 1, `<BASICUSERDESCRIPTION.LIST TYPE="String">`),
    tag(level + 2, "BASICUSERDESCRIPTION", `Batch No: ${batchNo}`),
    indent(level + 1, `</BASICUSERDESCRIPTION.LIST>`),
    tag(level + 1, "STOCKITEMNAME", args.line.product_name),
    tag(level + 1, "GSTOVRDNINELIGIBLEITC", "&#4; Applicable"),
    tag(level + 1, "GSTOVRDNISREVCHARGEAPPL", NA),
    tag(level + 1, "GSTOVRDNTAXABILITY", "Taxable"),
    tag(level + 1, "GSTSOURCETYPE", "Ledger"),
    tag(level + 1, "GSTLEDGERSOURCE", args.ledgerName),
    tag(level + 1, "HSNSOURCETYPE", "Stock Item"),
    tag(level + 1, "HSNITEMSOURCE", args.line.product_name),
    tag(level + 1, "GSTOVRDNTYPEOFSUPPLY", "Goods"),
    tag(level + 1, "GSTRATEINFERAPPLICABILITY", "As per Masters/Company"),
    tag(level + 1, "GSTHSNINFERAPPLICABILITY", "As per Masters/Company"),
    tag(level + 1, "GSTOVRDNISTAXONMRPAPPLICABLE", NA),
    yn(level + 1, "ISDEEMEDPOSITIVE", deemedPositive),
    yn(level + 1, "ISRCMAPPLICABLE", false),
    yn(level + 1, "ISGSTASSESSABLEVALUEOVERRIDDEN", false),
    yn(level + 1, "STRDISGSTAPPLICABLE", false),
    yn(level + 1, "CONTENTNEGISPOS", false),
    yn(level + 1, "ISLASTDEEMEDPOSITIVE", deemedPositive),
    yn(level + 1, "ISAUTONEGATE", false),
    yn(level + 1, "ISCUSTOMSCLEARANCE", false),
    yn(level + 1, "ISTRACKCOMPONENT", false),
    yn(level + 1, "ISTRACKPRODUCTION", false),
    yn(level + 1, "ISPRIMARYITEM", false),
    yn(level + 1, "ISSCRAP", false),
    tag(level + 1, "RATE", `${amount(rate)}/${unit}`),
    tag(level + 1, "AMOUNT", amount(signedTotal)),
    tag(level + 1, "ACTUALQTY", qtyStr),
    tag(level + 1, "BILLEDQTY", qtyStr),
    args.orderDueDate ? tag(level + 1, "ORDERDUEDATE", tallyOrderDate(args.orderDueDate)) : "",
    indent(level + 1, `<BATCHALLOCATIONS.LIST>`),
    tag(level + 2, "GODOWNNAME", "Main Location"),
    tag(level + 2, "BATCHNAME", batchNo),
    tag(level + 2, "INDENTNO", NA),
    tag(level + 2, "ORDERNO", NA),
    tag(level + 2, "TRACKINGNUMBER", NA),
    yn(level + 2, "DYNAMICCSTISCLEARED", false),
    tag(level + 2, "AMOUNT", amount(signedTotal)),
    tag(level + 2, "ACTUALQTY", qtyStr),
    tag(level + 2, "BILLEDQTY", qtyStr),
    emptyList(level + 2, "ADDITIONALDETAILS.LIST"),
    emptyList(level + 2, "VOUCHERCOMPONENTLIST.LIST"),
    indent(level + 1, `</BATCHALLOCATIONS.LIST>`),
    indent(level + 1, `<ACCOUNTINGALLOCATIONS.LIST>`),
    indent(level + 2, `<OLDAUDITENTRYIDS.LIST TYPE="Number">`),
    tag(level + 3, "OLDAUDITENTRYIDS", "-1"),
    indent(level + 2, `</OLDAUDITENTRYIDS.LIST>`),
    tag(level + 2, "LEDGERNAME", args.ledgerName),
    commonLedgerFlags(level + 2, deemedPositive, false),
    tag(level + 2, "AMOUNT", amount(signedTotal)),
    emptyList(level + 2, "SERVICETAXDETAILS.LIST"),
    emptyList(level + 2, "BANKALLOCATIONS.LIST"),
    emptyList(level + 2, "BILLALLOCATIONS.LIST"),
    trailingLedgerLists(level + 2),
    indent(level + 1, `</ACCOUNTINGALLOCATIONS.LIST>`),
    emptyList(level + 1, "RATEDETAILS.LIST"),
    indent(level, `</ALLINVENTORYENTRIES.LIST>`),
  ]
    .filter(Boolean)
    .join("\n");
}

/** Slim inventory line for Purchase Order / Sales Order */
function orderInventoryEntry(
  line: XmlInventoryLine,
  direction: "in" | "out",
  orderDueDate?: string | null,
): string {
  const qty = Math.max(0, Number(line.quantity) || 0);
  const unit = line.unit || "Kgs";
  const total = positiveAmount(line.total_price ?? qty * (Number(line.unit_price) || 0));
  const rate = qty > 0 ? total / qty : Number(line.unit_price) || 0;
  const level = 6;
  return [
    indent(level, `<ALLINVENTORYENTRIES.LIST>`),
    tag(level + 1, "STOCKITEMNAME", line.product_name),
    yn(level + 1, "ISDEEMEDPOSITIVE", direction === "in"),
    tag(level + 1, "RATE", `${amount(rate)}/${unit}`),
    tag(level + 1, "AMOUNT", amount(total)),
    tag(level + 1, "ACTUALQTY", qtyText(qty, unit)),
    tag(level + 1, "BILLEDQTY", qtyText(qty, unit)),
    orderDueDate ? tag(level + 1, "ORDERDUEDATE", tallyOrderDate(orderDueDate)) : "",
    indent(level, `</ALLINVENTORYENTRIES.LIST>`),
  ]
    .filter(Boolean)
    .join("\n");
}

function tallyAckDateTime(ackDate?: string | null): { ackDate: string; ackStamp: string } | null {
  if (!ackDate) return null;
  const day = tallyDate(ackDate);
  if (!/^\d{8}$/.test(day)) return null;
  // Sample: IRNACKUPDATEDATETIME=20261209114800000
  const timeMatch = String(ackDate).match(/(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  const hh = timeMatch ? timeMatch[1]!.padStart(2, "0") : "00";
  const mm = timeMatch ? timeMatch[2]!.padStart(2, "0") : "00";
  const ss = timeMatch?.[3] ? timeMatch[3].padStart(2, "0") : "00";
  return { ackDate: day, ackStamp: `${day}${hh}${mm}${ss}000` };
}

/** Prefer IRP JWT for IRNQRCODE; skip uploaded data:image payloads. */
function tallyIrnQrPayload(raw?: string | null): string {
  const s = String(raw || "").trim();
  if (!s || s.startsWith("data:image/")) return "";
  if (s.startsWith("eyJ") || s.length > 80) return s;
  return "";
}

function stringList(level: number, listTag: string, itemTag: string, values?: string[]): string {
  const rows = (values || []).map((v) => v.trim()).filter(Boolean);
  if (!rows.length) return "";
  return [
    indent(level, `<${listTag} TYPE="String">`),
    ...rows.map((v) => tag(level + 1, itemTag, v)),
    indent(level, `</${listTag}>`),
  ].join("\n");
}

function voucherShell(args: {
  type: string;
  id: string;
  date?: string | null | undefined;
  reference?: string | undefined;
  party?: string | undefined;
  narration?: string | undefined;
  view: "Accounting Voucher View" | "Invoice Voucher View";
  contents: string;
  companyName?: string | undefined;
  companyGstin?: string | undefined;
  companyState?: string | undefined;
  companyAddress?: string[] | undefined;
  partyGstin?: string | undefined;
  partyAddress?: string[] | undefined;
  placeOfSupply?: string | undefined;
  einvoice?: TallyEinvoiceFields | undefined;
  /** When true, emit empty EWAYBILLDETAILS.LIST if contents did not already include one. */
  ensureEwayList?: boolean | undefined;
}): string {
  const number = args.id || args.reference || "Exported";
  const date = tallyDate(args.date);
  const rid = remoteId(args.type, number);
  const isInvoice = args.view === "Invoice Voucher View";
  const state = args.companyState || "Karnataka";
  const buyerName = (args.companyName || "").trim();
  const einv = args.einvoice || {};
  const irn = String(einv.irn || "").trim();
  const ackNo = String(einv.ackNo || "").trim();
  const qr = tallyIrnQrPayload(einv.signedQr);
  const ackMeta = tallyAckDateTime(einv.ackDate);
  const hasEinvoice = Boolean(irn || ackNo || qr);
  const contentsHasEway = /<EWAYBILLDETAILS\.LIST>/i.test(args.contents);

  return [
    indent(4, `<TALLYMESSAGE xmlns:UDF="TallyUDF">`),
    indent(
      5,
      `<VOUCHER REMOTEID="${xml(rid)}" VCHTYPE="${xml(args.type)}" ACTION="Create" OBJVIEW="${xml(args.view)}">`,
    ),
    // Purchase_9025 / AAC_S387: party ADDRESS then buyer BASICBUYERADDRESS before audit ids.
    isInvoice ? stringList(6, "ADDRESS.LIST", "ADDRESS", args.partyAddress) : "",
    isInvoice
      ? stringList(6, "BASICBUYERADDRESS.LIST", "BASICBUYERADDRESS", args.companyAddress)
      : "",
    indent(6, `<OLDAUDITENTRYIDS.LIST TYPE="Number">`),
    tag(7, "OLDAUDITENTRYIDS", "-1"),
    indent(6, `</OLDAUDITENTRYIDS.LIST>`),
    tag(6, "DATE", date),
    args.reference ? tag(6, "REFERENCEDATE", date) : "",
    ackMeta ? tag(6, "IRNACKDATE", ackMeta.ackDate) : "",
    tag(6, "VCHSTATUSDATE", date),
    tag(6, "GUID", rid),
    tag(6, "GSTREGISTRATIONTYPE", "Regular"),
    tag(6, "VATDEALERTYPE", "Regular"),
    tag(6, "STATENAME", state),
    args.narration ? tag(6, "NARRATION", args.narration) : "",
    tag(6, "ENTEREDBY", "Avighna One"),
    tag(6, "COUNTRYOFRESIDENCE", "India"),
    args.partyGstin ? tag(6, "PARTYGSTIN", args.partyGstin) : "",
    args.placeOfSupply || state ? tag(6, "PLACEOFSUPPLY", args.placeOfSupply || state) : "",
    tag(6, "VOUCHERTYPENAME", args.type),
    args.party ? tag(6, "PARTYNAME", args.party) : "",
    args.companyGstin
      ? indent(
          6,
          `<GSTREGISTRATION TAXTYPE="GST" TAXREGISTRATION="${xml(args.companyGstin)}">${xml(state)} Registration</GSTREGISTRATION>`,
        )
      : "",
    args.companyGstin ? tag(6, "CMPGSTIN", args.companyGstin) : "",
    args.party ? tag(6, "PARTYLEDGERNAME", args.party) : "",
    tag(6, "VOUCHERNUMBER", number),
    // Sample XMLs set BASICBUYERNAME to the importing company, not the party.
    buyerName || args.party ? tag(6, "BASICBUYERNAME", buyerName || args.party || "") : "",
    tag(6, "CMPGSTREGISTRATIONTYPE", "Regular"),
    args.reference ? tag(6, "REFERENCE", args.reference) : "",
    args.party ? tag(6, "PARTYMAILINGNAME", args.party) : "",
    args.companyGstin && isInvoice ? tag(6, "CONSIGNEEGSTIN", args.companyGstin) : "",
    buyerName && isInvoice ? tag(6, "CONSIGNEEMAILINGNAME", buyerName) : "",
    isInvoice ? tag(6, "CONSIGNEESTATENAME", state) : "",
    isInvoice ? tag(6, "CONSIGNEECOUNTRYNAME", "India") : "",
    irn ? tag(6, "IRN", irn) : "",
    tag(6, "CMPGSTSTATE", state),
    qr ? tag(6, "IRNQRCODE", qr) : "",
    ackNo ? tag(6, "IRNACKNO", ackNo) : "",
    hasEinvoice ? tag(6, "IRNIRPSOURCE", einv.irpSource || "NIC1") : "",
    args.party ? tag(6, "BASICBASEPARTYNAME", args.party) : "",
    tag(6, "NUMBERINGSTYLE", isInvoice ? "Automatic (Manual Override)" : "Auto Retain"),
    tag(6, "CSTFORMISSUETYPE", NA),
    tag(6, "CSTFORMRECVTYPE", NA),
    tag(6, "FBTPAYMENTTYPE", "Default"),
    tag(6, "PERSISTEDVIEW", args.view),
    tag(6, "VCHSTATUSTAXADJUSTMENT", "Default"),
    tag(6, "VCHSTATUSVOUCHERTYPE", args.type),
    args.companyGstin ? tag(6, "VCHSTATUSTAXUNIT", `${state} Registration`) : "",
    tag(6, "VCHGSTCLASS", NA),
    tag(6, "VCHENTRYMODE", isInvoice ? "Item Invoice" : "As Voucher"),
    yn(6, "DIFFACTUALQTY", false),
    yn(6, "ISMSTFROMSYNC", false),
    yn(6, "ISDELETED", false),
    yn(6, "ISSECURITYONWHENENTERED", false),
    yn(6, "ASORIGINAL", false),
    yn(6, "AUDITED", false),
    yn(6, "ISCOMMONPARTY", false),
    yn(6, "FORJOBCOSTING", false),
    yn(6, "ISOPTIONAL", false),
    tag(6, "EFFECTIVEDATE", date),
    yn(6, "USEFOREXCISE", false),
    yn(6, "ISFORJOBWORKIN", false),
    yn(6, "ALLOWCONSUMPTION", false),
    yn(6, "USEFORINTEREST", false),
    yn(6, "USEFORGAINLOSS", false),
    yn(6, "USEFORGODOWNTRANSFER", false),
    yn(6, "USEFORCOMPOUND", false),
    yn(6, "USEFORSERVICETAX", false),
    yn(6, "ISREVERSECHARGEAPPLICABLE", false),
    yn(6, "ISDELETEDRETAINED", false),
    yn(6, "ISONHOLD", false),
    yn(6, "ISBOENOTAPPLICABLE", false),
    yn(6, "ISEXCISEVOUCHER", false),
    yn(6, "EXCISETAXOVERRIDE", false),
    yn(6, "USEFORTAXUNITTRANSFER", false),
    yn(6, "ISEXCISEMANUFACTURERON", false),
    yn(6, "ISBLANKCHEQUE", false),
    yn(6, "ISVOID", false),
    yn(6, "IRNJSONEXPORTED", false),
    yn(6, "IRNCANCELLED", false),
    yn(6, "RESETIRNQRCODE", false),
    ackMeta ? tag(6, "IRNACKUPDATEDATETIME", ackMeta.ackStamp) : "",
    yn(6, "ISINVOICE", isInvoice),
    tag(6, "OBJVIEW", args.view),
    args.contents,
    !contentsHasEway && (args.ensureEwayList || hasEinvoice)
      ? emptyList(6, "EWAYBILLDETAILS.LIST")
      : "",
    emptyList(6, "CONTRITRANS.LIST"),
    emptyList(6, "EWAYBILLERRORLIST.LIST"),
    emptyList(6, "IRNERRORLIST.LIST"),
    emptyList(6, "INVOICEDELNOTES.LIST"),
    emptyList(6, "INVOICEORDERLIST.LIST"),
    emptyList(6, "INVOICEINDENTLIST.LIST"),
    emptyList(6, "ATTENDANCEENTRIES.LIST"),
    emptyList(6, "ORIGINVOICEDETAILS.LIST"),
    emptyList(6, "INVOICEEXPORTLIST.LIST"),
    indent(5, `</VOUCHER>`),
    indent(4, `</TALLYMESSAGE>`),
  ]
    .filter(Boolean)
    .join("\n");
}

function bankTransactionType(method: string): string {
  if (/cheque/i.test(method)) return "Cheque";
  if (/cash/i.test(method)) return "";
  return "Others";
}

function orderLines(order: DBOrder): DBOrderLineItem[] {
  if (order.line_items?.length) return order.line_items;
  const match = order.items_summary?.trim().match(/^(.+?)\s*·\s*([\d.]+)\s*(.*?)(?:\s*·|$)/);
  if (!match) return [];
  return [
    {
      product_name: match[1]!.trim(),
      quantity: Number(match[2]) || 0,
      unit: match[3]?.trim() || "Kgs",
      unit_price: Number(order.subtotal) / Math.max(Number(match[2]) || 1, 1),
      total_price: Number(order.total_amount) || Number(order.subtotal) || 0,
    },
  ];
}

function wrapEnvelope(companyName: string, body: string): string {
  return [
    `<?xml version="1.0"?>`,
    `<ENVELOPE>`,
    indent(1, `<HEADER>`),
    indent(2, `<TALLYREQUEST>Import Data</TALLYREQUEST>`),
    indent(1, `</HEADER>`),
    indent(1, `<BODY>`),
    indent(2, `<IMPORTDATA>`),
    indent(3, `<REQUESTDESC>`),
    indent(4, `<REPORTNAME>Vouchers</REPORTNAME>`),
    indent(4, `<STATICVARIABLES>`),
    indent(5, `<SVCURRENTCOMPANY>${xml(companyName)}</SVCURRENTCOMPANY>`),
    indent(4, `</STATICVARIABLES>`),
    indent(3, `</REQUESTDESC>`),
    indent(3, `<REQUESTDATA>`),
    body,
    indent(3, `</REQUESTDATA>`),
    indent(2, `</IMPORTDATA>`),
    indent(1, `</BODY>`),
    `</ENVELOPE>`,
    ``,
  ].join("\n");
}

export function buildTallyImportXml(options: TallyExportOptions): {
  xml: string;
  voucherCount: number;
  skippedOrderCount: number;
} {
  const vouchers: string[] = [];
  let skippedOrderCount = 0;
  const { selected } = options;
  const ordersById = new Map(options.customerOrders.map((order) => [order.id, order]));

  if (selected.purchaseOrders) {
    for (const po of options.purchaseOrders) {
      if (!inDateRange(po.created_at, options.dateFrom, options.dateTo)) continue;
      if (po.status === "Rejected" || !(Number(po.quantity) > 0)) continue;
      vouchers.push(
        voucherShell({
          type: "Purchase Order",
          id: po.id,
          date: po.created_at,
          reference: po.id,
          party: po.supplier_name,
          narration: `Supplier purchase order ${po.id}`,
          view: "Invoice Voucher View",
          contents: orderInventoryEntry(
            {
              product_name: po.product_name,
              quantity: Number(po.quantity) || 0,
              unit: po.unit || "Kgs",
              unit_price: Number(po.unit_price) || 0,
              total_price: Number(po.total_amount) || 0,
            },
            "in",
            clampOrderDueDate(po.created_at, po.eta || po.created_at),
          ),
        }),
      );
    }
  }

  if (selected.customerOrders) {
    for (const order of options.customerOrders) {
      if (!inDateRange(order.created_at, options.dateFrom, options.dateTo)) continue;
      const lineItems = orderLines(order).filter(
        (line) => line.product_name && Number(line.quantity) > 0,
      );
      if (!lineItems.length) {
        skippedOrderCount++;
        continue;
      }
      const due = clampOrderDueDate(
        order.created_at,
        order.expected_delivery || order.created_at,
      );
      vouchers.push(
        voucherShell({
          type: "Sales Order",
          id: order.id,
          date: order.created_at,
          reference: order.customer_po_number || order.id,
          party: order.customer_name,
          narration: `Customer order ${order.id}${order.customer_po_number ? ` · Customer PO ${order.customer_po_number}` : ""}`,
          view: "Invoice Voucher View",
          contents: lineItems.map((line) => orderInventoryEntry(line, "out", due)).join("\n"),
        }),
      );
    }
  }

  const gstRate = Number(options.gstRatePercent) > 0 ? Number(options.gstRatePercent) : 18;
  const gstMode: TallyGstMode = options.gstMode === "local" ? "local" : "igst";
  const roundOffLedger = options.roundOffLedger || TALLY_DEFAULT_ROUND_OFF_LEDGER;

  if (selected.receivables) {
    const invoiceLookup = new Map(
      (options.invoiceLookups || options.invoices).map((invoice) => [invoice.id, invoice]),
    );
    for (const invoice of options.invoices) {
      if (!inDateRange(invoice.created_at, options.dateFrom, options.dateTo)) continue;
      const taxable = positiveAmount(invoice.amount);
      if (!taxable) continue;
      const number = invoice.id;
      const linkedOrder = ordersById.get(invoice.order_id);
      const lineItems = linkedOrder
        ? orderLines(linkedOrder).filter((line) => line.product_name && Number(line.quantity) > 0)
        : [];
      const split = gstSplit(taxable, gstRate, gstMode);
      const taxLines = taxLedgerNames(split).output;

      const inventory =
        lineItems.length > 0
          ? lineItems
              .map((line) =>
                inventoryEntry({
                  line,
                  direction: "out",
                  ledgerName: options.salesLedger,
                  batchNo: "Primary Batch",
                }),
              )
              .join("\n")
          : inventoryEntry({
              line: {
                product_name: "Sales Item",
                quantity: 1,
                unit: "Kg",
                unit_price: split.taxable,
                total_price: split.taxable,
              },
              direction: "out",
              ledgerName: options.salesLedger,
              taxableAmount: split.taxable,
            });

      const ewayFromInvoice = (invoice.eway_details || null) as Partial<EwayBillDetails> | null;
      const ewayDetails = emptyEwayBillDetails({
        ...ewayFromInvoice,
        billNumber:
          ewayFromInvoice?.billNumber ||
          invoice.eway_bill_no ||
          "",
      });
      const ewayXml = buildTallyEwayBillDetailsXml(ewayDetails);
      const partyGstin =
        typeof ewayFromInvoice?.toGstin === "string" ? ewayFromInvoice.toGstin : undefined;
      const signedQr =
        ewayDetails.signedQrPayload || ewayDetails.qrPayload || undefined;

      vouchers.push(
        voucherShell({
          type: "Sales",
          id: number,
          date: invoice.created_at,
          reference: number,
          party: invoice.customer_name,
          narration: `Receivable invoice ${number} · order ${invoice.order_id}`,
          view: "Invoice Voucher View",
          companyName: options.companyName,
          companyGstin: options.companyGstin,
          companyState: options.companyState,
          companyAddress: options.companyAddress,
          partyGstin,
          placeOfSupply: options.companyState || "Karnataka",
          ensureEwayList: true,
          einvoice: {
            irn: ewayDetails.irn || undefined,
            ackNo: ewayDetails.ackNo || undefined,
            ackDate: ewayDetails.ackDate || invoice.created_at,
            signedQr,
            irpSource: "NIC1",
          },
          contents: [
            inventory,
            invoiceLedgerEntry({
              name: invoice.customer_name,
              value: -split.grandTotal,
              deemedPositive: true,
              party: true,
              billName: number,
            }),
            ...taxLines.map((tax) =>
              invoiceLedgerEntry({
                name: tax.name,
                value: tax.value,
                deemedPositive: false,
              }),
            ),
            split.roundOff !== 0
              ? invoiceLedgerEntry({
                  name: roundOffLedger,
                  value: split.roundOff,
                  deemedPositive: false,
                })
              : "",
            ewayXml,
          ]
            .filter(Boolean)
            .join("\n"),
        }),
      );
    }

    for (const payment of options.customerPayments) {
      if (!inDateRange(payment.created_at, options.dateFrom, options.dateTo)) continue;
      const invoice = invoiceLookup.get(payment.invoice_id);
      const paid = positiveAmount(payment.amount);
      if (!invoice || !paid) continue;
      const reference = payment.reference_number || payment.id || `${invoice.id}-PAY`;
      const paymentAccount = /cash/i.test(payment.payment_method)
        ? options.cashLedger
        : options.bankLedger;
      const transactionType = bankTransactionType(payment.payment_method);
      vouchers.push(
        voucherShell({
          type: "Receipt",
          id: reference,
          date: payment.created_at,
          reference,
          party: invoice.customer_name,
          narration:
            payment.notes ||
            `Receipt for invoice ${invoice.id} · ${payment.payment_method}${payment.reference_number ? ` · ${payment.reference_number}` : ""}`,
          view: "Accounting Voucher View",
          contents: [
            allLedgerEntry({
              name: invoice.customer_name,
              value: paid,
              deemedPositive: false,
              party: true,
              billName: invoice.id,
              billType: "Agst Ref",
            }),
            allLedgerEntry({
              name: paymentAccount,
              value: -paid,
              deemedPositive: true,
              party: true,
              bankAllocation: transactionType
                ? {
                    date: payment.created_at,
                    reference,
                    partyName: invoice.customer_name,
                    amount: paid,
                    transactionType,
                  }
                : undefined,
            }),
          ].join("\n"),
        }),
      );
    }
  }

  if (selected.payables) {
    const paymentsByPo = new Map<string, DBSupplierPayment[]>();
    for (const payment of options.supplierPayments) {
      const list = paymentsByPo.get(payment.purchase_order_id) || [];
      list.push(payment);
      paymentsByPo.set(payment.purchase_order_id, list);
    }
    const purchaseOrderLookup = new Map(options.purchaseOrders.map((po) => [po.id, po]));

    for (const po of options.purchaseOrders) {
      const received = Math.max(0, Number(po.received_quantity) || 0);
      if (!received || po.status === "Rejected") continue;
      const notes = parsePoNotes(po.notes);
      const invoiceDate = notes.invoiceDate || po.created_at;
      if (!inDateRange(invoiceDate, options.dateFrom, options.dateTo)) continue;
      const taxable = positiveAmount(
        notes.invoiceAmount ?? received * (Number(po.unit_price) || 0),
      );
      if (!taxable) continue;
      const invoiceNumber = notes.invoiceNumber || `PI-${po.id}`;
      const split = gstSplit(taxable, gstRate, gstMode);
      const taxLines = taxLedgerNames(split).input;
      const batchNo = notes.batchNumber?.trim() || `BATCH-${invoiceNumber}`;
      const supplierGstin =
        typeof (notes as { supplierGstin?: string }).supplierGstin === "string"
          ? String((notes as { supplierGstin?: string }).supplierGstin).trim()
          : "";
      const supplierAddressRaw = (notes as { supplierAddress?: string | string[] }).supplierAddress;
      const supplierAddress = Array.isArray(supplierAddressRaw)
        ? supplierAddressRaw.map(String)
        : typeof supplierAddressRaw === "string"
          ? supplierAddressRaw.split(/\n+/).map((line) => line.trim()).filter(Boolean)
          : undefined;

      vouchers.push(
        voucherShell({
          type: "Purchase",
          id: invoiceNumber,
          date: invoiceDate,
          reference: invoiceNumber,
          party: po.supplier_name,
          // Match Ganesh Inc Purchase screen — leave blank unless notes.text is set.
          narration: notes.text || undefined,
          view: "Invoice Voucher View",
          companyName: options.companyName,
          companyGstin: options.companyGstin,
          companyState: options.companyState,
          companyAddress: options.companyAddress,
          partyGstin: supplierGstin || undefined,
          partyAddress: supplierAddress,
          ensureEwayList: true,
          contents: [
            inventoryEntry({
              line: {
                product_name: po.product_name,
                quantity: received,
                unit: po.unit || "Kg",
                unit_price: Number(po.unit_price) || 0,
                total_price: split.taxable,
              },
              direction: "in",
              ledgerName: options.purchaseLedger,
              batchNo,
              taxableAmount: split.taxable,
            }),
            // Party Cr = grand total (taxable + IGST ± Round Off) — same layout as Ganesh Inc Purchase.
            invoiceLedgerEntry({
              name: po.supplier_name,
              value: split.grandTotal,
              deemedPositive: false,
              party: true,
              billName: invoiceNumber,
            }),
            ...taxLines.map((tax) =>
              invoiceLedgerEntry({
                name: tax.name,
                value: -tax.value,
                deemedPositive: true,
              }),
            ),
            split.roundOff !== 0
              ? invoiceLedgerEntry({
                  name: roundOffLedger,
                  // Purchase screen shows Round Off (-) when total rounds down → credit Round Off.
                  value: split.roundOff < 0 ? Math.abs(split.roundOff) : -split.roundOff,
                  deemedPositive: split.roundOff > 0,
                })
              : "",
          ]
            .filter(Boolean)
            .join("\n"),
        }),
      );
    }

    for (const payment of options.supplierPayments) {
      const po = purchaseOrderLookup.get(payment.purchase_order_id);
      const paymentDate = payment.paid_date || payment.created_at;
      if (!po || !inDateRange(paymentDate, options.dateFrom, options.dateTo)) continue;
      const notes = parsePoNotes(po.notes);
      const paid = positiveAmount(payment.amount);
      if (!paid) continue;
      const reference = payment.reference_number || payment.id || `${po.id}-PAY`;
      const paymentAccount = /cash/i.test(payment.payment_method)
        ? options.cashLedger
        : options.bankLedger;
      const transactionType = bankTransactionType(payment.payment_method);
      const invoiceReference = notes.invoiceNumber || po.id;
      vouchers.push(
        voucherShell({
          type: "Payment",
          id: reference,
          date: paymentDate || notes.invoiceDate || po.created_at,
          reference,
          party: po.supplier_name,
          narration:
            payment.notes ||
            `Payment for supplier invoice ${invoiceReference} · ${payment.payment_method}${payment.reference_number ? ` · ${payment.reference_number}` : ""}`,
          view: "Accounting Voucher View",
          contents: [
            allLedgerEntry({
              name: po.supplier_name,
              value: -paid,
              deemedPositive: true,
              party: true,
              billName: invoiceReference,
              billType: "Agst Ref",
            }),
            allLedgerEntry({
              name: paymentAccount,
              value: paid,
              deemedPositive: false,
              party: true,
              bankAllocation: transactionType
                ? {
                    date: paymentDate,
                    reference,
                    partyName: payment.paid_to || po.supplier_name,
                    amount: paid,
                    transactionType,
                  }
                : undefined,
            }),
          ].join("\n"),
        }),
      );
    }

    for (const po of options.purchaseOrders) {
      const recorded = paymentsByPo.get(po.id) || [];
      if (recorded.length || !(Number(po.paid_amount) > 0)) continue;
      const notes = parsePoNotes(po.notes);
      const paymentDate = notes.invoiceDate || po.created_at;
      if (!inDateRange(paymentDate, options.dateFrom, options.dateTo)) continue;
      const paid = positiveAmount(po.paid_amount || 0);
      const invoiceReference = notes.invoiceNumber || po.id;
      const reference = `${po.id}-PAY`;
      vouchers.push(
        voucherShell({
          type: "Payment",
          id: reference,
          date: paymentDate,
          reference,
          party: po.supplier_name,
          narration: `Payment for supplier invoice ${invoiceReference} · Bank Transfer`,
          view: "Accounting Voucher View",
          contents: [
            allLedgerEntry({
              name: po.supplier_name,
              value: -paid,
              deemedPositive: true,
              party: true,
              billName: invoiceReference,
              billType: "Agst Ref",
            }),
            allLedgerEntry({
              name: options.bankLedger,
              value: paid,
              deemedPositive: false,
              party: true,
              bankAllocation: {
                date: paymentDate,
                partyName: po.supplier_name,
                amount: paid,
                transactionType: "Others",
              },
            }),
          ].join("\n"),
        }),
      );
    }
  }

  return {
    xml: wrapEnvelope(options.companyName, vouchers.join("\n")),
    voucherCount: vouchers.length,
    skippedOrderCount,
  };
}
