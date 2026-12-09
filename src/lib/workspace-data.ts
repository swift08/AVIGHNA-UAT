import type {
  DBInvoice,
  DBOrder,
  DBPayment,
  DBPurchaseOrder,
  DBSupplierPayment,
} from "./erp-service";

export const companies = [
  {
    id: "asian",
    name: "Asian Apex & Co.",
    short: "Asian Apex",
    logo: "/logos/logos/asian-apex.jpg",
    // Matches Asian Apex Tally exports (Purchase_9025 / AAC_S387).
    gstin: "29ACNPY2585M1ZF",
    invPrefix: "AA/S",
    pan: "ACNPY2585M",
    phone: "+91-9845000001",
    email: "billing@asianapex.com",
    address: "Plot 12, Peenya Industrial Area, Bengaluru-560058",
    state: "Karnataka",
    stateCode: "29",
    revenue: 0,
    growth: 0,
  },
  {
    id: "avighna",
    name: "Avighna Specialty Ingredients Pvt Ltd",
    short: "Avighna",
    logo: "/logos/logos/avighna.png",
    gstin: "29AAAAA0002A1Z2",
    invPrefix: "AV/S",
    pan: "AAAAA0002A",
    phone: "+91-9845000002",
    email: "billing@avighna.com",
    address: "No. 42, Industrial Growth Centre, Bengaluru-560100",
    state: "Karnataka",
    stateCode: "29",
    revenue: 0,
    growth: 0,
  },
  {
    id: "ganesh",
    name: "Ganesh Inc",
    short: "Ganesh Inc",
    logo: "/logos/logos/ganesh-inc.jpg",
    gstin: "29ACNPY2585M2ZE",
    invPrefix: "GI/S",
    pan: "ACNPY2585M",
    phone: "+91-7019477940",
    email: "ashita@ganeshinc.org",
    address:
      "No.1963, Sri Ganapa, Shani Mahatma Temple Street, BCCHS Layout, Raghuvanahalli, Thalagattapura, Bangalore-560109",
    state: "Karnataka",
    stateCode: "29",
    revenue: 0,
    growth: 0,
  },
  {
    id: "atharva",
    name: "Atharva Associates",
    short: "Atharva Associates",
    logo: "/logos/logos/atharva-associates.png",
    gstin: "29AAAAA0004A1Z4",
    invPrefix: "AT/S",
    pan: "AAAAA0004A",
    phone: "+91-9845000004",
    email: "billing@atharva.com",
    address: "Warehouse 7, Bommasandra Industrial Area, Bengaluru-560099",
    state: "Karnataka",
    stateCode: "29",
    revenue: 0,
    growth: 0,
  },
] as const;
export type CompanyId = "all" | (typeof companies)[number]["id"];

