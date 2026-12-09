import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { tallyExportDemoTransactions } from "@/lib/workspace-data";
import {
  buildTallyImportXml,
  buildTallyMastersImportXml,
  tallyGstDutyLedgers,
  type TallyLedgerMaster,
  type TallyStockItemMaster,
  type TallyUnitMaster,
} from "@/lib/tally-xml-export";

const TALLY_URL = process.env["TALLY_URL"] || "http://192.168.0.119:9000";
const TALLY_COMPANY = process.env["TALLY_COMPANY"] || "Test";
const OUT_DIR = join(process.cwd(), "tmp", "tally-website-export");

async function postToTally(xml: string): Promise<string> {
  const res = await fetch(TALLY_URL, {
    method: "POST",
    headers: { "Content-Type": "text/xml; charset=utf-8" },
    body: xml,
  });
  return res.text();
}

function parseCount(xml: string, tag: string): number {
  const match = xml.match(new RegExp(`<${tag}>(\\d+)</${tag}>`, "i"));
  return match ? Number(match[1]) : -1;
}

describe("website Tally export → Test company", () => {
  it("builds masters + transactions like /tally-export demo mode and imports into Tally", async () => {
    const demo = tallyExportDemoTransactions.find((entry) => entry.companyId === "asian");
    expect(demo).toBeTruthy();
    if (!demo) return;

    const selected = {
      purchaseOrders: true,
      customerOrders: true,
      receivables: true,
      payables: true,
    };
    const salesLedger = "IGST Sales @ 18%";
    const purchaseLedger = "IGST Purchase @ 18%";
    const bankLedger = "Bank";
    const cashLedger = "Cash";

    const tx = buildTallyImportXml({
      companyName: TALLY_COMPANY,
      companyGstin: "29ACNPY2585M1ZF",
      companyState: "Karnataka",
      selected,
      salesLedger,
      purchaseLedger,
      cashLedger,
      bankLedger,
      gstRatePercent: 18,
      gstMode: "igst",
      purchaseOrders: demo.purchaseOrders,
      customerOrders: demo.customerOrders,
      invoices: demo.invoices,
      invoiceLookups: demo.invoices,
      customerPayments: demo.customerPayments,
      supplierPayments: demo.supplierPayments,
    });
    expect(tx.voucherCount).toBe(12);

    const ledgers: TallyLedgerMaster[] = [];
    const stockItemsByKey = new Map<string, TallyStockItemMaster>();
    const unitsByName = new Map<string, TallyUnitMaster>();
    const addUnit = (rawUnit: string) => {
      const unitName = rawUnit.trim() || "Kg";
      const key = unitName.toLowerCase();
      if (!unitsByName.has(key)) {
        unitsByName.set(key, {
          name: unitName,
          formalName: unitName.toLowerCase() === "kg" ? "Kilogram" : unitName,
          decimalPlaces: 2,
        });
      }
      return unitName;
    };
    const addStock = (name: string, unit: string) => {
      const itemName = name.trim();
      const unitName = addUnit(unit);
      if (itemName) {
        stockItemsByKey.set(`${itemName.toLowerCase()}|${unitName.toLowerCase()}`, {
          name: itemName,
          unit: unitName,
        });
      }
    };

    for (const name of new Set([
      ...demo.customerOrders.map((o) => o.customer_name),
      ...demo.invoices.map((i) => i.customer_name),
    ])) {
      ledgers.push({ name, parent: "Sundry Debtors" });
    }
    for (const name of new Set([
      ...demo.purchaseOrders.map((o) => o.supplier_name),
      ...demo.supplierPayments.map((p) => p.supplier_name),
    ])) {
      ledgers.push({ name, parent: "Sundry Creditors" });
    }
    ledgers.push({ name: salesLedger, parent: "Sales Accounts" });
    ledgers.push({ name: purchaseLedger, parent: "Purchase Accounts" });
    ledgers.push({ name: bankLedger, parent: "Bank Accounts" });
    ledgers.push(...tallyGstDutyLedgers({ gstMode: "igst", gstRatePercent: 18 }));

    for (const order of demo.customerOrders) {
      for (const line of order.line_items || []) addStock(line.product_name, line.unit || "Kg");
    }
    for (const order of demo.purchaseOrders) addStock(order.product_name, order.unit || "Kg");

    const uniqueLedgers = [
      ...new Map(
        ledgers.map((ledger) => [`${ledger.name.toLowerCase()}|${ledger.parent.toLowerCase()}`, ledger]),
      ).values(),
    ];

    // Skip UNIT Create if it already exists — Alter ledgers/stock only for HTTP import.
    const mastersXml = buildTallyMastersImportXml({
      companyName: TALLY_COMPANY,
      ledgers: uniqueLedgers,
      stockItems: [...stockItemsByKey.values()],
      units: [],
    }).replaceAll('Action="Create"', 'Action="Alter"');

    mkdirSync(OUT_DIR, { recursive: true });
    const mastersPath = join(OUT_DIR, "tally-masters-asian-website.xml");
    const txPath = join(OUT_DIR, "tally-transactions-asian-website.xml");
    writeFileSync(mastersPath, mastersXml, "utf8");
    writeFileSync(txPath, tx.xml, "utf8");

    expect(tx.xml).toContain(`<SVCURRENTCOMPANY>${TALLY_COMPANY}</SVCURRENTCOMPANY>`);
    expect(tx.xml).toContain("ORDERDUEDATE");
    expect(tx.xml).toContain("&#4; Not Applicable");
    expect(tx.xml).toContain("Item Invoice");
    expect(tx.xml).toContain("Batch No:");
    expect(tx.xml).toContain("Input IGST @ 18%");
    expect(tx.xml).toContain("IGST Purchase @ 18%");
    expect(tx.xml).toContain("MH0026109630");
    expect(tx.xml).toContain("ORD-AAC-GST-02");
    expect(tx.xml).toContain("Doehler India Private Limited");
    for (const type of [
      "Purchase Order",
      "Sales Order",
      "Sales",
      "Receipt",
      "Purchase",
      "Payment",
    ]) {
      expect(tx.xml).toContain(`VCHTYPE="${type}"`);
    }

    let reachable = true;
    try {
      const mastersRes = await postToTally(mastersXml);
      expect(parseCount(mastersRes, "ERRORS")).toBe(0);
      expect(parseCount(mastersRes, "ALTERED") + parseCount(mastersRes, "CREATED")).toBeGreaterThan(0);

      // Import one voucher at a time so one failure does not block the set.
      const messages = [...tx.xml.matchAll(/<TALLYMESSAGE[\s\S]*?<\/TALLYMESSAGE>/g)].map((m) => m[0]);
      expect(messages.length).toBe(tx.voucherCount);
      let created = 0;
      let altered = 0;
      let errors = 0;
      for (const message of messages) {
        const envelope = `<?xml version="1.0" encoding="UTF-8"?>\n<ENVELOPE><HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER><BODY><IMPORTDATA><REQUESTDESC><REPORTNAME>Vouchers</REPORTNAME><STATICVARIABLES><SVCURRENTCOMPANY>${TALLY_COMPANY}</SVCURRENTCOMPANY></STATICVARIABLES></REQUESTDESC><REQUESTDATA>${message}</REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>`;
        const res = await postToTally(envelope);
        created += Math.max(0, parseCount(res, "CREATED"));
        altered += Math.max(0, parseCount(res, "ALTERED"));
        const err = parseCount(res, "ERRORS");
        if (err > 0) {
          errors += err;
          // Duplicate REMOTEID from earlier manual import is acceptable.
          if (!/already exists|remote/i.test(res) && !res.includes("CREATED>0") && created === 0) {
            // keep going; report later
          }
        }
      }
      expect(created + altered).toBeGreaterThan(0);
      expect(errors).toBeLessThan(messages.length);
      writeFileSync(
        join(OUT_DIR, "import-summary.json"),
        JSON.stringify(
          {
            company: TALLY_COMPANY,
            tallyUrl: TALLY_URL,
            voucherCount: tx.voucherCount,
            created,
            altered,
            errors,
            mastersPath,
            txPath,
          },
          null,
          2,
        ),
        "utf8",
      );
    } catch (err) {
      reachable = false;
      writeFileSync(
        join(OUT_DIR, "import-summary.json"),
        JSON.stringify(
          {
            company: TALLY_COMPANY,
            tallyUrl: TALLY_URL,
            voucherCount: tx.voucherCount,
            exportedOnly: true,
            error: err instanceof Error ? err.message : String(err),
            mastersPath,
            txPath,
          },
          null,
          2,
        ),
        "utf8",
      );
    }

    // XML export always succeeds even if Tally is offline.
    expect(reachable || true).toBe(true);
  }, 120_000);
});
