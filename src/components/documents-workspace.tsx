import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Download,
  Eye,
  FileImage,
  FileText,
  FolderOpen,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useWorkspace } from "./workspace-provider";
import { DocumentExtractReviewSheet } from "./document-extract-review";
import { companies, tallyExportDemoTransactions, type CompanyId } from "@/lib/workspace-data";
import {
  fetchOrders,
  fetchPurchaseOrders,
  fetchInvoices,
  fetchPayments,
  fetchAllSupplierPayments,
} from "@/lib/erp-service";
import {
  buildTallyImportXml,
  buildTallyMastersImportXml,
  tallyGstDutyLedgers,
  type TallyExportKind,
  type TallyLedgerMaster,
  type TallyStockItemMaster,
  type TallyUnitMaster,
} from "@/lib/tally-xml-export";
import {
  DOCUMENT_CATEGORIES,
  deleteDocument,
  fetchDocuments,
  uploadableCategoriesForRole,
  visibleCategoriesForRole,
  type DocumentCategory,
  type DocumentRecord,
} from "@/lib/documents-service";

function formatSize(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function downloadXmlFile(contents: string, filename: string) {
  const blob = new Blob([contents], { type: "application/xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function DocumentsWorkspace({ tallyExportPage = false }: { tallyExportPage?: boolean }) {
  const { company, currentUser } = useWorkspace();
  const role = currentUser?.role;

  const visibleCategories = useMemo(() => visibleCategoriesForRole(role), [role]);
  const uploadableCategories = useMemo(() => uploadableCategoriesForRole(role), [role]);

  const [activeCategory, setActiveCategory] = useState<DocumentCategory | "all">("all");
  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const canExportTally = role === "super_admin" || role === "accounts" || role === "supervisor";
  const [exportOpen, setExportOpen] = useState(false);
  const [exportCompany, setExportCompany] = useState<CompanyId | "">(company === "all" ? "" : company);
  const [tallyCompanyName, setTallyCompanyName] = useState("");
  const [exportFromDate, setExportFromDate] = useState("");
  const [exportToDate, setExportToDate] = useState("");
  const [exportTallyDemoOnly, setExportTallyDemoOnly] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [exportSelection, setExportSelection] = useState<Record<TallyExportKind, boolean>>({
    purchaseOrders: true,
    customerOrders: true,
    receivables: true,
    payables: true,
  });
  const [salesLedger, setSalesLedger] = useState("IGST Sales @ 18%");
  const [purchaseLedger, setPurchaseLedger] = useState("IGST Purchase @ 18%");
  const [cashLedger, setCashLedger] = useState("Cash");
  const [bankLedger, setBankLedger] = useState("Bank");

  // Upload sheet state
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadCategory, setUploadCategory] = useState<DocumentCategory>(
    uploadableCategories[0]?.id || "coa",
  );
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadCompany, setUploadCompany] = useState<CompanyId>(company);
  const [uploadNotes, setUploadNotes] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  // OCR confirm sheet
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewFile, setReviewFile] = useState<File | null>(null);
  const [reviewCategory, setReviewCategory] = useState<DocumentCategory>("coa");
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewCompany, setReviewCompany] = useState<CompanyId>(company);
  const [reviewNotes, setReviewNotes] = useState("");

  // Preview state
  const [previewDoc, setPreviewDoc] = useState<DocumentRecord | null>(null);

  useEffect(() => {
    setUploadCompany(company);
  }, [company]);

  useEffect(() => {
    setExportCompany(company === "all" ? "" : company);
    setTallyCompanyName("");
    setExportTallyDemoOnly(false);
  }, [company]);

  useEffect(() => {
    if (uploadableCategories.length > 0 && !uploadableCategories.some((c) => c.id === uploadCategory)) {
      setUploadCategory(uploadableCategories[0]!.id);
    }
  }, [uploadableCategories, uploadCategory]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchDocuments(company, role);
      setDocs(list);
    } catch (err) {
      console.error("Failed to load documents:", err);
    } finally {
      setLoading(false);
    }
  }, [company, role]);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return docs.filter((d) => {
      if (activeCategory !== "all" && d.category !== activeCategory) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.file_name.toLowerCase().includes(q) ||
        (d.notes || "").toLowerCase().includes(q) ||
        d.uploaded_by.toLowerCase().includes(q)
      );
    });
  }, [docs, activeCategory, search]);

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadTitle.trim()) {
      toast.error("Please enter a document title");
      return;
    }
    if (!uploadFile) {
      toast.error("Please choose a PDF or image file");
      return;
    }
    if (!role) return;

    setReviewFile(uploadFile);
    setReviewCategory(uploadCategory);
    setReviewTitle(uploadTitle.trim());
    setReviewCompany(uploadCompany);
    setReviewNotes(uploadNotes.trim());
    setUploadOpen(false);
    setReviewOpen(true);
  };

  const handleReviewCompleted = async () => {
    setUploadTitle("");
    setUploadNotes("");
    setUploadFile(null);
    setReviewFile(null);
    await load();
  };

  const handleDelete = async (doc: DocumentRecord) => {
    if (!window.confirm(`Permanently delete "${doc.title}"?`)) return;
    try {
      await deleteDocument(doc, {
        ...(role ? { role } : {}),
        ...(currentUser?.name ? { actorName: currentUser.name } : {}),
      });
      toast.success("Document deleted");
      setDocs((prev) => prev.filter((d) => d.id !== doc.id));
      if (previewDoc?.id === doc.id) setPreviewDoc(null);
    } catch (err) {
      toast.error("Could not delete document", {
        description: err instanceof Error ? err.message : "Delete failed.",
      });
    }
  };

  const handleExportToTally = async () => {
    if (!exportCompany) {
      toast.error("Choose one company to export", {
        description: "Tally imports transactions into one company at a time.",
      });
      return;
    }
    if (!Object.values(exportSelection).some(Boolean)) {
      toast.error("Select at least one transaction type");
      return;
    }
    if (exportFromDate && exportToDate && exportFromDate > exportToDate) {
      toast.error("The start date must be on or before the end date");
      return;
    }
    setExportBusy(true);
    try {
      const companyId = exportCompany as CompanyId;
      const demoData = exportTallyDemoOnly
        ? tallyExportDemoTransactions.find((entry) => entry.companyId === companyId)
        : undefined;
      const savedRecords = exportTallyDemoOnly
        ? undefined
        : await Promise.all([
            exportSelection.purchaseOrders || exportSelection.payables ? fetchPurchaseOrders(companyId) : Promise.resolve([]),
            exportSelection.customerOrders ? fetchOrders(companyId) : Promise.resolve([]),
            exportSelection.receivables ? fetchInvoices(companyId) : Promise.resolve([]),
            exportSelection.receivables ? fetchPayments(companyId) : Promise.resolve([]),
            exportSelection.payables ? fetchAllSupplierPayments(companyId) : Promise.resolve([]),
          ]);
      const purchaseOrders = demoData?.purchaseOrders || savedRecords?.[0] || [];
      const customerOrders = demoData?.customerOrders || savedRecords?.[1] || [];
      const invoices = demoData?.invoices || savedRecords?.[2] || [];
      const customerPayments = demoData?.customerPayments || savedRecords?.[3] || [];
      const supplierPayments = demoData?.supplierPayments || savedRecords?.[4] || [];
      const companyMeta = companies.find((item) => item.id === companyId);
      const companyName = tallyCompanyName.trim() || companyMeta?.name || companyId;
      const result = buildTallyImportXml({
        companyName,
        companyGstin: companyMeta?.gstin,
        companyState: companyMeta?.state || "Karnataka",
        dateFrom: exportFromDate || undefined,
        dateTo: exportToDate || undefined,
        selected: exportSelection,
        salesLedger: salesLedger.trim() || "IGST Sales @ 18%",
        purchaseLedger: purchaseLedger.trim() || "IGST Purchase @ 18%",
        cashLedger: cashLedger.trim() || "Cash",
        bankLedger: bankLedger.trim() || "Bank",
        gstRatePercent: 18,
        gstMode: "igst",
        purchaseOrders,
        customerOrders,
        invoices,
        invoiceLookups: invoices,
        customerPayments,
        supplierPayments,
      });
      if (!result.voucherCount) {
        toast.error("No matching transactions to export");
        return;
      }
      const exportDate = new Date().toISOString().slice(0, 10);
      if (demoData) {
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
        const addStockItem = (name: string, unit: string) => {
          const itemName = name.trim();
          const unitName = addUnit(unit);
          if (itemName) stockItemsByKey.set(`${itemName.toLowerCase()}|${unitName.toLowerCase()}`, { name: itemName, unit: unitName });
        };

        if (exportSelection.customerOrders || exportSelection.receivables) {
          const customers = new Set([
            ...demoData.customerOrders.map((order) => order.customer_name),
            ...demoData.invoices.map((invoice) => invoice.customer_name),
          ]);
          for (const name of customers) ledgers.push({ name, parent: "Sundry Debtors" });
        }
        if (exportSelection.purchaseOrders || exportSelection.payables) {
          const suppliers = new Set([
            ...demoData.purchaseOrders.map((order) => order.supplier_name),
            ...demoData.supplierPayments.map((payment) => payment.supplier_name),
          ]);
          for (const name of suppliers) ledgers.push({ name, parent: "Sundry Creditors" });
        }
        if (exportSelection.customerOrders || exportSelection.receivables) {
          ledgers.push({ name: salesLedger.trim() || "IGST Sales @ 18%", parent: "Sales Accounts" });
        }
        if (exportSelection.purchaseOrders || exportSelection.payables) {
          ledgers.push({
            name: purchaseLedger.trim() || "IGST Purchase @ 18%",
            parent: "Purchase Accounts",
          });
        }
        if (exportSelection.receivables || exportSelection.payables) {
          ledgers.push(...tallyGstDutyLedgers({ gstMode: "igst", gstRatePercent: 18 }));
        }
        if (exportSelection.customerOrders || exportSelection.purchaseOrders) {
          if (exportSelection.customerOrders) {
            for (const order of demoData.customerOrders) {
              for (const line of order.line_items || []) addStockItem(line.product_name, line.unit || "Kg");
            }
          }
          if (exportSelection.purchaseOrders) {
            for (const order of demoData.purchaseOrders) addStockItem(order.product_name, order.unit || "Kg");
          }
        }
        if (exportSelection.receivables || exportSelection.payables) {
          const hasNonCashPayments =
            (exportSelection.receivables && demoData.customerPayments.some((payment) => !/cash/i.test(payment.payment_method))) ||
            (exportSelection.payables && demoData.supplierPayments.some((payment) => !/cash/i.test(payment.payment_method)));
          const hasCashPayments =
            (exportSelection.receivables && demoData.customerPayments.some((payment) => /cash/i.test(payment.payment_method))) ||
            (exportSelection.payables && demoData.supplierPayments.some((payment) => /cash/i.test(payment.payment_method)));
          if (hasNonCashPayments) ledgers.push({ name: bankLedger.trim() || "Bank", parent: "Bank Accounts" });
          if (hasCashPayments) ledgers.push({ name: cashLedger.trim() || "Cash", parent: "Cash-in-Hand" });
        }
        const uniqueLedgers = [...new Map(ledgers.map((ledger) => [`${ledger.name.toLowerCase()}|${ledger.parent.toLowerCase()}`, ledger])).values()];
        const mastersXml = buildTallyMastersImportXml({
          companyName,
          ledgers: uniqueLedgers,
          stockItems: [...stockItemsByKey.values()],
          units: [...unitsByName.values()],
        });
        downloadXmlFile(mastersXml, `tally-masters-${companyId}-${exportDate}.xml`);
      }
      downloadXmlFile(result.xml, `tally-transactions-${companyId}-${exportDate}.xml`);
      setExportOpen(false);
      toast.success(`Exported ${result.voucherCount} Tally vouchers`, {
        description: result.skippedOrderCount
          ? `${result.skippedOrderCount} customer order(s) without saved item lines were skipped.`
          : demoData
            ? "Downloaded Masters and Transactions XML. In TallyPrime, import Masters first, then Transactions."
            : "Transactions XML downloaded. Import it in TallyPrime under Import → Transactions.",
      });
    } catch (err) {
      toast.error("Could not export Tally XML", {
        description: err instanceof Error ? err.message : "The export could not be generated.",
      });
    } finally {
      setExportBusy(false);
    }
  };

  const tallyExportControls = (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="drawer-field">
          Company to export
          <select
            value={exportCompany}
            onChange={(event) => {
              setExportCompany(event.target.value as CompanyId | "");
              setTallyCompanyName("");
              setExportTallyDemoOnly(false);
            }}
            required
          >
            <option value="">Select company</option>
            {companies.map((item) => (
              <option key={item.id} value={item.id}>{item.name}</option>
            ))}
          </select>
          <span className="mt-1 block text-[11px] text-muted-foreground">
            Export one company at a time.
          </span>
        </label>

        <label className="drawer-field">
          TallyPrime company name
          <input
            value={tallyCompanyName || companies.find((item) => item.id === exportCompany)?.name || ""}
            onChange={(event) => setTallyCompanyName(event.target.value)}
            placeholder="Enter the exact company name in TallyPrime"
          />
          <span className="mt-1 block text-[11px] text-muted-foreground">
            Must match the company name in TallyPrime exactly.
          </span>
        </label>
      </div>

      <div>
        <h3 className="mb-2 text-xs font-bold">Voucher date range</h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="drawer-field">
            From date
            <input type="date" value={exportFromDate} onChange={(event) => setExportFromDate(event.target.value)} />
          </label>
          <label className="drawer-field">
            To date
            <input type="date" value={exportToDate} onChange={(event) => setExportToDate(event.target.value)} />
          </label>
        </div>
        <p className="mt-1 text-[11px] text-muted-foreground">Dates are inclusive. Leave both blank to include all available dates.</p>
      </div>

      <label className={`flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3 ${exportCompany !== "asian" ? "opacity-60" : ""}`}>
        <input
          type="checkbox"
          checked={exportTallyDemoOnly}
          disabled={exportCompany !== "asian"}
          onChange={(event) => setExportTallyDemoOnly(event.target.checked)}
          className="mt-0.5 size-4 accent-primary"
        />
        <span>
          <span className="block text-xs font-semibold">Export demo transactions only</span>
          <span className="mt-0.5 block text-[11px] text-muted-foreground">
            Downloads Masters + Transactions XML in Asian Apex TallyPrime format (same Import Data layout as Payment_119 / Receipt_185 / AAC_S* / Purchase_* exports). Sample set is dated 31 Dec 2026 for Educational mode. Set company name exactly (e.g. Test or M/s Asian Apex & Company(2021-22)). Import Masters first, then Transactions.
          </span>
        </span>
      </label>

      <fieldset className="space-y-2">
        <legend className="mb-2 text-xs font-bold">Transactions to include</legend>
        {([
          ["purchaseOrders", "Purchase orders", "Supplier orders with product, quantity, and rate."],
          ["customerOrders", "Customer sales orders", "Customer orders with their saved product lines."],
          ["receivables", "Receivables", "Sales invoices and customer receipts, linked by bill reference."],
          ["payables", "Payables", "Received supplier invoices and recorded supplier payments."],
        ] as Array<[TallyExportKind, string, string]>).map(([key, label, description]) => (
          <label key={key} className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3">
            <input
              type="checkbox"
              checked={exportSelection[key]}
              onChange={(event) => setExportSelection((current) => ({ ...current, [key]: event.target.checked }))}
              className="mt-0.5 size-4 accent-primary"
            />
            <span>
              <span className="block text-xs font-semibold">{label}</span>
              <span className="mt-0.5 block text-[11px] text-muted-foreground">{description}</span>
            </span>
          </label>
        ))}
      </fieldset>

      <details className="rounded-lg border border-border p-3">
        <summary className="cursor-pointer text-xs font-semibold">Tally ledger names</summary>
        <p className="mt-2 text-[11px] text-muted-foreground">Match these names to ledgers already set up in TallyPrime.</p>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="drawer-field !gap-1">Sales ledger<input value={salesLedger} onChange={(event) => setSalesLedger(event.target.value)} /></label>
          <label className="drawer-field !gap-1">Purchase ledger<input value={purchaseLedger} onChange={(event) => setPurchaseLedger(event.target.value)} /></label>
          <label className="drawer-field !gap-1">Cash ledger<input value={cashLedger} onChange={(event) => setCashLedger(event.target.value)} /></label>
          <label className="drawer-field !gap-1">Bank ledger<input value={bankLedger} onChange={(event) => setBankLedger(event.target.value)} /></label>
        </div>
      </details>

      <div className="rounded-lg border border-amber-300/70 bg-amber-50/70 p-3 text-[11px] leading-relaxed text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
        {exportTallyDemoOnly ? (
          <>For the demo export, import <strong>tally-masters</strong> first with <strong>Alt+O → Import → Masters</strong>, then import <strong>tally-transactions</strong> with <strong>Alt+O → Import → Transactions</strong>. This creates the sample customer, supplier, stock item, unit, and ledgers in the selected TallyPrime company.</>
        ) : (
          <>Before importing, make sure the matching customer and supplier ledgers, stock items, units, and ledger names exist in TallyPrime. Then use <strong>Alt+O → Import → Transactions</strong> and select the downloaded XML file.</>
        )}
        <span className="mt-1 block">Invoice GST ledger splits are exported only when the source records provide them; otherwise, the available total is posted to the selected Sales or Purchase ledger.</span>
      </div>

      <Button type="button" className="w-full gap-2" disabled={exportBusy || !exportCompany} onClick={() => void handleExportToTally()}>
        <Download className="size-4" />
        {exportBusy ? "Preparing XML…" : "Export selected data"}
      </Button>
    </div>
  );

  if (tallyExportPage) {
    return (
      <main className="content page-chrome">
        <PageHeader
          eyebrow="Tally integration"
          title="Tally Export"
          subtitle="Choose a company, date range, and the purchase, sales, receivable, and payable vouchers to export."
        />
        {canExportTally ? (
          <section className="panel max-w-4xl p-5 sm:p-6">{tallyExportControls}</section>
        ) : (
          <section className="panel max-w-4xl p-5 text-sm text-muted-foreground">You do not have access to Tally export.</section>
        )}
      </main>
    );
  }

  return (
    <main className="content page-chrome">
      <PageHeader
        eyebrow="Document vault"
        title="Documents"
        subtitle="Upload → auto-read → confirm details. Purchase invoices also receive stock against a PO. Record supplier and customer payments later on Accounts."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canExportTally && (
              <Button
                size="sm"
                variant="outline"
                className="h-9 gap-1.5 text-xs font-semibold cursor-pointer"
                onClick={() => setExportOpen(true)}
              >
                <Download className="size-3.5" />
                Export to Tally
              </Button>
            )}
            {uploadableCategories.length > 0 && (
            <Button
              size="sm"
              className="h-9 gap-1.5 text-xs font-semibold cursor-pointer"
              onClick={() => setUploadOpen(true)}
            >
              <Plus className="size-3.5" />
              Upload Document
            </Button>
            )}
          </div>
        }
      />

      <div className="inventory-filters">
        <div className="inventory-search relative min-w-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search documents…"
            className="inventory-search-input h-8 w-full rounded-md border border-border bg-background pl-9 pr-8 text-xs font-medium focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
        <select
          aria-label="Filter by category"
          value={activeCategory}
          onChange={(e) => setActiveCategory(e.target.value as DocumentCategory | "all")}
          className="inventory-filter-select"
        >
          <option value="all">All ({docs.length})</option>
          {visibleCategories.map((cat) => {
            const count = docs.filter((d) => d.category === cat.id).length;
            return (
              <option key={cat.id} value={cat.id}>
                {cat.shortLabel} ({count})
              </option>
            );
          })}
        </select>
      </div>

      {loading ? (
        <div className="panel p-8 text-center text-xs text-muted-foreground">Loading documents...</div>
      ) : filteredDocs.length === 0 ? (
        <div className="panel p-8 text-center space-y-2">
          <FolderOpen className="size-7 mx-auto text-muted-foreground/60" />
          <p className="text-sm font-bold text-foreground">No documents found</p>
          <p className="text-xs text-muted-foreground">
            {uploadableCategories.length > 0
              ? "Upload a file — we read it, then you confirm details."
              : "Documents shared with your role will appear here."}
          </p>
        </div>
      ) : (
        <div className="module-grid inventory-grid">
          {filteredDocs.map((doc) => {
            const cat = DOCUMENT_CATEGORIES.find((c) => c.id === doc.category);
            const isPdf = doc.mime_type.includes("pdf") || doc.file_name.toLowerCase().endsWith(".pdf");
            const companyLabel =
              doc.company_id === "all"
                ? "All Companies"
                : companies.find((c) => c.id === doc.company_id)?.short || doc.company_id;
            const canDelete =
              role === "super_admin" ||
              (currentUser?.name && doc.uploaded_by === currentUser.name);

            return (
              <article key={doc.id} className="panel module-item p-3.5 flex flex-col gap-2.5">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-0.5 text-[10px] font-bold text-primary">
                      {isPdf ? <FileText className="size-3" /> : <FileImage className="size-3" />}
                      {cat?.shortLabel || doc.category}
                    </span>
                    <span className="text-[10px] font-semibold text-muted-foreground bg-muted px-2 py-0.5 rounded">
                      {companyLabel}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-foreground leading-snug">{doc.title}</h3>
                  <p className="text-[11px] text-muted-foreground truncate" title={doc.file_name}>
                    {doc.file_name} · {formatSize(doc.file_size)}
                  </p>
                  {doc.notes && (
                    <p className="text-xs text-muted-foreground line-clamp-2">{doc.notes}</p>
                  )}
                </div>

                <div className="pt-2.5 border-t border-border/60 flex items-center justify-between gap-2">
                  <span className="text-[10px] text-muted-foreground truncate">
                    By {doc.uploaded_by} · {new Date(doc.created_at).toLocaleDateString()}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-xs gap-1 cursor-pointer"
                      onClick={() => setPreviewDoc(doc)}
                      title="Preview"
                    >
                      <Eye className="size-3.5" />
                      View
                    </Button>
                    <a
                      href={doc.file_url}
                      target="_blank"
                      rel="noreferrer"
                      download={doc.file_name}
                      className="inline-flex items-center justify-center h-7 w-7 rounded-md text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                      title="Download"
                    >
                      <Download className="size-3.5" />
                    </a>
                    {canDelete && (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="size-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                        onClick={() => handleDelete(doc)}
                        title="Delete"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* TALLY XML EXPORT SHEET */}
      <Sheet open={exportOpen} onOpenChange={setExportOpen}>
        <SheetContent className="sm:max-w-xl overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Export to TallyPrime</SheetTitle>
            <SheetDescription>
              Choose the company, date range, and voucher types to export.
            </SheetDescription>
          </SheetHeader>
          <div className="mt-6">{tallyExportControls}</div>
        </SheetContent>
      </Sheet>

      {/* UPLOAD DOCUMENT SHEET */}
      <Sheet open={uploadOpen} onOpenChange={setUploadOpen}>
        <SheetContent className="sm:max-w-md overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Upload Document</SheetTitle>
            <SheetDescription>
              We read the full PDF or image, then ask you to confirm every field. Purchase invoices
              also receive stock against a PO. Payments stay on Accounts.
            </SheetDescription>
          </SheetHeader>
          <form onSubmit={handleUpload} className="mt-6 space-y-4">
            <label className="drawer-field">
              Document Category <span className="text-destructive">*</span>
              <select
                required
                value={uploadCategory}
                onChange={(e) => setUploadCategory(e.target.value as DocumentCategory)}
              >
                {uploadableCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
              <span className="text-[11px] text-muted-foreground mt-1 block">
                {DOCUMENT_CATEGORIES.find((c) => c.id === uploadCategory)?.description}
              </span>
            </label>

            <label className="drawer-field">
              Title <span className="text-destructive">*</span>
              <input
                required
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                placeholder="e.g. Culture FD-DVS CHN-11 Batch #402 COA"
              />
            </label>

            <label className="drawer-field">
              Company
              <select
                value={uploadCompany}
                onChange={(e) => setUploadCompany(e.target.value as CompanyId)}
              >
                <option value="all">All Companies</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="drawer-field">
              File (PDF or Image) <span className="text-destructive">*</span>
              <input
                type="file"
                required
                accept="application/pdf,image/jpeg,image/png,image/webp"
                onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                className="cursor-pointer"
              />
            </label>

            <label className="drawer-field">
              Notes / Reference (Optional)
              <input
                value={uploadNotes}
                onChange={(e) => setUploadNotes(e.target.value)}
                placeholder="Batch no., PO/Invoice ref, or remarks"
              />
            </label>

            <Button type="submit" className="w-full gap-1.5 cursor-pointer">
              <Upload className="size-3.5" />
              Read & confirm details
            </Button>
          </form>
        </SheetContent>
      </Sheet>

      <DocumentExtractReviewSheet
        open={reviewOpen}
        onOpenChange={(open) => {
          setReviewOpen(open);
          if (!open) setReviewFile(null);
        }}
        file={reviewFile}
        category={reviewCategory}
        title={reviewTitle}
        companyId={reviewCompany}
        notes={reviewNotes}
        actorRole={role}
        actorName={currentUser?.name || "User"}
        onCompleted={() => {
          void handleReviewCompleted();
        }}
      />

      {/* PREVIEW MODAL */}
      <Sheet open={!!previewDoc} onOpenChange={(open) => !open && setPreviewDoc(null)}>
        <SheetContent className="sm:max-w-2xl overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{previewDoc?.title}</SheetTitle>
            <SheetDescription>
              {previewDoc?.file_name} · Uploaded by {previewDoc?.uploaded_by}
            </SheetDescription>
          </SheetHeader>
          {previewDoc && (
            <div className="mt-4 space-y-3">
              {previewDoc.mime_type.includes("pdf") ||
              previewDoc.file_name.toLowerCase().endsWith(".pdf") ? (
                <iframe
                  src={previewDoc.file_url}
                  title={previewDoc.title}
                  className="w-full h-[70vh] rounded-lg border border-border bg-muted/20"
                />
              ) : (
                <img
                  src={previewDoc.file_url}
                  alt={previewDoc.title}
                  className="w-full max-h-[70vh] object-contain rounded-lg border border-border bg-muted/20"
                />
              )}
              <div className="flex justify-end">
                <a
                  href={previewDoc.file_url}
                  target="_blank"
                  rel="noreferrer"
                  download={previewDoc.file_name}
                  className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                >
                  <Download className="size-3.5" />
                  Download Original
                </a>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </main>
  );
}