/** Supplier/product affinities transcribed from the supplied Tally purchase-history screenshots. */
export const supplierProductPreferences: Array<{
  companyId: Exclude<CompanyId, "all">;
  supplierNames: string[];
  productNames: string[];
}> = [
  {
    companyId: "asian",
    supplierNames: ["Gujarat Ambuja Export Limited", "Gujarat Ambuja Exports Ltd"],
    productNames: [
      "Dextrose Anhydrous (I.P Grade)",
      "Dextrose Monohydrate",
      "Liquid Glucose",
      "Liquid Glucose (LG)",
      "Liquid Glucose SFG",
      "Maize Starch Powder (Food Grade)",
      "Maltodextrine Powder",
      "Sorbitol SOL IP",
    ],
  },
  {
    companyId: "asian",
    supplierNames: ["Indras Agencies Private Limited", "Indras Agencies Pvt Ltd"],
    productNames: [
      "CHY-Max Powder Extra NB",
      "Culture FD-DVS CHN-11 200U",
      "Culture FD-DVS CHN-11 (50U)",
      "Culture FD-DVS CHN 19 (50U)",
      "Culture FD-DVS CHN-22 200U",
      "Culture FD-DVS CHN-22 (50U)",
      "Culture FD-DVS LHB-02 (50U)",
      "Culture FD-DVS R-704 (50U)",
      "Culture FD-DVS RST-776 200U",
      "Culture FD-DVS ST-12 200U",
      "Culture FD-DVS ST-12 (50U)",
      "Culture FD-DVS ST-13 200U",
      "Culture FD-DVS ST-13 (50U)",
      "Culture FD-DVS ST-14 200U",
      "Culture FD-DVS ST-14 (50U)",
      "Culture FD-DVS ST-15 200U",
      "Culture FD-DVS ST-15 (50U)",
      "Culture FD-Yoflex Express 1.0 200U",
      "FD DVS Culture ST-12 (500U)",
      "FD DVS Culture ST-13 (500U)",
    ],
  },
  {
    companyId: "asian",
    supplierNames: ["Isha Fine Chem"],
    productNames: ["Dextrose Monohydrate", "Liquid Glucose (LG)"],
  },
  {
    companyId: "asian",
    supplierNames: ["Sri Sai Krupa Enterprises"],
    productNames: [
      "Dextrose Anhydrous (I.P Grade)",
      "Dextrose Monohydrate",
      "Glyceryl Mono Stearate",
      "Liquid Glucose",
      "Liquid Glucose SFG",
      "Maize Starch B.P Grade",
      "Maltodextrine Powder",
      "Sorbitol SOL IP",
    ],
  },
  {
    companyId: "ganesh",
    supplierNames: ["Gujarat Ambuja Exports Ltd", "Gujarat Ambuja Export Limited"],
    productNames: [
      "Dextrose Monohydrate",
      "Liquid Glucose",
      "Liquid Glucose 82% Solid",
      "Maize Starch Powder (Food Grade)",
      "Malto Dextrin Powder",
    ],
  },
  {
    companyId: "ganesh",
    supplierNames: ["Doehler India Private Limited", "Doehler India Pvt Ltd"],
    productNames: ["Flavour Vanilla 2525", "Flv. Pista 901157"],
  },
  {
    companyId: "ganesh",
    supplierNames: ["Chemi Dyes Corporation"],
    productNames: ["Liquid Glucose"],
  },
  {
    companyId: "ganesh",
    supplierNames: ["Strategic Marketing and Research Team"],
    productNames: ["Xtreme 06"],
  },
  {
    companyId: "ganesh",
    supplierNames: ["Technovision Analytical"],
    productNames: ["Aqua Snap Total", "ETOUCH (Ensure Touch Luminometer)", "UltraSnap Swab"],
  },
  {
    companyId: "avighna",
    supplierNames: ["Camlin Fine Sciences Ltd", "Camlin Fine Sciences Limited"],
    productNames: ["Essential 4001 Paneer Coagulant"],
  },
  {
    companyId: "avighna",
    supplierNames: ["Isha Fine Chem"],
    productNames: ["Maize Starch Powder (Food Grade)"],
  },
  {
    companyId: "atharva",
    supplierNames: ["Molsyn Bioscience Private Limited", "Molsyn Bioscience Pvt Ltd"],
    productNames: ["Mango Butter 120799"],
  },
];

export type ThemeMode = "light" | "dark" | "system";
export function resolveMode(mode: ThemeMode, systemDark: boolean) {
  return mode === "system" ? (systemDark ? "dark" : "light") : mode;
}

export interface Order {
  id: string;
  customer: string;
  initials: string;
  company: string;
  amount: number;
  status: string;
  date: string;
  items: string;
  owner: string;
  transport_mode?: "Manufacturer Vehicle" | "Logistics / Assigned Vehicle" | undefined;
  assigned_vehicle?: string | undefined;
  assigned_driver?: string | undefined;
  assigned_driver_phone?: string | undefined;
}

export const orders: Order[] = [];

export function filterCompany<T extends { company: string } | { company_id: string }>(
  rows: T[],
  id: CompanyId,
) {
  if (id === "all") return rows;
  return rows.filter((row) => ("company" in row ? row.company === id : row.company_id === id));
}

export function companyRevenue(id: CompanyId) {
  return companies
    .filter((c) => id === "all" || c.id === id)
    .reduce((sum, c) => sum + c.revenue, 0);
}

export const money = (value: number) => "₹" + Math.round(value).toLocaleString("en-IN");

/** Mask financial amounts when the viewer lacks finance.view_amounts. */
export const displayMoney = (value: number, canView: boolean) =>
  canView ? money(value) : "—";

export interface TaskItem {
  id: number | string;
  name: string;
  company: string;
  due: string;
  person: string;
  priority: string;
  done: boolean;
}

export const initialTasks: TaskItem[] = [];

export interface ProductItem {
  name: string;
  code: string;
  company: string;
  onhand: number;
  reserved: number;
  unit: string;
  category: string;
}

export const products: ProductItem[] = [];

