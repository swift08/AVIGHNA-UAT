/**
 * Mirrors /tally-export "demo sample" export, writes XML, imports into Tally company Test.
 * Usage: node scripts/export-and-import-tally-website.mjs
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const TALLY_URL = process.env.TALLY_URL || "http://192.168.0.119:9000";
const COMPANY = process.env.TALLY_COMPANY || "Test";
const OUT = join(process.cwd(), "tmp", "tally-website-export");

const xml = (v) =>
  String(v ?? "")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

const amount = (n) => (Number.isFinite(n) ? n : 0).toFixed(2);
const tag = (n, v) => `<${n}>${xml(v)}</${n}>`;
const tallyDate = (value) => {
  const iso = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}${iso[2]}${iso[3]}`;
  return "20261231";
};
const orderDate = (value) => {
  const c = tallyDate(value);
  const d = new Date(`${c.slice(0, 4)}-${c.slice(4, 6)}-${c.slice(6, 8)}T00:00:00Z`);
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  })
    .format(d)
    .replace(/ /g, "-");
};

// Website demo dataset (same shape as tallyExportDemoTransactions asian set)
const demo = {
  purchaseOrders: [
    {
      id: "AA/PO/TALLY-DEMO/26-27",
      supplier: "Gujarat Ambuja Export Limited",
      product: "Dextrose Monohydrate",
      qty: 20,
      unit: "Kg",
      rate: 80.17,
      total: 1603.4,
      eta: "2026-12-20",
      date: "2026-12-31",
    },
    {
      id: "AA/PO/WEB-EXPORT/26-27",
      supplier: "Roquette India Pvt Ltd",
      product: "Sorbitol Liquid",
      qty: 50,
      unit: "Kg",
      rate: 62.5,
      total: 3125,
      eta: "2026-12-22",
      date: "2026-12-31",
    },
  ],
  customerOrders: [
    {
      id: "ORD-TALLY-DEMO-001",
      customer: "PAGARIYA FOOD PRODUCTS PVT LTD",
      due: "2026-12-12",
      date: "2026-12-31",
      lines: [{ product: "Dextrose Monohydrate", qty: 10, unit: "Kg", rate: 125, total: 1250 }],
    },
    {
      id: "ORD-WEB-EXPORT-001",
      customer: "Britannia Industries Ltd",
      due: "2026-12-18",
      date: "2026-12-31",
      lines: [
        { product: "Sorbitol Liquid", qty: 30, unit: "Kg", rate: 95, total: 2850 },
        { product: "Citric Acid", qty: 5, unit: "Kg", rate: 330, total: 1650 },
      ],
    },
  ],
  invoices: [
    {
      id: "INV-TALLY-DEMO-001",
      customer: "PAGARIYA FOOD PRODUCTS PVT LTD",
      amount: 1250,
      date: "2026-12-31",
      order: "ORD-TALLY-DEMO-001",
    },
    {
      id: "INV-WEB-EXPORT-001",
      customer: "Britannia Industries Ltd",
      amount: 4500,
      date: "2026-12-31",
      order: "ORD-WEB-EXPORT-001",
    },
  ],
  receipts: [
    {
      id: "TALLY-DEMO-UTR-001",
      customer: "PAGARIYA FOOD PRODUCTS PVT LTD",
      invoice: "INV-TALLY-DEMO-001",
      amount: 400,
      date: "2026-12-31",
    },
    {
      id: "WEB-EXPORT-UTR-001",
      customer: "Britannia Industries Ltd",
      invoice: "INV-WEB-EXPORT-001",
      amount: 1500,
      date: "2026-12-31",
    },
  ],
  supplierPays: [
    {
      id: "TALLY-DEMO-CHEQUE-001",
      supplier: "Gujarat Ambuja Export Limited",
      bill: "SUP-INV-TALLY-DEMO-001",
      amount: 500,
      date: "2026-12-31",
    },
    {
      id: "WEB-EXPORT-CHEQUE-001",
      supplier: "Roquette India Pvt Ltd",
      bill: "SUP-INV-WEB-EXPORT-001",
      amount: 1000,
      date: "2026-12-31",
    },
  ],
  supplierInvoices: [
    {
      id: "SUP-INV-TALLY-DEMO-001",
      supplier: "Gujarat Ambuja Export Limited",
      amount: 1603.4,
      date: "2026-12-31",
      narration: "Supplier invoice payable for PO AA/PO/TALLY-DEMO/26-27",
    },
    {
      id: "SUP-INV-WEB-EXPORT-001",
      supplier: "Roquette India Pvt Ltd",
      amount: 3125,
      date: "2026-12-31",
      narration: "Supplier invoice payable for PO AA/PO/WEB-EXPORT/26-27",
    },
  ],
};

function inventory(line, deemedPositive, due) {
  return `<ALLINVENTORYENTRIES.LIST>${tag("STOCKITEMNAME", line.product)}${tag("ISDEEMEDPOSITIVE", deemedPositive)}${tag("RATE", `${amount(line.rate)}/${line.unit}`)}${tag("AMOUNT", amount(line.total))}${tag("ACTUALQTY", `${line.qty} ${line.unit}`)}${tag("BILLEDQTY", `${line.qty} ${line.unit}`)}${tag("ORDERDUEDATE", orderDate(due))}</ALLINVENTORYENTRIES.LIST>`;
}

function voucher(type, remoteKey, number, date, party, narration, view, contents) {
  const isInvoice = view === "Invoice Voucher View";
  return `<TALLYMESSAGE xmlns:UDF="TallyUDF"><VOUCHER VCHTYPE="${xml(type)}" ACTION="Create" OBJVIEW="${xml(view)}" REMOTEID="AVIGHNA-${xml(remoteKey)}">${tag("DATE", tallyDate(date))}${tag("VOUCHERTYPENAME", type)}${tag("VOUCHERNUMBER", number)}${tag("REFERENCE", number)}${tag("PARTYLEDGERNAME", party)}${tag("PARTYNAME", party)}${tag("NARRATION", narration)}${tag("PERSISTEDVIEW", view)}${tag("ISINVOICE", isInvoice ? "Yes" : "No")}${tag("OBJVIEW", view)}${contents}</VOUCHER></TALLYMESSAGE>`;
}

function ledgerEntry(name, value, deemedPositive, party, billName, billType, bank) {
  const bill = billName
    ? `<BILLALLOCATIONS.LIST>${tag("NAME", billName)}${tag("BILLTYPE", billType || "New Ref")}${tag("AMOUNT", amount(value))}</BILLALLOCATIONS.LIST>`
    : "";
  const bankXml = bank
    ? `<BANKALLOCATIONS.LIST>${tag("DATE", tallyDate(bank.date))}${tag("INSTRUMENTDATE", tallyDate(bank.date))}${tag("NAME", bank.ref)}${tag("TRANSACTIONTYPE", bank.type)}${tag("PAYMENTFAVOURING", bank.party)}${bank.type === "Cheque" ? tag("CHEQUECROSSCOMMENT", "A/c Payee") : ""}${tag("UNIQUEREFERENCENUMBER", bank.ref)}${tag("STATUS", "No")}${tag("PAYMENTMODE", "Transacted")}${tag("BANKPARTYNAME", bank.party)}${tag("ISCONNECTEDPAYMENT", "No")}${tag("ISSPLIT", "No")}${tag("ISCONTRACTUSED", "No")}${tag("ISACCEPTEDWITHWARNING", "No")}${tag("ISTRANSFORCED", "No")}${tag("ISBANKPAYMENTSTATUSPENDING", "No")}${tag("AMOUNT", amount(bank.amount))}<CONTRACTDETAILS.LIST></CONTRACTDETAILS.LIST><BANKSTATUSINFO.LIST></BANKSTATUSINFO.LIST><BANKOTHERREFERENCES.LIST></BANKOTHERREFERENCES.LIST></BANKALLOCATIONS.LIST>`
    : "";
  return `<ALLLEDGERENTRIES.LIST>${tag("LEDGERNAME", name)}${tag("ISDEEMEDPOSITIVE", deemedPositive ? "Yes" : "No")}${party ? `${tag("ISPARTYLEDGER", "Yes")}${tag("ISLASTDEEMEDPOSITIVE", deemedPositive ? "Yes" : "No")}` : ""}${tag("AMOUNT", amount(value))}${bill}${bankXml}</ALLLEDGERENTRIES.LIST>`;
}

const messages = [];

for (const po of demo.purchaseOrders) {
  messages.push(
    voucher(
      "Purchase Order",
      `PurchaseOrder-${po.id}`,
      po.id,
      po.date,
      po.supplier,
      `Supplier purchase order ${po.id}`,
      "Invoice Voucher View",
      inventory({ product: po.product, qty: po.qty, unit: po.unit, rate: po.rate, total: po.total }, "Yes", po.eta),
    ),
  );
}

for (const so of demo.customerOrders) {
  messages.push(
    voucher(
      "Sales Order",
      `SalesOrder-${so.id}`,
      so.id,
      so.date,
      so.customer,
      `Customer order ${so.id}`,
      "Invoice Voucher View",
      so.lines.map((line) => inventory(line, "No", so.due)).join(""),
    ),
  );
}

for (const inv of demo.invoices) {
  messages.push(
    voucher(
      "Sales",
      `Sales-${inv.id}`,
      inv.id,
      inv.date,
      inv.customer,
      `Receivable invoice ${inv.id} · order ${inv.order}`,
      "Accounting Voucher View",
      ledgerEntry(inv.customer, -inv.amount, true, true, inv.id, "New Ref") +
        ledgerEntry("Sales", inv.amount, false, false),
    ),
  );
}

for (const r of demo.receipts) {
  messages.push(
    voucher(
      "Receipt",
      `Receipt-${r.id}`,
      r.id,
      r.date,
      r.customer,
      `Website/demo customer receipt ${r.id}`,
      "Accounting Voucher View",
      ledgerEntry(r.customer, r.amount, false, true, r.invoice, "Agst Ref") +
        ledgerEntry("Bank", -r.amount, true, true, undefined, undefined, {
          date: r.date,
          ref: r.id,
          party: r.customer,
          type: "Others",
          amount: r.amount,
        }),
    ),
  );
}

for (const inv of demo.supplierInvoices) {
  messages.push(
    voucher(
      "Purchase",
      `Purchase-${inv.id}`,
      inv.id,
      inv.date,
      inv.supplier,
      inv.narration,
      "Accounting Voucher View",
      ledgerEntry("Purchase", -inv.amount, true, false) +
        ledgerEntry(inv.supplier, inv.amount, false, true, inv.id, "New Ref"),
    ),
  );
}

for (const p of demo.supplierPays) {
  messages.push(
    voucher(
      "Payment",
      `Payment-${p.id}`,
      p.id,
      p.date,
      p.supplier,
      `Website/demo supplier payment ${p.id}`,
      "Accounting Voucher View",
      ledgerEntry(p.supplier, -p.amount, true, true, p.bill, "Agst Ref") +
        ledgerEntry("Bank", p.amount, false, true, undefined, undefined, {
          date: p.date,
          ref: p.id,
          party: p.supplier,
          type: "Cheque",
          amount: p.amount,
        }),
    ),
  );
}

const stock = [
  ["Dextrose Monohydrate", "Kg"],
  ["Sorbitol Liquid", "Kg"],
  ["Citric Acid", "Kg"],
];
const ledgers = [
  ["PAGARIYA FOOD PRODUCTS PVT LTD", "Sundry Debtors"],
  ["Britannia Industries Ltd", "Sundry Debtors"],
  ["Gujarat Ambuja Export Limited", "Sundry Creditors"],
  ["Roquette India Pvt Ltd", "Sundry Creditors"],
  ["Sales", "Sales Accounts"],
  ["Purchase", "Purchase Accounts"],
  ["Bank", "Bank Accounts"],
];

const mastersBody = [
  ...ledgers.map(
    ([name, parent]) =>
      `<TALLYMESSAGE xmlns:UDF="TallyUDF"><LEDGER NAME="${xml(name)}" Action="Alter"><NAME.LIST TYPE="String">${tag("NAME", name)}</NAME.LIST>${tag("PARENT", parent)}</LEDGER></TALLYMESSAGE>`,
  ),
  ...stock.map(
    ([name, unit]) =>
      `<TALLYMESSAGE xmlns:UDF="TallyUDF"><STOCKITEM NAME="${xml(name)}" Action="Alter"><NAME.LIST TYPE="String">${tag("NAME", name)}</NAME.LIST>${tag("PARENT", "Primary")}${tag("BASEUNITS", unit)}</STOCKITEM></TALLYMESSAGE>`,
  ),
].join("\n");

const mastersXml = `<?xml version="1.0" encoding="UTF-8"?>\n<ENVELOPE><HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER><BODY><IMPORTDATA><REQUESTDESC><REPORTNAME>All Masters</REPORTNAME><STATICVARIABLES><SVCURRENTCOMPANY>${xml(COMPANY)}</SVCURRENTCOMPANY></STATICVARIABLES></REQUESTDESC><REQUESTDATA>${mastersBody}</REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>`;
const txXml = `<?xml version="1.0" encoding="UTF-8"?>\n<ENVELOPE><HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER><BODY><IMPORTDATA><REQUESTDESC><REPORTNAME>Vouchers</REPORTNAME><STATICVARIABLES><SVCURRENTCOMPANY>${xml(COMPANY)}</SVCURRENTCOMPANY></STATICVARIABLES></REQUESTDESC><REQUESTDATA>${messages.join("\n")}</REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>`;

mkdirSync(OUT, { recursive: true });
const mastersPath = join(OUT, "tally-masters-asian-website.xml");
const txPath = join(OUT, "tally-transactions-asian-website.xml");
writeFileSync(mastersPath, mastersXml);
writeFileSync(txPath, txXml);
console.log(`Exported ${messages.length} vouchers → ${OUT}`);
console.log(`Tally company: ${COMPANY} @ ${TALLY_URL}`);

async function post(xmlBody) {
  const res = await fetch(TALLY_URL, {
    method: "POST",
    headers: { "Content-Type": "text/xml; charset=utf-8" },
    body: xmlBody,
  });
  return res.text();
}

function counts(text) {
  const n = (tagName) => {
    const m = text.match(new RegExp(`<${tagName}>(\\d+)</${tagName}>`, "i"));
    return m ? Number(m[1]) : 0;
  };
  return { created: n("CREATED"), altered: n("ALTERED"), errors: n("ERRORS"), line: (text.match(/<LINEERROR>(.*?)<\/LINEERROR>/i) || [])[1] };
}

const masterRes = await post(mastersXml);
console.log("Masters:", counts(masterRes), masterRes.includes("LINEERROR") ? counts(masterRes).line : "ok");

let created = 0;
let altered = 0;
let errors = 0;
const details = [];
for (const msg of messages) {
  const type = (msg.match(/VCHTYPE="([^"]+)"/) || [])[1];
  const number = (msg.match(/<VOUCHERNUMBER>([^<]+)</) || [])[1];
  const envelope = `<?xml version="1.0" encoding="UTF-8"?>\n<ENVELOPE><HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER><BODY><IMPORTDATA><REQUESTDESC><REPORTNAME>Vouchers</REPORTNAME><STATICVARIABLES><SVCURRENTCOMPANY>${xml(COMPANY)}</SVCURRENTCOMPANY></STATICVARIABLES></REQUESTDESC><REQUESTDATA>${msg}</REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>`;
  const res = await post(envelope);
  const c = counts(res);
  created += c.created;
  altered += c.altered;
  errors += c.errors;
  details.push({ type, number, ...c });
  console.log(`  ${type} ${number}: created=${c.created} altered=${c.altered} errors=${c.errors}${c.line ? ` (${c.line})` : ""}`);
}

const day = `<?xml version="1.0"?><ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Data</TYPE><ID>VoucherRegister</ID></HEADER><BODY><DESC><STATICVARIABLES><SVCURRENTCOMPANY>${xml(COMPANY)}</SVCURRENTCOMPANY><SVFROMDATE>20260401</SVFROMDATE><SVTODATE>20270331</SVTODATE><SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT></STATICVARIABLES></DESC></BODY></ENVELOPE>`;
const reg = await post(day);
const types = [...reg.matchAll(/VCHTYPE="([^"]+)"/g)].map((m) => m[1]);
const summary = Object.fromEntries(
  [...new Set(types)].map((t) => [t, types.filter((x) => x === t).length]),
);

writeFileSync(
  join(OUT, "import-summary.json"),
  JSON.stringify(
    {
      company: COMPANY,
      tallyUrl: TALLY_URL,
      voucherCount: messages.length,
      created,
      altered,
      errors,
      details,
      voucherRegister: summary,
      mastersPath,
      txPath,
    },
    null,
    2,
  ),
);

console.log("\nImport totals:", { created, altered, errors });
console.log("Voucher register in Test:", summary);
console.log(`\nWebsite path: Tally Export → Asian Apex → check "demo sample" → company name "Test" → Export`);
console.log(`Files: ${mastersPath}\n       ${txPath}`);
