import { describe, expect, it } from "vitest";
import { buildTallyImportXml } from "@/lib/tally-xml-export";
import { tallyExportDemoTransactions } from "@/lib/workspace-data";

/**
 * Assert export shape matches Asian Apex TallyPrime samples:
 * Purchase_9025.xml, AAC_S387_26-27.xml, Payment_119.xml, Receipt_185.xml
 */
describe("Tally export vs Asian Apex sample format", () => {
  it("emits Sales with Invoice Voucher View + IRN/Ack/QR like AAC_S387", () => {
    const demo = tallyExportDemoTransactions.find((e) => e.companyId === "asian");
    expect(demo).toBeTruthy();
    if (!demo) return;

    const { xml, voucherCount } = buildTallyImportXml({
      companyName: "M/s Asian Apex & Company(2021-22)",
      companyGstin: "29ACNPY2585M1ZF",
      companyState: "Karnataka",
      selected: {
        purchaseOrders: false,
        customerOrders: false,
        receivables: true,
        payables: false,
      },
      salesLedger: "IGST Sales @ 18%",
      purchaseLedger: "IGST Purchase @ 18%",
      cashLedger: "Cash",
      bankLedger: "Bank",
      gstRatePercent: 18,
      gstMode: "igst",
      purchaseOrders: [],
      customerOrders: demo.customerOrders,
      invoices: demo.invoices,
      invoiceLookups: demo.invoices,
      customerPayments: demo.customerPayments,
      supplierPayments: [],
    });

    expect(voucherCount).toBeGreaterThan(0);
    expect(xml).toContain('VCHTYPE="Sales"');
    expect(xml).toContain('OBJVIEW="Invoice Voucher View"');
    expect(xml).toContain("<VOUCHERTYPENAME>Sales</VOUCHERTYPENAME>");
    expect(xml).toContain("<ISINVOICE>Yes</ISINVOICE>");
    expect(xml).toContain("<CMPGSTIN>29ACNPY2585M1ZF</CMPGSTIN>");
    expect(xml).toContain("<GSTREGISTRATIONTYPE>Regular</GSTREGISTRATIONTYPE>");
    expect(xml).toContain("<REFERENCEDATE>");
    expect(xml).toContain("<IRN>e88370c90e807edf1c110a9c5804d75aa234bdd809592fb1977a5b119cef7506</IRN>");
    expect(xml).toContain("<IRNACKNO>112634005349914</IRNACKNO>");
    expect(xml).toContain("<IRNACKDATE>20261209</IRNACKDATE>");
    expect(xml).toContain("<IRNQRCODE>eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9");
    expect(xml).toContain("<IRNIRPSOURCE>NIC1</IRNIRPSOURCE>");
    expect(xml).toContain("<EWAYBILLDETAILS.LIST>");
    expect(xml).toContain("<BILLNUMBER>1926 3926 3708</BILLNUMBER>");
    expect(xml).toContain("<ALLINVENTORYENTRIES.LIST>");
    expect(xml).toContain("<LEDGERENTRIES.LIST>");
    expect(xml).toContain("<VCHENTRYMODE>Item Invoice</VCHENTRYMODE>");
  });

  it("emits Purchase as Invoice Voucher View like Purchase_9025", () => {
    const demo = tallyExportDemoTransactions.find((e) => e.companyId === "asian");
    expect(demo).toBeTruthy();
    if (!demo) return;

    const { xml } = buildTallyImportXml({
      companyName: "M/s Asian Apex & Company(2021-22)",
      companyGstin: "29ACNPY2585M1ZF",
      companyState: "Karnataka",
      companyAddress: [
        '#1963/A,"Sri Ganapa",BCCHS Layout,',
        "Raghuvanahalli, Bangalore-560109",
      ],
      selected: {
        purchaseOrders: false,
        customerOrders: false,
        receivables: false,
        payables: true,
      },
      salesLedger: "IGST Sales @ 18%",
      purchaseLedger: "IGST Purchase @ 18%",
      cashLedger: "Cash",
      bankLedger: "Bank",
      gstRatePercent: 18,
      gstMode: "igst",
      purchaseOrders: demo.purchaseOrders,
      customerOrders: [],
      invoices: [],
      customerPayments: [],
      supplierPayments: demo.supplierPayments,
    });

    expect(xml).toContain('VCHTYPE="Purchase"');
    expect(xml).toContain('OBJVIEW="Invoice Voucher View"');
    expect(xml).toContain("<ISINVOICE>Yes</ISINVOICE>");
    expect(xml).toContain("<ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>");
    expect(xml).toContain("<ALLINVENTORYENTRIES.LIST>");
    expect(xml).toMatch(/<AMOUNT>-[0-9.]+<\/AMOUNT>/); // purchase inventory negative
    expect(xml).toContain("<BASICBUYERNAME>M/s Asian Apex &amp; Company(2021-22)</BASICBUYERNAME>");
    expect(xml).toContain("<VATEXPAMOUNT>");
    expect(xml).toContain("<BATCHNAME>0010531909</BATCHNAME>");
    expect(xml).toContain("<LEDGERNAME>IGST Purchase @ 18%</LEDGERNAME>");
    expect(xml).toContain("<LEDGERNAME>Input IGST @ 18%</LEDGERNAME>");
    expect(xml).toContain("<LEDGERNAME>Round Off</LEDGERNAME>");
    expect(xml).toContain("<PARTYGSTIN>");
    expect(xml).toContain("<BASICBUYERADDRESS.LIST");
    expect(xml).toContain("<CONSIGNEEGSTIN>29ACNPY2585M1ZF</CONSIGNEEGSTIN>");
  });

  it("emits Receipt/Payment as Accounting Voucher View like Receipt_185 / Payment_119", () => {
    const demo = tallyExportDemoTransactions.find((e) => e.companyId === "asian");
    expect(demo).toBeTruthy();
    if (!demo) return;

    const { xml } = buildTallyImportXml({
      companyName: "M/s Asian Apex & Company(2021-22)",
      companyGstin: "29ACNPY2585M1ZF",
      companyState: "Karnataka",
      selected: {
        purchaseOrders: false,
        customerOrders: false,
        receivables: true,
        payables: true,
      },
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

    expect(xml).toContain('VCHTYPE="Receipt"');
    expect(xml).toContain('VCHTYPE="Payment"');
    expect(xml).toContain('OBJVIEW="Accounting Voucher View"');
    expect(xml).toContain("<ALLLEDGERENTRIES.LIST>");
    expect(xml).toContain("<BILLALLOCATIONS.LIST>");
  });
});
