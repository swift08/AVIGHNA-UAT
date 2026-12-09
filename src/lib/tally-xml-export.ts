import type {
  DBInvoice,
  DBOrder,
  DBOrderLineItem,
  DBPayment,
  DBPurchaseOrder,
  DBSupplierPayment,
} from "@/lib/erp-service";
import { parsePoNotes } from "@/lib/purchase-order-doc";

export type TallyExportKind = "purchaseOrders" | "customerOrders" | "receivables" | "payables";

export interface TallyExportOptions {
  companyName: string;
  dateFrom?: string | undefined;
  dateTo?: string | undefined;
  selected: Record<TallyExportKind, boolean>;
  salesLedger: string;
  purchaseLedger: string;
  cashLedger: string;
  bankLedger: string;
  purchaseOrders: DBPurchaseOrder[];
  customerOrders: DBOrder[];
  invoices: DBInvoice[];
  invoiceLookups?: DBInvoice[] | undefined;
  customerPayments: DBPayment[];
  supplierPayments: DBSupplierPayment[];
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

const xml = (value: unknown) =>
  String(value ?? "")
    // This range strips XML 1.0-illegal control characters before escaping values.
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

const amount = (value: number) => (Number.isFinite(value) ? value : 0).toFixed(2);
const positiveAmount = (value: number) => Math.abs(Number(value) || 0);

export function buildTallyMastersImportXml(args: {
  companyName: string;
  ledgers: TallyLedgerMaster[];
  stockItems: TallyStockItemMaster[];
  units: TallyUnitMaster[];
}): string {
  const messages = [
    ...args.units.map(
      (unit) =>
        `<TALLYMESSAGE xmlns:UDF="TallyUDF"><UNIT Action="Create">${detailTag("NAME", unit.name)}${detailTag("ISSIMPLEUNIT", "Yes")}${detailTag("ORIGINALNAME", unit.formalName)}${detailTag("DECIMALPLACES", unit.decimalPlaces)}</UNIT></TALLYMESSAGE>`,
    ),
    ...args.ledgers.map(
      (ledger) =>
        `<TALLYMESSAGE xmlns:UDF="TallyUDF"><LEDGER Action="Create">${detailTag("NAME", ledger.name)}${detailTag("PARENT", ledger.parent)}</LEDGER></TALLYMESSAGE>`,
    ),
    ...args.stockItems.map(
      (item) =>
        `<TALLYMESSAGE xmlns:UDF="TallyUDF"><STOCKITEM Action="Create">${detailTag("NAME", item.name)}${detailTag("PARENT", "Primary")}${detailTag("BASEUNITS", item.unit)}<NAME.LIST TYPE="String">${detailTag("NAME", item.name)}</NAME.LIST></STOCKITEM></TALLYMESSAGE>`,
    ),
  ].join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<ENVELOPE><HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER><BODY><IMPORTDATA><REQUESTDESC><REPORTNAME>All Masters</REPORTNAME><STATICVARIABLES><SVCURRENTCOMPANY>${xml(args.companyName)}</SVCURRENTCOMPANY></STATICVARIABLES></REQUESTDESC><REQUESTDATA>${messages}</REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>`;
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
  const date = new Date(
    `${compact.slice(0, 4)}-${compact.slice(4, 6)}-${compact.slice(6, 8)}T00:00:00`,
  );
  return Number.isNaN(date.getTime())
    ? compact
    : new Intl.DateTimeFormat("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })
        .format(date)
        .replace(/ /g, "-");
}

function detailTag(name: string, value: unknown): string {
  return `<${name}>${xml(value)}</${name}>`;
}

function ledgerEntry(args: {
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
  const { name, value, deemedPositive, party, billName, billType, bankAllocation } = args;
  const allocation = billName
    ? `<BILLALLOCATIONS.LIST>${detailTag("NAME", billName)}${detailTag("BILLTYPE", billType || "New Ref")}${detailTag("AMOUNT", amount(value))}</BILLALLOCATIONS.LIST>`
    : "";
  const bank = bankAllocation
    ? `<BANKALLOCATIONS.LIST>${detailTag("DATE", tallyDate(bankAllocation.date))}${detailTag("INSTRUMENTDATE", tallyDate(bankAllocation.date))}${detailTag("NAME", bankAllocation.reference || "")}${detailTag("TRANSACTIONTYPE", bankAllocation.transactionType)}${detailTag("PAYMENTFAVOURING", bankAllocation.partyName || "")}${bankAllocation.transactionType === "Cheque" ? detailTag("CHEQUECROSSCOMMENT", "A/c Payee") : ""}${detailTag("UNIQUEREFERENCENUMBER", bankAllocation.reference || "")}${detailTag("STATUS", "No")}${detailTag("PAYMENTMODE", "Transacted")}${detailTag("BANKPARTYNAME", bankAllocation.partyName || "")}${detailTag("ISCONNECTEDPAYMENT", "No")}${detailTag("ISSPLIT", "No")}${detailTag("ISCONTRACTUSED", "No")}${detailTag("ISACCEPTEDWITHWARNING", "No")}${detailTag("ISTRANSFORCED", "No")}${detailTag("ISBANKPAYMENTSTATUSPENDING", "No")}${detailTag("AMOUNT", amount(bankAllocation.amount))}<CONTRACTDETAILS.LIST></CONTRACTDETAILS.LIST><BANKSTATUSINFO.LIST></BANKSTATUSINFO.LIST><BANKOTHERREFERENCES.LIST></BANKOTHERREFERENCES.LIST></BANKALLOCATIONS.LIST>`
    : "";
  return `<ALLLEDGERENTRIES.LIST>${detailTag("LEDGERNAME", name)}${detailTag("ISDEEMEDPOSITIVE", deemedPositive ? "Yes" : "No")}${party ? `${detailTag("ISPARTYLEDGER", "Yes")}${detailTag("ISLASTDEEMEDPOSITIVE", deemedPositive ? "Yes" : "No")}` : ""}${detailTag("AMOUNT", amount(value))}${allocation}${bank}</ALLLEDGERENTRIES.LIST>`;
}

function bankTransactionType(method: string): string {
  if (/cheque/i.test(method)) return "Cheque";
  if (/cash/i.test(method)) return "";
  return "Others";
}

function voucher(args: {
  type: string;
  id: string;
  date?: string | null | undefined;
  reference?: string | undefined;
  party?: string | undefined;
  narration?: string | undefined;
  view?: string | undefined;
  contents: string;
}): string {
  const number = args.id || args.reference || "Exported";
  const view = args.view || "Accounting Voucher View";
  return `<TALLYMESSAGE xmlns:UDF="TallyUDF"><VOUCHER VCHTYPE="${xml(args.type)}" ACTION="Create" OBJVIEW="${xml(view)}" REMOTEID="AVIGHNA-${xml(args.type).replace(/[^A-Za-z0-9]/g, "")}-${xml(number)}">${detailTag("DATE", tallyDate(args.date))}${detailTag("VOUCHERTYPENAME", args.type)}${detailTag("VOUCHERNUMBER", number)}${args.reference ? detailTag("REFERENCE", args.reference) : ""}${args.party ? `${detailTag("PARTYLEDGERNAME", args.party)}${detailTag("PARTYNAME", args.party)}` : ""}${args.narration ? detailTag("NARRATION", args.narration) : ""}${detailTag("PERSISTEDVIEW", view)}${detailTag("ISINVOICE", view === "Invoice Voucher View" ? "Yes" : "No")}${detailTag("OBJVIEW", view)}${args.contents}</VOUCHER></TALLYMESSAGE>`;
}

function orderLines(order: DBOrder): DBOrderLineItem[] {
  if (order.line_items?.length) return order.line_items;
  const match = order.items_summary?.trim().match(/^(.+?)\s*·\s*([\d.]+)\s*(.*?)(?:\s*·|$)/);
  if (!match) return [];
  return [
    {
      product_name: match[1]!.trim(),
      quantity: Number(match[2]) || 0,
      unit: match[3]?.trim() || "units",
      unit_price: Number(order.subtotal) / Math.max(Number(match[2]) || 1, 1),
      total_price: Number(order.total_amount) || Number(order.subtotal) || 0,
    },
  ];
}

type XmlInventoryLine = {
  product_name: string;
  quantity: number;
  unit?: string | null | undefined;
  unit_price?: number | null | undefined;
  total_price?: number | null | undefined;
};

function inventoryEntry(
  line: XmlInventoryLine,
  direction: "in" | "out",
  overrideTotal?: number,
): string {
  const qty = Math.max(0, Number(line.quantity) || 0);
  const unit = line.unit || "units";
  const total = positiveAmount(
    overrideTotal ?? line.total_price ?? qty * (Number(line.unit_price) || 0),
  );
  const rate = qty > 0 ? total / qty : Number(line.unit_price) || 0;
  return `<ALLINVENTORYENTRIES.LIST>${detailTag("STOCKITEMNAME", line.product_name)}${detailTag("ISDEEMEDPOSITIVE", direction === "out" ? "No" : "Yes")}${detailTag("RATE", `${amount(rate)}/${unit}`)}${detailTag("AMOUNT", amount(total))}${detailTag("ACTUALQTY", `${qty} ${unit}`)}${detailTag("BILLEDQTY", `${qty} ${unit}`)}</ALLINVENTORYENTRIES.LIST>`;
}

export function buildTallyImportXml(options: TallyExportOptions): {
  xml: string;
  voucherCount: number;
  skippedOrderCount: number;
} {
  const vouchers: string[] = [];
  let skippedOrderCount = 0;
  const { selected } = options;

  if (selected.purchaseOrders) {
    for (const po of options.purchaseOrders) {
      if (!inDateRange(po.created_at, options.dateFrom, options.dateTo)) continue;
      if (po.status === "Rejected" || !(Number(po.quantity) > 0)) continue;
      vouchers.push(
        voucher({
          type: "Purchase Order",
          id: po.id,
          date: po.created_at,
          reference: po.id,
          party: po.supplier_name,
          narration: `Supplier purchase order ${po.id}`,
          view: "Invoice Voucher View",
          contents:
            inventoryEntry(
              {
                product_name: po.product_name,
                quantity: Number(po.quantity) || 0,
                unit: po.unit || "units",
                unit_price: Number(po.unit_price) || 0,
                total_price: Number(po.total_amount) || 0,
              },
              "in",
            ) +
            (po.eta
              ? `<ORDERDUEDATE P="${xml(tallyOrderDate(po.eta))}">${xml(tallyOrderDate(po.eta))}</ORDERDUEDATE>`
              : ""),
        }),
      );
    }
  }

  if (selected.customerOrders) {
    for (const order of options.customerOrders) {
      if (!inDateRange(order.created_at, options.dateFrom, options.dateTo)) continue;
      const lines = orderLines(order).filter(
        (line) => line.product_name && Number(line.quantity) > 0,
      );
      if (!lines.length) {
        skippedOrderCount++;
        continue;
      }
      const due = order.expected_delivery
        ? `<ORDERDUEDATE P="${xml(tallyOrderDate(order.expected_delivery))}">${xml(tallyOrderDate(order.expected_delivery))}</ORDERDUEDATE>`
        : "";
      vouchers.push(
        voucher({
          type: "Sales Order",
          id: order.id,
          date: order.created_at,
          reference: order.customer_po_number || order.id,
          party: order.customer_name,
          narration: `Customer order ${order.id}${order.customer_po_number ? ` · Customer PO ${order.customer_po_number}` : ""}`,
          view: "Invoice Voucher View",
          contents: lines.map((line) => inventoryEntry(line, "out")).join("") + due,
        }),
      );
    }
  }

  if (selected.receivables) {
    const invoiceLookup = new Map(
      (options.invoiceLookups || options.invoices).map((invoice) => [invoice.id, invoice]),
    );
    for (const invoice of options.invoices) {
      if (!inDateRange(invoice.created_at, options.dateFrom, options.dateTo)) continue;
      const total = positiveAmount(invoice.amount);
      if (!total) continue;
      const number = invoice.id;
      const bill = ledgerEntry({
        name: invoice.customer_name,
        value: -total,
        deemedPositive: true,
        party: true,
        billName: number,
      });
      vouchers.push(
        voucher({
          type: "Sales",
          id: number,
          date: invoice.created_at,
          reference: number,
          party: invoice.customer_name,
          narration: `Receivable invoice ${number} · order ${invoice.order_id}`,
          contents:
            bill + ledgerEntry({ name: options.salesLedger, value: total, deemedPositive: false }),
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
        voucher({
          type: "Receipt",
          id: reference,
          date: payment.created_at,
          reference,
          party: invoice.customer_name,
          narration:
            payment.notes ||
            `Receipt for invoice ${invoice.id} · ${payment.payment_method}${payment.reference_number ? ` · ${payment.reference_number}` : ""}`,
          contents:
            ledgerEntry({
              name: invoice.customer_name,
              value: paid,
              deemedPositive: false,
              party: true,
              billName: invoice.id,
              billType: "Agst Ref",
            }) +
            ledgerEntry({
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
      const payableTotal = positiveAmount(
        notes.invoiceAmount ?? received * (Number(po.unit_price) || 0),
      );
      if (!payableTotal) continue;
      vouchers.push(
        voucher({
          type: "Purchase",
          id: notes.invoiceNumber || `PI-${po.id}`,
          date: invoiceDate,
          reference: notes.invoiceNumber || po.id,
          party: po.supplier_name,
          narration: `Supplier invoice payable for PO ${po.id}`,
          contents:
            ledgerEntry({
              name: options.purchaseLedger,
              value: -payableTotal,
              deemedPositive: true,
            }) +
            ledgerEntry({
              name: po.supplier_name,
              value: payableTotal,
              deemedPositive: false,
              party: true,
              billName: notes.invoiceNumber || po.id,
            }),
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
        voucher({
          type: "Payment",
          id: reference,
          date: paymentDate || notes.invoiceDate || po.created_at,
          reference,
          party: po.supplier_name,
          narration:
            payment.notes ||
            `Payment for supplier invoice ${invoiceReference} · ${payment.payment_method}${payment.reference_number ? ` · ${payment.reference_number}` : ""}`,
          contents:
            ledgerEntry({
              name: po.supplier_name,
              value: -paid,
              deemedPositive: true,
              party: true,
              billName: invoiceReference,
              billType: "Agst Ref",
            }) +
            ledgerEntry({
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
        voucher({
          type: "Payment",
          id: reference,
          date: paymentDate,
          reference,
          party: po.supplier_name,
          narration: `Payment for supplier invoice ${invoiceReference} · Bank Transfer`,
          contents:
            ledgerEntry({
              name: po.supplier_name,
              value: -paid,
              deemedPositive: true,
              party: true,
              billName: invoiceReference,
              billType: "Agst Ref",
            }) +
            ledgerEntry({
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
        }),
      );
    }
  }

  const body = vouchers.join("\n");
  const output = `<?xml version="1.0" encoding="UTF-8"?>\n<ENVELOPE><HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER><BODY><IMPORTDATA><REQUESTDESC><REPORTNAME>Vouchers</REPORTNAME><STATICVARIABLES><SVCURRENTCOMPANY>${xml(options.companyName)}</SVCURRENTCOMPANY></STATICVARIABLES></REQUESTDESC><REQUESTDATA>${body}</REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>`;
  return { xml: output, voucherCount: vouchers.length, skippedOrderCount };
}