/**
 * Browser-only Tally export sample records. These are included in a download only
 * when explicitly selected; they are never written to Supabase or business pages.
 */
export const tallyExportDemoTransactions: Array<{
  companyId: Exclude<CompanyId, "all">;
  purchaseOrders: DBPurchaseOrder[];
  customerOrders: DBOrder[];
  invoices: DBInvoice[];
  customerPayments: DBPayment[];
  supplierPayments: DBSupplierPayment[];
}> = [
  {
    companyId: "asian",
    /**
     * Item-invoice layout like Ganesh Inc Purchase screen:
     * Party + IGST Purchase @ 18% + Batch No + Input IGST + Round Off.
     * Batch A (AAC-GST 01–02) + Batch B (AAC-GST 03–04) for Test company depth.
     */
    purchaseOrders: [
      {
        id: "AA/PO/AAC-GST/01",
        company_id: "asian",
        supplier_name: "Doehler India Private Limited",
        product_name: "Flavour Vanilla 2525",
        quantity: 200,
        received_quantity: 200,
        unit: "Kg",
        unit_price: 998.13,
        total_amount: 199626,
        paid_amount: 50000,
        status: "Received",
        notes: JSON.stringify({
          // Matches Ganesh Inc Purchase screen (MH0026109630) + Purchase_9025 party fields.
          text: "",
          invoiceNumber: "MH0026109630",
          invoiceDate: "2026-08-24",
          invoiceAmount: 199626,
          batchNumber: "0010531909",
          supplierGstin: "27AABCD1234A1Z5",
          supplierAddress: [
            "Doehler India Private Limited",
            "Industrial Area, Maharashtra",
          ],
        }),
        created_at: "2026-12-31T09:00:00.000Z",
        eta: "2026-12-31",
      },
      {
        id: "AA/PO/AAC-GST/02",
        company_id: "asian",
        supplier_name: "Gujarat Ambuja Export Limited",
        product_name: "Dextrose Monohydrate",
        quantity: 20,
        received_quantity: 20,
        unit: "Kg",
        unit_price: 80.17,
        total_amount: 1603.4,
        paid_amount: 500,
        status: "Received",
        notes: JSON.stringify({
          text: "IGST purchase sample 2",
          invoiceNumber: "SUP-INV-AAC-GST-02",
          invoiceDate: "2026-12-31",
          invoiceAmount: 1603.4,
          batchNumber: "KA/2627025",
        }),
        created_at: "2026-12-31T09:05:00.000Z",
        eta: "2026-12-31",
      },
      {
        id: "AA/PO/AAC-GST/03",
        company_id: "asian",
        supplier_name: "Tata Chemicals Limited",
        product_name: "Sorbitol Liquid",
        quantity: 500,
        received_quantity: 500,
        unit: "Kg",
        unit_price: 72.5,
        total_amount: 36250,
        paid_amount: 12000,
        status: "Received",
        notes: JSON.stringify({
          text: "Batch B IGST purchase",
          invoiceNumber: "SUP-INV-AAC-GST-03",
          invoiceDate: "2026-12-31",
          invoiceAmount: 36250,
          batchNumber: "TC/SOR/2627/11",
        }),
        created_at: "2026-12-31T11:00:00.000Z",
        eta: "2026-12-31",
      },
      {
        id: "AA/PO/AAC-GST/04",
        company_id: "asian",
        supplier_name: "Aarti Industries Limited",
        product_name: "Citric Acid",
        quantity: 100,
        received_quantity: 100,
        unit: "Kg",
        unit_price: 145,
        total_amount: 14500,
        paid_amount: 5000,
        status: "Received",
        notes: JSON.stringify({
          text: "Batch B IGST purchase 2",
          invoiceNumber: "SUP-INV-AAC-GST-04",
          invoiceDate: "2026-12-31",
          invoiceAmount: 14500,
          batchNumber: "AI/CA/2627/44",
        }),
        created_at: "2026-12-31T11:05:00.000Z",
        eta: "2026-12-31",
      },
    ],
    customerOrders: [
      {
        id: "ORD-AAC-GST-01",
        company_id: "asian",
        customer_name: "PAGARIYA FOOD PRODUCTS PVT LTD",
        status: "Approved",
        subtotal: 1250,
        discount: 0,
        tax: 0,
        total_amount: 1250,
        items_summary: "Dextrose Monohydrate · 10 Kg",
        items_count: 1,
        delivery_address: "IGST sales demo delivery",
        expected_delivery: "2026-12-31",
        shortage_approved: false,
        created_at: "2026-12-31T09:15:00.000Z",
        order_source: "verbal",
        line_items: [
          {
            product_name: "Dextrose Monohydrate",
            quantity: 10,
            unit: "Kg",
            unit_price: 125,
            total_price: 1250,
          },
        ],
      },
      {
        id: "ORD-AAC-GST-02",
        company_id: "asian",
        customer_name: "Britannia Industries Ltd",
        status: "Approved",
        subtotal: 4500,
        discount: 0,
        tax: 0,
        total_amount: 4500,
        items_summary: "Sorbitol Liquid · 30 Kg · Citric Acid · 5 Kg",
        items_count: 2,
        delivery_address: "IGST sales sample delivery",
        expected_delivery: "2026-12-31",
        shortage_approved: false,
        created_at: "2026-12-31T09:20:00.000Z",
        order_source: "customer_po",
        line_items: [
          {
            product_name: "Sorbitol Liquid",
            quantity: 30,
            unit: "Kg",
            unit_price: 95,
            total_price: 2850,
          },
          {
            product_name: "Citric Acid",
            quantity: 5,
            unit: "Kg",
            unit_price: 330,
            total_price: 1650,
          },
        ],
      },
      {
        id: "ORD-AAC-GST-03",
        company_id: "asian",
        customer_name: "ITC Limited",
        status: "Approved",
        subtotal: 8800,
        discount: 0,
        tax: 0,
        total_amount: 8800,
        items_summary: "Flavour Vanilla 2525 · 8 Kg",
        items_count: 1,
        delivery_address: "ITC Foods Bengaluru warehouse",
        expected_delivery: "2026-12-31",
        shortage_approved: false,
        created_at: "2026-12-31T11:10:00.000Z",
        order_source: "verbal",
        line_items: [
          {
            product_name: "Flavour Vanilla 2525",
            quantity: 8,
            unit: "Kg",
            unit_price: 1100,
            total_price: 8800,
          },
        ],
      },
      {
        id: "ORD-AAC-GST-04",
        company_id: "asian",
        customer_name: "Parle Products Pvt Ltd",
        status: "Approved",
        subtotal: 6200,
        discount: 0,
        tax: 0,
        total_amount: 6200,
        items_summary: "Dextrose Monohydrate · 40 Kg · Citric Acid · 4 Kg",
        items_count: 2,
        delivery_address: "Parle Mumbai plant",
        expected_delivery: "2026-12-31",
        shortage_approved: false,
        created_at: "2026-12-31T11:15:00.000Z",
        order_source: "customer_po",
        line_items: [
          {
            product_name: "Dextrose Monohydrate",
            quantity: 40,
            unit: "Kg",
            unit_price: 125,
            total_price: 5000,
          },
          {
            product_name: "Citric Acid",
            quantity: 4,
            unit: "Kg",
            unit_price: 300,
            total_price: 1200,
          },
        ],
      },
    ],
    invoices: [
      {
        id: "INV-AAC-GST-01",
        company_id: "asian",
        order_id: "ORD-AAC-GST-01",
        customer_name: "PAGARIYA FOOD PRODUCTS PVT LTD",
        amount: 1250,
        paid_amount: 400,
        remaining_amount: 850,
        due_date: "2026-12-16",
        status: "Partially Paid",
        created_at: "2026-12-31T09:30:00.000Z",
        eway_bill_no: "192639263708",
        eway_details: {
          needed: true,
          billNumber: "192639263708",
          billDate: "2026-12-09",
          irn: "e88370c90e807edf1c110a9c5804d75aa234bdd809592fb1977a5b119cef7506",
          ackNo: "112634005349914",
          ackDate: "2026-12-09 11:48:00",
          signedQrPayload:
            "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJOSUMifQ.signature",
          toGstin: "29AAHCS3832N1ZS",
        },
      },
      {
        id: "INV-AAC-GST-02",
        company_id: "asian",
        order_id: "ORD-AAC-GST-02",
        customer_name: "Britannia Industries Ltd",
        amount: 4500,
        paid_amount: 1500,
        remaining_amount: 3000,
        due_date: "2026-12-28",
        status: "Partially Paid",
        created_at: "2026-12-31T09:35:00.000Z",
      },
      {
        id: "INV-AAC-GST-03",
        company_id: "asian",
        order_id: "ORD-AAC-GST-03",
        customer_name: "ITC Limited",
        amount: 8800,
        paid_amount: 3000,
        remaining_amount: 5800,
        due_date: "2026-12-31",
        status: "Partially Paid",
        created_at: "2026-12-31T11:20:00.000Z",
      },
      {
        id: "INV-AAC-GST-04",
        company_id: "asian",
        order_id: "ORD-AAC-GST-04",
        customer_name: "Parle Products Pvt Ltd",
        amount: 6200,
        paid_amount: 2000,
        remaining_amount: 4200,
        due_date: "2026-12-31",
        status: "Partially Paid",
        created_at: "2026-12-31T11:25:00.000Z",
      },
    ],
    customerPayments: [
      {
        id: "PAY-RECEIPT-AAC-GST-01",
        company_id: "asian",
        invoice_id: "INV-AAC-GST-01",
        amount: 400,
        payment_method: "Bank Transfer",
        reference_number: "AAC-GST-UTR-01",
        notes: "IGST format customer receipt",
        created_at: "2026-12-31T10:00:00.000Z",
      },
      {
        id: "PAY-RECEIPT-AAC-GST-02",
        company_id: "asian",
        invoice_id: "INV-AAC-GST-02",
        amount: 1500,
        payment_method: "Bank Transfer",
        reference_number: "AAC-GST-UTR-02",
        notes: "IGST format customer receipt 2",
        created_at: "2026-12-31T10:05:00.000Z",
      },
      {
        id: "PAY-RECEIPT-AAC-GST-03",
        company_id: "asian",
        invoice_id: "INV-AAC-GST-03",
        amount: 3000,
        payment_method: "Bank Transfer",
        reference_number: "AAC-GST-UTR-03",
        notes: "ITC partial receipt",
        created_at: "2026-12-31T11:30:00.000Z",
      },
      {
        id: "PAY-RECEIPT-AAC-GST-04",
        company_id: "asian",
        invoice_id: "INV-AAC-GST-04",
        amount: 2000,
        payment_method: "Cash",
        reference_number: "AAC-GST-CASH-04",
        notes: "Parle cash receipt",
        created_at: "2026-12-31T11:35:00.000Z",
      },
    ],
    supplierPayments: [
      {
        id: "PAY-SUPPLIER-AAC-GST-01",
        company_id: "asian",
        purchase_order_id: "AA/PO/AAC-GST/01",
        supplier_name: "Doehler India Private Limited",
        amount: 50000,
        payment_method: "Cheque",
        reference_number: "AAC-GST-CHQ-01",
        paid_to: "Doehler India Private Limited",
        paid_date: "2026-12-31",
        notes: "IGST format supplier cheque payment",
        created_at: "2026-12-31T10:15:00.000Z",
      },
      {
        id: "PAY-SUPPLIER-AAC-GST-02",
        company_id: "asian",
        purchase_order_id: "AA/PO/AAC-GST/02",
        supplier_name: "Gujarat Ambuja Export Limited",
        amount: 500,
        payment_method: "Cheque",
        reference_number: "AAC-GST-CHQ-02",
        paid_to: "Gujarat Ambuja Export Limited",
        paid_date: "2026-12-31",
        notes: "IGST format supplier payment 2",
        created_at: "2026-12-31T10:20:00.000Z",
      },
      {
        id: "PAY-SUPPLIER-AAC-GST-03",
        company_id: "asian",
        purchase_order_id: "AA/PO/AAC-GST/03",
        supplier_name: "Tata Chemicals Limited",
        amount: 12000,
        payment_method: "Bank Transfer",
        reference_number: "AAC-GST-UTR-S03",
        paid_to: "Tata Chemicals Limited",
        paid_date: "2026-12-31",
        notes: "Tata Chemicals partial payment",
        created_at: "2026-12-31T11:40:00.000Z",
      },
      {
        id: "PAY-SUPPLIER-AAC-GST-04",
        company_id: "asian",
        purchase_order_id: "AA/PO/AAC-GST/04",
        supplier_name: "Aarti Industries Limited",
        amount: 5000,
        payment_method: "Cheque",
        reference_number: "AAC-GST-CHQ-04",
        paid_to: "Aarti Industries Limited",
        paid_date: "2026-12-31",
        notes: "Aarti Industries partial payment",
        created_at: "2026-12-31T11:45:00.000Z",
      },
    ],
  },
];
