import { describe, expect, it } from "vitest";
import {
  extractInvoiceAmountFromText,
  extractPurchaseInvoiceRefs,
  extractTallyInvoiceLineFields,
  fieldStatus,
  heuristicExtractFromText,
  invoiceProductMatchesPoProduct,
  normalizeCustomerPoProductName,
  normalizeDateValue,
  resolvedReceiveQuantity,
} from "@/lib/coa-ocr";

describe("COA OCR helpers", () => {
  it("normalizes dmy dates", () => {
    expect(normalizeDateValue("08-06-2026")).toBe("2026-06-08");
    expect(normalizeDateValue("2026-08-23")).toBe("2026-08-23");
    expect(normalizeDateValue("not-a-date")).toBeNull();
  });

  it("parses dextrose-style text heuristics", () => {
    const text = `
      Product Name: Dextrose Anhydrous – IP Grade
      Batch No: DAH/30
      Mfg Date: 08-06-2026
      Expiry Date: 07-06-2031
      Dispatch Quantity: 6 MT
      Manufacturer: Sample Labs
    `;
    const extracted = heuristicExtractFromText(text);
    expect(extracted.productName.value).toMatch(/Dextrose/i);
    expect(extracted.batchNumber.value).toBe("DAH/30");
    expect(extracted.dispatchQuantity.value).toBe("6");
    const qty = resolvedReceiveQuantity(extracted);
    expect(qty.quantity).toBe(6);
  });

  it("computes bags x weight totals", () => {
    const extracted = heuristicExtractFromText(
      "Product Name: Sunmalt (Maltodextrin)\nBatch No: MD/232\n216 Bags x 25 KG",
    );
    expect(extracted.packageCount.value).toBe("216");
    expect(extracted.packageWeight.value).toBe("25");
    const qty = resolvedReceiveQuantity(extracted);
    expect(qty.quantity).toBe(5400);
    expect(qty.unit.toLowerCase()).toBe("kg");
  });

  it("marks missing and low-confidence fields", () => {
    expect(fieldStatus({ value: null, confidence: 0 })).toBe("missing");
    expect(fieldStatus({ value: "ok", confidence: 0.4 })).toBe("low");
    expect(fieldStatus({ value: "bad-date", confidence: 0.9 }, "date")).toBe("invalid");
  });

  it("extracts purchase invoice grand total amount", () => {
    const amt = extractInvoiceAmountFromText(
      "Supplier Tax Invoice\nQty: 10 MT\nGrand Total ₹1,25,450.00\nAmount in words",
    );
    expect(amt.value).toBe("125450");
    const extracted = heuristicExtractFromText(
      "Purchase Invoice\nQuantity: 10 MT\nInvoice Total: Rs. 98400.50",
    );
    expect(extracted.dispatchQuantity.value).toBe("10");
    expect(extracted.invoiceAmount.value).toBe("98400.5");
  });

  it("splits Tally Invoice No. and e-Way Bill No. when glued", () => {
    const text = `
Invoice No. e-Way Bill No.
MH0026113992232330552894
Supplier Invoice No. & Date.
MH0026113992
  dt. 16-Nov-26
`;
    const refs = extractPurchaseInvoiceRefs(text);
    expect(refs.invoiceNumber.value).toBe("MH0026113992");
    expect(refs.ewayBillNumber.value).toBe("232330552894");
    expect(refs.invoiceDate.value).toBe("2026-11-16");

    const spaced = extractPurchaseInvoiceRefs(`
Invoice No. e-Way Bill No.
1400328620 172622670696
Supplier Invoice No. & Date.
1400328620  dt.
24-Nov-26
`);
    expect(spaced.invoiceNumber.value).toBe("1400328620");
    expect(spaced.ewayBillNumber.value).toBe("172622670696");

    const noEway = extractPurchaseInvoiceRefs(`
Invoice No.
CVFL/26-27/1377
Supplier Invoice No. & Date.
CVFL/26-27/1377  dt.
30-Oct-26
`);
    expect(noEway.invoiceNumber.value).toBe("CVFL/26-27/1377");
    expect(noEway.ewayBillNumber.value).toBeNull();

    // Trailing junk after spaced invoice+e-way (glued PDF text)
    const trailing = extractPurchaseInvoiceRefs(
      "Invoice No. e-Way Bill No. MH0026113992 232330552894 Supplier Invoice No. & Date.",
    );
    expect(trailing.invoiceNumber.value).toBe("MH0026113992");
    expect(trailing.ewayBillNumber.value).toBe("232330552894");
  });

  it("extracts Bill-from manufacturer and Buyer’s Order reference", () => {
    const mh = extractPurchaseInvoiceRefs(`
Supplier (Bill from)
Doehler India Private Limited
Plot No.3,Survey No.285,Raisoni Indl Park,
Invoice No. e-Way Bill No.
MH0026113992 232330552894
Supplier Invoice No. & Date.
MH0026113992
dt. 16-Nov-26
Buyer’s Order No.
GI/PO/53/26-27
`);
    expect(mh.manufacturerName.value).toMatch(/Doehler India/i);
    expect(mh.referenceNumber.value).toBe("GI/PO/53/26-27");
    expect(mh.invoiceNumber.value).toBe("MH0026113992");

    const cvfl = extractPurchaseInvoiceRefs(`
Supplier (Bill from)
CONFLUENCE VALLEY FLAVOURS PRIVATE LIMITED
Formerly Akras Flavours India Private Limited),
Invoice No.
CVFL/26-27/1377
Supplier Invoice No. & Date.
CVFL/26-27/1377 dt.
30-Oct-26
Buyer’s Order No.
AA/PO/A24/26-27
`);
    expect(cvfl.manufacturerName.value).toMatch(/CONFLUENCE VALLEY/i);
    expect(cvfl.referenceNumber.value).toBe("AA/PO/A24/26-27");
    expect(cvfl.invoiceNumber.value).toBe("CVFL/26-27/1377");
  });

  it("reads glued Tally purchase invoices (MH / CHN / CVFL layouts)", () => {
    const mh = extractTallyInvoiceLineFields(`
1 Flavour Vanilla 2525 1,99,626.00Kg998.13200.000 Kg33021010
Total ī2,35,558.68200.000 Kg
`);
    expect(mh.productName.value).toMatch(/Flavour Vanilla/i);
    expect(mh.quantity.value).toBe("200");
    expect(mh.rate.value).toBe("998.13");
    expect(mh.invoiceAmount.value).toBe("235558.68");

    const cvfl = extractTallyInvoiceLineFields(`
1 Flv.Oreo Black Rings IND1250604 12,200.00Kgs610.0020.000 Kgs33021010
Total ī14,396.0020.000 Kgs
`);
    expect(cvfl.productName.value).toMatch(/Oreo/i);
    expect(cvfl.quantity.value).toBe("20");
    expect(cvfl.rate.value).toBe("610");
    expect(cvfl.invoiceAmount.value).toBe("14396");

    const chn = extractTallyInvoiceLineFields(`
1 Culture FD-DVS CHN-11(50U) 51,219.00Pouch569.1090 Pouch30029030
Batch No : 3831839
2 Culture FD-DVS STI-13 200U 79,000.00Pouch1,580.0050 Pouch30029090
Batch No : 3849998
Total ī3,54,176.87330 Pouch
`);
    expect(chn.quantity.value).toBe("330");
    expect(chn.invoiceAmount.value).toBe("354176.87");
    expect(chn.batchNumber.value).toMatch(/3831839/);
  });

  it("fills header fields from real Tally purchase invoice dumps", async () => {
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const mh = readFileSync(
      resolve("tmp-invoices/Purchase_MH0026113992 (1).pdf.txt"),
      "utf8",
    );
    const refs = extractPurchaseInvoiceRefs(mh);
    expect(refs.invoiceNumber.value).toBe("MH0026113992");
    expect(refs.ewayBillNumber.value).toBe("232330552894");
    expect(refs.manufacturerName.value).toMatch(/Doehler India/i);
    expect(refs.referenceNumber.value).toBe("GI/PO/53/26-27");
  });

  it("flags invoice product when it does not match the PO product", () => {
    expect(normalizeCustomerPoProductName("Maltodextrine Powder")).toBe(
      "Sunmalt (Maltodextrin)",
    );
    expect(normalizeCustomerPoProductName("Dextrose Monohydrate")).toBe(
      "Dextrose Monohydrate",
    );
    expect(
      invoiceProductMatchesPoProduct("Dextrose Monohydrate", "Maltodextrine Powder"),
    ).toBe(false);
    expect(
      invoiceProductMatchesPoProduct("Sunmalt (Maltodextrin)", "Maltodextrine Powder"),
    ).toBe(true);
    expect(
      invoiceProductMatchesPoProduct("Maltodextrin Powder", "Sunmalt (Maltodextrin)"),
    ).toBe(true);
  });
});
