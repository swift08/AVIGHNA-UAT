/**
 * Import Asian Apex demo masters + vouchers into the open Tally company (localhost:9000).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tallyExportDemoTransactions } from "../src/lib/workspace-data.ts";
import {
  buildTallyImportXml,
  buildTallyMastersImportXml,
  tallyGstDutyLedgers,
} from "../src/lib/tally-xml-export.ts";

const TALLY_URL = process.env.TALLY_URL || "http://127.0.0.1:9000";
const OUT = join(process.cwd(), "tmp", "tally-push");
mkdirSync(OUT, { recursive: true });

async function postTally(xml) {
  const res = await fetch(TALLY_URL, {
    method: "POST",
    headers: { "Content-Type": "text/xml; charset=utf-8" },
    body: xml,
  });
  return { status: res.status, text: await res.text() };
}

function parseCompanies(xml) {
  const names = [...xml.matchAll(/<(?:COMPANY[^>]*>[\s\S]*?)?<NAME>([^<]+)<\/NAME>/gi)].map((m) =>
    m[1].replace(/&amp;/g, "&").trim(),
  );
  return [...new Set(names)].filter((n) => n && !/^\$\$/.test(n));
}

function parseCounts(xml) {
  const n = (tag) => {
    const m = xml.match(new RegExp(`<${tag}>(\\d+)</${tag}>`, "i"));
    return m ? Number(m[1]) : null;
  };
  return {
    created: n("CREATED"),
    altered: n("ALTERED"),
    errors: n("ERRORS"),
    exceptions: n("EXCEPTIONS"),
    ignored: n("IGNORED"),
  };
}

const listXml = `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
 <HEADER>
  <VERSION>1</VERSION>
  <TALLYREQUEST>Export</TALLYREQUEST>
  <TYPE>Collection</TYPE>
  <ID>List of Companies</ID>
 </HEADER>
 <BODY>
  <DESC>
   <STATICVARIABLES>
    <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
   </STATICVARIABLES>
  </DESC>
 </BODY>
</ENVELOPE>`;

console.log("Connecting to", TALLY_URL);
const probe = await postTally(listXml);
if (probe.status !== 200) {
  console.error("Tally not reachable:", probe.status);
  process.exit(1);
}
const companies = parseCompanies(probe.text);
console.log("Companies:", companies.length ? companies : "(could not list — using env/default)");

const preferred =
  process.env.TALLY_COMPANY ||
  companies.find((c) => /^test$/i.test(c)) ||
  companies.find((c) => /asian/i.test(c)) ||
  companies.find((c) => /ganesh/i.test(c)) ||
  companies[0] ||
  "Test";

console.log("Target company:", preferred);

const demo = tallyExportDemoTransactions.find((e) => e.companyId === "asian");
if (!demo) {
  console.error("No Asian Apex demo transactions found");
  process.exit(1);
}

const selected = {
  purchaseOrders: true,
  customerOrders: true,
  receivables: true,
  payables: true,
};

const tx = buildTallyImportXml({
  companyName: preferred,
  companyGstin: "29ACNPY2585M1ZF",
  companyState: "Karnataka",
  companyAddress: [
    '#1963/A,"Sri Ganapa",BCCHS Layout,',
    "Raghuvanahalli, Bangalore-560109",
    "9483389387 / 9686709673",
    "E-Mail : asianapex15@gmail.com",
  ],
  selected,
  salesLedger: "IGST Sales @ 18%",
  purchaseLedger: "IGST Purchase @ 18%",
  cashLedger: "Cash",
  bankLedger: "Bank",
  gstRatePercent: 18,
  gstMode: "igst",
  purchaseOrders: demo.purchaseOrders,
  customerOrders: demo.customerOrders,
  invoices: demo.invoices,
  invoiceLookups: demo.invoices,
  customerPayments: demo.customerPayments,
  supplierPayments: demo.supplierPayments,
});

const ledgers = [];
const stock = new Map();
const units = new Map();
const addUnit = (u) => {
  const name = (u || "Kg").trim() || "Kg";
  const key = name.toLowerCase();
  if (!units.has(key)) units.set(key, { name, formalName: name, decimalPlaces: 2 });
  return name;
};
const addStock = (name, unit) => {
  const n = name.trim();
  const u = addUnit(unit);
  if (n) stock.set(`${n.toLowerCase()}|${u.toLowerCase()}`, { name: n, unit: u });
};

for (const n of new Set([
  ...demo.customerOrders.map((o) => o.customer_name),
  ...demo.invoices.map((i) => i.customer_name),
])) {
  ledgers.push({ name: n, parent: "Sundry Debtors" });
}
for (const n of new Set([
  ...demo.purchaseOrders.map((o) => o.supplier_name),
  ...demo.supplierPayments.map((p) => p.supplier_name),
])) {
  ledgers.push({ name: n, parent: "Sundry Creditors" });
}
ledgers.push(
  { name: "IGST Sales @ 18%", parent: "Sales Accounts" },
  { name: "IGST Purchase @ 18%", parent: "Purchase Accounts" },
  { name: "Cash", parent: "Cash-in-Hand" },
  { name: "Bank", parent: "Bank Accounts" },
  ...tallyGstDutyLedgers({ gstMode: "igst", gstRatePercent: 18 }),
);
for (const o of demo.customerOrders) {
  for (const li of o.line_items || []) addStock(li.product_name, li.unit || "Kg");
}
for (const po of demo.purchaseOrders) addStock(po.product_name, po.unit || "Kg");

const masters = buildTallyMastersImportXml({
  companyName: preferred,
  ledgers,
  stockItems: [...stock.values()],
  units: [...units.values()],
});

writeFileSync(join(OUT, "masters.xml"), masters);
writeFileSync(join(OUT, "transactions.xml"), tx.xml);

console.log(`\nImporting masters (${ledgers.length} ledgers, ${stock.size} stock items)…`);
const mRes = await postTally(masters);
writeFileSync(join(OUT, "masters-response.xml"), mRes.text);
console.log("Masters result:", parseCounts(mRes.text));

console.log(`Importing ${tx.voucherCount} vouchers…`);
const tRes = await postTally(tx.xml);
writeFileSync(join(OUT, "transactions-response.xml"), tRes.text);
const tCounts = parseCounts(tRes.text);
console.log("Vouchers result:", tCounts);

writeFileSync(
  join(OUT, "summary.json"),
  JSON.stringify(
    {
      tallyUrl: TALLY_URL,
      company: preferred,
      voucherCount: tx.voucherCount,
      masters: parseCounts(mRes.text),
      vouchers: tCounts,
    },
    null,
    2,
  ),
);

console.log(`\nDone → company "${preferred}". Open Day Book / Gateway in Tally to verify.`);
if ((tCounts.errors || 0) > 0 || (parseCounts(mRes.text).errors || 0) > 0) {
  console.log("\nTransaction response tail:\n", tRes.text.slice(-1800));
  process.exitCode = 1;
}
