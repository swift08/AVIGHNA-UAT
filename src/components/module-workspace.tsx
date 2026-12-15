import { useCallback, useEffect, useState, useRef, useMemo, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarDays,
  Camera,
  Check,
  ChevronDown,
  CreditCard,
  ExternalLink,
  FileCheck2,
  Filter,
  Lock,
  Mail,
  MapPin,
  MessageSquare,
  Mic,
  MicOff,
  Navigation,
  Package,
  Pause,
  Phone,
  Play,
  Plus,
  Upload,
  Search,
  ShieldAlert,
  ShoppingBag,
  Target,
  TrendingUp,
  Truck,
  UserCheck,
  Users,
  Volume2,
  X,
  ImageIcon,
  Trash2,
  Pencil,
  Copy,
  Columns3,
  ShieldCheck,
  FileText,
  History,
  IndianRupee,
  Clock,
  BarChart3,
  Download,
  Eye,
  Scale,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import { Navigate, useNavigate, useRouterState } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { SalesCustomerReceivables } from "@/components/sales-customer-receivables";
import { WarehouseDesk } from "@/components/warehouse-desk";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { useWorkspace } from "./workspace-provider";
import { CompanyLogo } from "./workspace-shell";
import { OrderTable, getOrderManager, unitConversionFactor } from "./order-workspace";
import { TaskWorkspace } from "./task-workspace";
import { SuppliersWorkspace } from "./suppliers-workspace";
import { RevenueChart } from "./revenue-chart";
import {
  CompanyRevenuePieChart,
  OrderStatusPieChart,
  CompanyComparisonBarChart,
  ConversionFunnelBarChart,
  ProductCategoryCharts,
} from "./analytics-charts";
import {
  companies,
  money as moneyFormat,
  supplierProductPreferences,
  type CompanyId,
} from "@/lib/workspace-data";
import { type RoleType } from "@/lib/auth-service";
import { uploadDocument } from "@/lib/documents-service";
import { scopeForDriver } from "@/lib/driver-scope";
import { isFieldApp } from "@/lib/field-app";
import { openMapsAt, parseMapCoords } from "@/lib/maps";
import {
  captureLiveGps,
  clearVisitCameraDraft,
  consumeVisitCameraDraft,
  saveVisitCameraDraft,
  takeLivePhoto,
} from "@/lib/live-capture";
import { buildSalesInvoiceHtml, suggestSalesInvoiceNumber } from "@/lib/sales-invoice";
import { EwayBillCapture } from "@/components/eway-bill-capture";
import { emptyEwayBillDetails, normalizeEwayBillNumber } from "@/lib/eway-bill";
import {
  buildPurchaseOrderHtml,
  encodePoNotes,
  parsePoNotes,
  suggestPurchaseOrderNumber,
} from "@/lib/purchase-order-doc";
import {
  getPurchaseOrderDocument,
  invoiceNumberFromFileName,
  openPurchaseOrderDocument,
} from "@/lib/po-documents";
import { missingPhone, missingRequired } from "@/lib/form-required";
import { listStaffLogins } from "@/lib/login-admin";
import { TeamLogins } from "./team-logins";
import { AuditLogsPanel } from "./audit-logs-panel";
import { CoaImportButton, ProductBatchesPanel } from "./coa-import";
import {
  readCustomerPoFromFile,
  type CustomerPoReadResult,
} from "./customer-po-extract-review";
import { PoInvoiceReceiveSheet, SupplierPaymentSheet } from "./po-invoice-receive";
import { getBatchCoaAccess, listProductBatches } from "@/lib/coa-service";
import {
  fetchOrders,
  createOrder,
  fetchProducts,
  fetchLeads,
  createLead,
  updateLead,
  canEditLead,
  updateLeadStage,
  convertLeadToCustomer,
  fetchFieldVisits,
  scheduleFieldVisit,
  completeFieldVisit,
  fetchPurchaseOrders,
  createPurchaseOrder,
  updatePurchaseOrder,
  markPurchaseOrderSent,
  poRemainingQuantity,
  poPaymentRemaining,
  poPaymentStatus,
  isPoPartiallyReceived,
  updateFieldVisit,
  fetchInvoices,
  generateInvoice,
  fetchPayments,
  fetchCustomers,
  createCustomer,
  updateCustomer,
  fetchSuppliers,
  createProduct,
  importStockExcelRows,
  inboundStock,
  updateProductStock,
  recordPayment,
  fetchDeliveries,
  dispatchDelivery,
  completeDelivery,
  markOrderDispatched,
  warehouseReleaseOrder,
  updateOrderFulfillmentStatus,
  type FulfillmentStatus,
  deliveryProofReady,
  deleteFieldVisit,
  deleteCustomer,
  deleteLead,
  deleteOrder,
  deleteProduct,
  deletePurchaseOrder,
  deleteInvoice,
  deleteDelivery,
  deleteTask,
  fetchCreditNotes,
  createCreditNote,
  deleteCreditNote,
  updateCustomerCreditLimit,
  fetchDealCostEntries,
  createDealCostEntry,
  deleteDealCostEntry,
  computeDealCost,
  salesPriceAndQtyFromOrder,
  fetchVehicles,
  createVehicle,
  updateVehicle,
  deleteVehicle,
  updateVehicleStatus,
  outboundOrderedQuantity,
  availableFromStock,
  parsePurchaseReference,
  parseOrderItemsSummary,
  fetchBatchOptionsForOrder,
  updateProformaStatus,
  saveOrderSalesDetails,
  type DBBatchOption,
  type DBOrder,
  type DBProduct,
  type DBLead,
  type DBFieldVisit,
  type DBPurchaseOrder,
  type DBInvoice,
  type DBCustomer,
  type DBSupplier,
  type DBDelivery,
  type DBPayment,
  type DBCreditNote,
  type DBDealCostEntry,
  type DBVehicle,
  type VehicleStatus,
} from "@/lib/erp-service";
import { customerPoValidUntil, formatCustomerPoValidUntil } from "@/lib/customer-po-validity";

const FALLBACK_PROOF_IMAGE =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300">
  <rect width="400" height="300" fill="#f8fafc"/>
  <rect x="16" y="16" width="368" height="268" rx="12" fill="#ffffff" stroke="#cbd5e1" stroke-width="2" stroke-dasharray="6,6"/>
  <circle cx="200" cy="120" r="32" fill="#f1f5f9"/>
  <path d="M188 120a12 12 0 1 0 24 0a12 12 0 1 0 -24 0" fill="#94a3b8"/>
  <path d="M180 135h40l-6-10h-28z" fill="#94a3b8"/>
  <text x="200" y="180" font-family="system-ui, sans-serif" font-size="14" font-weight="700" fill="#334155" text-anchor="middle">Field Proof Photo</text>
  <text x="200" y="202" font-family="system-ui, sans-serif" font-size="11" fill="#64748b" text-anchor="middle">Captured On-site</text>
</svg>
`);

export const PRESET_UNITS = [
  { value: "kg", label: "kg (Kilograms)" },
  { value: "L", label: "L (Liters)" },
  { value: "g", label: "g (Grams)" },
  { value: "ml", label: "ml (Milliliters)" },
  { value: "bags", label: "bags (Bags / Sacks)" },
  { value: "boxes", label: "boxes (Boxes / Cartons)" },
  { value: "cartons", label: "cartons (Cartons)" },
  { value: "pcs", label: "pcs (Pieces)" },
  { value: "units", label: "units (Units)" },
  { value: "drums", label: "drums (Drums / Barrels)" },
  { value: "cans", label: "cans (Cans / Tins)" },
  { value: "tons", label: "tons (Metric Tons)" },
];

function presetPoUnitValue(unit: string) {
  const normalized = unit.trim().toLocaleLowerCase();
  const aliases: Record<string, string> = {
    kg: "kg",
    kgs: "kg",
    kilogram: "kg",
    kilograms: "kg",
    l: "L",
    lt: "L",
    ltr: "L",
    ltrs: "L",
    liter: "L",
    liters: "L",
    litre: "L",
    litres: "L",
    g: "g",
    gm: "g",
    gms: "g",
    gram: "g",
    grams: "g",
    ml: "ml",
    mls: "ml",
    milliliter: "ml",
    milliliters: "ml",
    millilitre: "ml",
    millilitres: "ml",
  };
  const value = aliases[normalized] || normalized;
  return PRESET_UNITS.find((preset) => preset.value.toLocaleLowerCase() === value.toLocaleLowerCase())
    ?.value;
}

export function ModuleWorkspace({
  module,
  customerId,
  supplierId,
  warehouseView = "desk",
}: {
  module: string;
  customerId?: string;
  supplierId?: string;
  warehouseView?: "desk" | "settings";
}) {
  const navigate = useNavigate();
  const routerSearch = useRouterState({
    select: (s) => (s.location.search as Record<string, string>) || {},
  });
  const { company, currentUser, hasPermission, workspaceQuery, setWorkspaceQuery } = useWorkspace();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All statuses");
  const [tab, setTab] = useState(
    module === "customers"
      ? "Orders & Customer POs"
      : module === "suppliers"
        ? "Supplier POs"
        : "Overview",
  );
  // Payment collectors (sales) can see due/collection amounts on Accounts & Customers.
  const canViewAmounts =
    hasPermission("finance.view_amounts") ||
    ((module === "accounts" || module === "customers") && hasPermission("payments.record"));
  const money = (value: number) => (canViewAmounts ? moneyFormat(value) : "—");
  const canGenerateInvoices = hasPermission("invoices.generate");
  const isSalesCollector =
    currentUser?.role === "sales" && hasPermission("payments.record") && !canGenerateInvoices;

  const isSuperAdmin = currentUser?.role === "super_admin" || hasPermission("*");
  const isSupervisor =
    currentUser?.role === "supervisor" ||
    Boolean(currentUser?.roleName?.toLowerCase().includes("supervisor"));
  // Accounts role merged into supervisor — keep legacy string for any un-normalized session.
  const isAccounts =
    currentUser?.role === "accounts" ||
    (isSupervisor && hasPermission("finance.view_amounts") && hasPermission("invoices.generate"));
  const canViewAllFieldVisits = isSuperAdmin || isSupervisor;

  const [deleteTarget, setDeleteTarget] = useState<{
    type: string;
    id: string;
    name: string;
    onDelete: () => Promise<void>;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const navigateToCreateOrder = (params: {
    customerName: string;
    companyId?: string;
    notes?: string;
  }) => {
    if (typeof window !== "undefined") {
      try {
        sessionStorage.setItem(
          "prefill_customer_order",
          JSON.stringify({
            customer: params.customerName,
            company: params.companyId || "asian",
            notes: params.notes || "",
          }),
        );
      } catch {
        // Ignore session storage errors
      }
    }

    try {
      navigate({
        to: "/orders",
        search: {
          customer: params.customerName,
          company: params.companyId || "asian",
          notes: params.notes || "",
          openCreate: true,
        } as unknown as Record<string, string>,
      });
    } catch {
      window.location.assign(
        `/orders?customer=${encodeURIComponent(params.customerName)}&company=${encodeURIComponent(params.companyId || "asian")}&openCreate=true`,
      );
    }
  };

  const navigateToAddCustomer = () => {
    if (typeof window !== "undefined") {
      try {
        sessionStorage.setItem("open_add_customer", "true");
      } catch {
        // Ignore session storage errors
      }
    }
    try {
      navigate({
        to: "/customers",
        search: { openAdd: "true" } as unknown as Record<string, string>,
      });
    } catch {
      window.location.assign("/customers?openAdd=true");
    }
  };

  // Live state from Supabase
  const [dbOrders, setDbOrders] = useState<DBOrder[]>([]);
  const [dbProducts, setDbProducts] = useState<DBProduct[]>([]);
  const [dbLeads, setDbLeads] = useState<DBLead[]>([]);
  const [dbVisits, setDbVisits] = useState<DBFieldVisit[]>([]);
  const [dbPOs, setDbPOs] = useState<DBPurchaseOrder[]>([]);
  const [dbInvoices, setDbInvoices] = useState<DBInvoice[]>([]);
  const [dbCustomers, setDbCustomers] = useState<DBCustomer[]>([]);
  const [dbSuppliers, setDbSuppliers] = useState<DBSupplier[]>([]);
  const [dbDeliveries, setDbDeliveries] = useState<DBDelivery[]>([]);
  const [dbPayments, setDbPayments] = useState<DBPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [nearExpiryBatchCount, setNearExpiryBatchCount] = useState(0);
  const [nearExpiryProductName, setNearExpiryProductName] = useState<string | null>(null);

  const visibleFieldVisits = useMemo(() => {
    if (canViewAllFieldVisits) {
      return dbVisits;
    }
    const currentUserName = currentUser?.name?.trim().toLowerCase() || "";
    const currentUserId = currentUser?.id;
    return dbVisits.filter((v) => {
      if (currentUserId && v.assigned_to && v.assigned_to === currentUserId) return true;
      if (v.assigned_to_name && v.assigned_to_name.trim().toLowerCase() === currentUserName)
        return true;
      if (v.creator_name && v.creator_name.trim().toLowerCase() === currentUserName) return true;
      return false;
    });
  }, [dbVisits, canViewAllFieldVisits, currentUser]);

  useEffect(() => {
    if (module !== "analytics" || tab !== "Product Performance" || dbProducts.length === 0) {
      return;
    }
    let cancelled = false;
    const loadNearExpiry = async () => {
      const horizonMs = 60 * 24 * 60 * 60 * 1000; // 60 days
      const now = Date.now();
      const productsWithId = dbProducts.filter((p) => p.id).slice(0, 40);
      const results = await Promise.all(
        productsWithId.map(async (p) => {
          try {
            const res = await listProductBatches({ data: { productId: p.id! } });
            if (!res.ok) return { count: 0, name: p.name };
            const near = (res.batches || []).filter((b) => {
              if (!b.expiry_date) return false;
              const exp = Date.parse(String(b.expiry_date));
              return Number.isFinite(exp) && exp >= now && exp - now <= horizonMs;
            });
            return { count: near.length, name: p.name };
          } catch {
            return { count: 0, name: p.name };
          }
        }),
      );
      if (cancelled) return;
      const total = results.reduce((s, r) => s + r.count, 0);
      const top = results.sort((a, b) => b.count - a.count).find((r) => r.count > 0);
      setNearExpiryBatchCount(total);
      setNearExpiryProductName(top?.name || null);
    };
    void loadNearExpiry();
    return () => {
      cancelled = true;
    };
  }, [module, tab, dbProducts]);

  // Lead modal state (All 11 user fields)
  const [leadModal, setLeadModal] = useState(false);
  const [leadCompany, setLeadCompany] = useState("asian");
  const [leadName, setLeadName] = useState("");
  const [leadContact, setLeadContact] = useState("");
  const [leadPhone, setLeadPhone] = useState("");
  const [leadEmail, setLeadEmail] = useState("");
  const [leadGstin, setLeadGstin] = useState("");
  const [leadCity, setLeadCity] = useState("");
  const [leadProductInterest, setLeadProductInterest] = useState("");
  const [leadRequiredQty, setLeadRequiredQty] = useState("");
  const [leadRequiredUnit, setLeadRequiredUnit] = useState("kg");
  const [leadEstimatedValue, setLeadEstimatedValue] = useState("");
  const [leadSource, setLeadSource] = useState("WhatsApp");
  const [leadReferrer, setLeadReferrer] = useState("");
  const [leadType, setLeadType] = useState("Wholesale");
  const [leadPriority, setLeadPriority] = useState("Medium");
  const [leadNotes, setLeadNotes] = useState("");
  const [editingLeadId, setEditingLeadId] = useState<string | null>(null);

  // Leads Workspace search & filter state
  const [leadSearchQuery, setLeadSearchQuery] = useState("");
  const [leadPriorityFilter, setLeadPriorityFilter] = useState("All");
  const [leadMobileStageFilter, setLeadMobileStageFilter] = useState("All");
  const [selectedLeadDetails, setSelectedLeadDetails] = useState<DBLead | null>(null);
  const [salesLeadMore, setSalesLeadMore] = useState(false);
  const [salesCustMore, setSalesCustMore] = useState(false);
  const [salesVisitProofOpen, setSalesVisitProofOpen] = useState(false);

  // Customer modal state (All 11 user fields)
  const [custModal, setCustModal] = useState(false);
  const [custSearch, setCustSearch] = useState("");
  const [custCompanyFilter, setCustCompanyFilter] = useState("all");
  const [custStatusFilter, setCustStatusFilter] = useState<"all" | "Active" | "Inactive">("all");

  useEffect(() => {
    if (module !== "customers" || !hasPermission("customers.manage")) return;
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get("openAdd") === "true";
    let fromStorage = false;
    try {
      fromStorage = sessionStorage.getItem("open_add_customer") === "true";
      if (fromStorage) sessionStorage.removeItem("open_add_customer");
    } catch {
      // Ignore session storage errors
    }
    if (fromQuery || fromStorage) {
      setCustModal(true);
      if (fromQuery) {
        window.history.replaceState({}, "", "/customers");
      }
    }
  }, [module, hasPermission]);
  const [custCompany, setCustCompany] = useState("asian");
  const [custLegalName, setCustLegalName] = useState("");
  const [custTradeName, setCustTradeName] = useState("");
  const [custPhone, setCustPhone] = useState("");
  const [custEmail, setCustEmail] = useState("");
  const [custGstin, setCustGstin] = useState("");
  const [custBillingAddress, setCustBillingAddress] = useState("");
  const [custShippingAddress, setCustShippingAddress] = useState("");
  const [custType, setCustType] = useState("Wholesale");
  const [custContact, setCustContact] = useState("");
  const [custCreditLimit, setCustCreditLimit] = useState("0");
  const [custCreditDays, setCustCreditDays] = useState("30");
  const [selectedCustomerDetails, setSelectedCustomerDetails] = useState<DBCustomer | null>(null);

  useEffect(() => {
    if (module !== "customers" || !customerId) {
      if (!customerId) setSelectedCustomerDetails(null);
      return;
    }
    const match =
      dbCustomers.find((c) => c.id === customerId) ||
      dbCustomers.find((c) => (c.id || c.name) === decodeURIComponent(customerId)) ||
      dbCustomers.find(
        (c) => c.name.trim().toLowerCase() === decodeURIComponent(customerId).trim().toLowerCase(),
      ) ||
      null;
    setSelectedCustomerDetails(match);
  }, [module, customerId, dbCustomers]);

  // Edit customer modal state
  const [editCustModal, setEditCustModal] = useState(false);
  const [editCustId, setEditCustId] = useState("");
  const [editCustName, setEditCustName] = useState("");
  const [editCustContact, setEditCustContact] = useState("");
  const [editCustPhone, setEditCustPhone] = useState("");
  const [editCustEmail, setEditCustEmail] = useState("");
  const [editCustAddress, setEditCustAddress] = useState("");
  const [editCustNotes, setEditCustNotes] = useState("");
  const [editCustStatus, setEditCustStatus] = useState<"Active" | "Inactive">("Active");
  const [editCustCreditDays, setEditCustCreditDays] = useState("30");
  const [editCustCompany, setEditCustCompany] = useState("asian");
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const handleCopy = (text: string, fieldName: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    setTimeout(() => setCopiedField(null), 2000);
  };

  // Inventory list search + product detail drawer
  const [inventorySearch, setInventorySearch] = useState("");
  const [inventoryCategoryFilter, setInventoryCategoryFilter] = useState("all");
  const [inventorySupplierFilter, setInventorySupplierFilter] = useState("all");
  const [inventoryStockFilter, setInventoryStockFilter] = useState<
    "in_stock" | "all" | "low" | "reorder" | "out"
  >(() => {
    const q = routerSearch.stock;
    if (q === "all" || q === "low" || q === "reorder" || q === "out" || q === "in_stock") {
      return q;
    }
    return "in_stock";
  });
  useEffect(() => {
    const q = routerSearch.stock;
    if (q === "all" || q === "low" || q === "reorder" || q === "out" || q === "in_stock") {
      setInventoryStockFilter(q);
    }
  }, [routerSearch.stock]);
  const [selectedInventoryProduct, setSelectedInventoryProduct] = useState<DBProduct | null>(null);

  // Product modal state
  const [prodModal, setProdModal] = useState(false);
  const [prodCode, setProdCode] = useState("");
  const [prodName, setProdName] = useState("");
  const [prodCategory, setProdCategory] = useState("Dairy");
  const [prodUnit, setProdUnit] = useState("kg");
  const [isCustomProdUnit, setIsCustomProdUnit] = useState(false);
  const [customProdUnit, setCustomProdUnit] = useState("");
  const [prodPrice, setProdPrice] = useState("350"); // Selling Price
  const [prodWholesalePrice, setProdWholesalePrice] = useState("300"); // Wholesale Price
  const [prodOnHand, setProdOnHand] = useState("100");
  const [prodReorder, setProdReorder] = useState("20");
  const [prodCompany, setProdCompany] = useState("asian");

  // Inbound stock modal state
  const [inboundModal, setInboundModal] = useState(false);
  const [inboundProductId, setInboundProductId] = useState("");
  const [inboundQty, setInboundQty] = useState("50");
  const [inboundReorder, setInboundReorder] = useState("20");
  const [inboundNotes, setInboundNotes] = useState("");

  // Edit existing stock modal state
  const [editStockModal, setEditStockModal] = useState(false);
  const [editStockProduct, setEditStockProduct] = useState<DBProduct | null>(null);
  const [editStockOnHand, setEditStockOnHand] = useState("");
  const [editStockReorder, setEditStockReorder] = useState("");
  const [editStockUnitPrice, setEditStockUnitPrice] = useState(""); // Selling Price
  const [editStockWholesalePrice, setEditStockWholesalePrice] = useState(""); // Wholesale Price
  const [editStockUnit, setEditStockUnit] = useState("kg");
  const [isCustomEditStockUnit, setIsCustomEditStockUnit] = useState(false);
  const [customEditStockUnit, setCustomEditStockUnit] = useState("");
  const [editStockReason, setEditStockReason] = useState("Physical inventory recount / audit");
  const [editStockNotes, setEditStockNotes] = useState("");

  // Purchase Order modal state (multi-item lines)
  type PoLineDraft = {
    key: string;
    productId: string;
    productName: string;
    quantity: string;
    unit: string;
    isCustomUnit: boolean;
    customUnit: string;
    price: string;
  };
  const newPoLine = (): PoLineDraft => ({
    key: `line-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    productId: "",
    productName: "",
    quantity: "100",
    unit: "kg",
    isCustomUnit: false,
    customUnit: "",
    price: "250",
  });
  const [poModal, setPoModal] = useState(false);
  const [viewPurchaseOrder, setViewPurchaseOrder] = useState<DBPurchaseOrder | null>(null);
  const [poSupplier, setPoSupplier] = useState("");
  const [poLines, setPoLines] = useState<PoLineDraft[]>(() => [newPoLine()]);
  const [poProductPdfs, setPoProductPdfs] = useState<
    Array<{ id: string; batch_number: string; coa_file_name: string | null; has_coa: boolean }>
  >([]);
  const [poProductPdfsLoading, setPoProductPdfsLoading] = useState(false);
  const [poPdfBusyId, setPoPdfBusyId] = useState<string | null>(null);
  const [poPdfPreviewLineKey, setPoPdfPreviewLineKey] = useState<string | null>(null);
  const [poCompany, setPoCompany] = useState("asian");
  const [poRemark, setPoRemark] = useState("");
  const [poOtherReferences, setPoOtherReferences] = useState("");
  const [poPaymentTerms, setPoPaymentTerms] = useState("");
  const [poDeliveryTerms, setPoDeliveryTerms] = useState("");
  const [poDocTick, setPoDocTick] = useState(0);
  const [poCatalogProducts, setPoCatalogProducts] = useState<DBProduct[]>([]);
  const [poSupplierHistory, setPoSupplierHistory] = useState<DBPurchaseOrder[]>([]);
  const [poCatalogLoading, setPoCatalogLoading] = useState(false);

  useEffect(() => {
    if (!poModal) return;
    let cancelled = false;
    setPoCatalogLoading(true);
    void Promise.all([
      fetchProducts(poCompany as CompanyId),
      fetchPurchaseOrders(poCompany as CompanyId),
    ])
      .then(([products, history]) => {
        if (cancelled) return;
        setPoCatalogProducts(products.filter((product) => product.company_id === poCompany || product.company_id === "all"));
        setPoSupplierHistory(history);
      })
      .finally(() => {
        if (!cancelled) setPoCatalogLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [poModal, poCompany]);

  const { poSupplierSortedProducts, poSupplierHistoryCount } = useMemo(() => {
    const normalize = (value: string) =>
      value
        .toLowerCase()
        .replace(/\b(limited|ltd|private|pvt|company|co)\b/g, " ")
        .split(/[^a-z0-9]+/)
        .filter(Boolean)
        .map((part) => (part.length > 3 && part.endsWith("s") ? part.slice(0, -1) : part))
        .join("");
    const supplierKey = normalize(poSupplier.trim());
    const matchingOrders = poSupplierHistory.filter(
      (po) =>
        po.company_id === poCompany &&
        po.status !== "Rejected" &&
        supplierKey &&
        normalize(po.supplier_name) === supplierKey,
    );
    const referencePreference = supplierProductPreferences.find(
      (preference) =>
        preference.companyId === poCompany &&
        preference.supplierNames.some((name) => normalize(name) === supplierKey),
    );
    const referenceProductOrder = new Map(
      (referencePreference?.productNames || []).map((name, index) => [normalize(name), index]),
    );
    const historyByProduct = new Map<string, { count: number; latest: number }>();
    for (const po of matchingOrders) {
      const key = po.product_id || `name:${normalize(po.product_name)}`;
      const previous = historyByProduct.get(key) || { count: 0, latest: 0 };
      historyByProduct.set(key, {
        count: previous.count + 1,
        latest: Math.max(previous.latest, po.created_at ? new Date(po.created_at).getTime() || 0 : 0),
      });
    }
    const rank = (product: DBProduct) => {
      const byId = product.id ? historyByProduct.get(product.id) : undefined;
      const byName = historyByProduct.get(`name:${normalize(product.name)}`);
      return {
        ...(byId || byName || { count: 0, latest: 0 }),
        referenceIndex: referenceProductOrder.get(normalize(product.name)) ?? -1,
      };
    };
    const sorted = [...poCatalogProducts].sort((a, b) => {
      const aRank = rank(a);
      const bRank = rank(b);
      if (aRank.referenceIndex >= 0 || bRank.referenceIndex >= 0) {
        if (aRank.referenceIndex < 0) return 1;
        if (bRank.referenceIndex < 0) return -1;
        if (aRank.referenceIndex !== bRank.referenceIndex) return aRank.referenceIndex - bRank.referenceIndex;
      }
      return bRank.count - aRank.count || bRank.latest - aRank.latest || a.name.localeCompare(b.name);
    });
    return {
      poSupplierSortedProducts: sorted,
      poSupplierHistoryCount: sorted.filter((product) => {
        const productRank = rank(product);
        return productRank.referenceIndex >= 0 || productRank.count > 0;
      }).length,
    };
  }, [poCatalogProducts, poSupplierHistory, poSupplier, poCompany]);

  const poProductId = poLines.find((l) => l.key === poPdfPreviewLineKey)?.productId || poLines[0]?.productId || "";
  const poProduct = poLines.find((l) => l.key === poPdfPreviewLineKey)?.productName || poLines[0]?.productName || "";

  // Supervisor partial receive (manual qty → stock tagged to PO). PDFs go in Documents.
  const [receivePo, setReceivePo] = useState<DBPurchaseOrder | null>(null);
  const [supplierPayPo, setSupplierPayPo] = useState<DBPurchaseOrder | null>(null);

  // Purchase Order Edit modal state (Super Admin and Supervisor)
  const [editPoModal, setEditPoModal] = useState(false);
  const [editingPo, setEditingPo] = useState<DBPurchaseOrder | null>(null);
  const [editPoSupplier, setEditPoSupplier] = useState("");
  const [editPoProduct, setEditPoProduct] = useState("");
  const [editPoQuantity, setEditPoQuantity] = useState("100");
  const [editPoUnit, setEditPoUnit] = useState("kg");
  const [isCustomEditPoUnit, setIsCustomEditPoUnit] = useState(false);
  const [customEditPoUnit, setCustomEditPoUnit] = useState("");
  const [editPoPrice, setEditPoPrice] = useState("250");
  const [editPoCompany, setEditPoCompany] = useState("asian");
  const [editPoStatus, setEditPoStatus] = useState<DBPurchaseOrder["status"]>("Requested");
  const [editPoPaymentTerms, setEditPoPaymentTerms] = useState("");
  const [editPoDeliveryTerms, setEditPoDeliveryTerms] = useState("");
  const [editPoOtherReferences, setEditPoOtherReferences] = useState("");
  const [editPoRemark, setEditPoRemark] = useState("");

  // Field visit & "Log a visit" state
  const [visitFirm, setVisitFirm] = useState<string>("asian");
  const [visitSelectedCustomer, setVisitSelectedCustomer] = useState("");
  const [visitPurpose, setVisitPurpose] = useState("Follow-up");
  const [visitCustomPurpose, setVisitCustomPurpose] = useState("");
  const [visitRequirement, setVisitRequirement] = useState("");
  const [visitLogDate, setVisitLogDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [visitLogTime, setVisitLogTime] = useState(() =>
    new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
  );

  // Inline order booking state when visitPurpose === "Order booking"
  const [visitOrderProductId, setVisitOrderProductId] = useState("");
  const [visitOrderQty, setVisitOrderQty] = useState("1");
  const [visitOrderUnit, setVisitOrderUnit] = useState("kg");
  const [visitOrderPrice, setVisitOrderPrice] = useState("");
  const [visitOrderGstRate, setVisitOrderGstRate] = useState("18");
  const [visitOrderIsInterstate, setVisitOrderIsInterstate] = useState(false);
  const [visitOrderTransportMode, setVisitOrderTransportMode] = useState<
    "Logistics / Assigned Vehicle" | "Manufacturer Vehicle"
  >("Logistics / Assigned Vehicle");
  const [visitOrderDispatchDetails, setVisitOrderDispatchDetails] = useState("");
  const [visitOrderTerms, setVisitOrderTerms] = useState("");
  const [visitOrderSubmitting, setVisitOrderSubmitting] = useState(false);

  // Field visit Edit modal state (1-time edit for sales, full edit for superadmin/supervisor)
  const [editVisitModal, setEditVisitModal] = useState(false);
  const [editingVisit, setEditingVisit] = useState<DBFieldVisit | null>(null);
  const [editVisitDate, setEditVisitDate] = useState("");
  const [editVisitTime, setEditVisitTime] = useState("");
  const [editVisitPurpose, setEditVisitPurpose] = useState("");
  const [editVisitNotes, setEditVisitNotes] = useState("");

  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [hasVoiceNote, setHasVoiceNote] = useState(false);
  const [voiceAudioDataUrl, setVoiceAudioDataUrl] = useState<string | null>(null);
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);
  const [audioTotalDuration, setAudioTotalDuration] = useState(8);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const audioObjectUrlRef = useRef<string | null>(null);
  const speechIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [playableVisitAudioSrc, setPlayableVisitAudioSrc] = useState<string | null>(null);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordStartTimeRef = useRef<number>(0);
  const [gpsLocation, setGpsLocation] = useState<{ lat: number; lng: number; time: string } | null>(
    null,
  );
  const [proofPhotos, setProofPhotos] = useState<string[]>([]);
  const [visitSuccessNotice, setVisitSuccessNotice] = useState<string | null>(null);
  const [visitModal, setVisitModal] = useState(false);
  const [visitCustomer, setVisitCustomer] = useState("");
  const [visitDate, setVisitDate] = useState("2026-10-07");
  const [visitTime, setVisitTime] = useState("10:00 AM");

  // Media Inspection & Audio Player State
  const [selectedVisitAudio, setSelectedVisitAudio] = useState<DBFieldVisit | null>(null);
  const [selectedVisitPhoto, setSelectedVisitPhoto] = useState<string | null>(null);
  const [selectedVisitDetail, setSelectedVisitDetail] = useState<DBFieldVisit | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [audioTimer, setAudioTimer] = useState(0);
  const [visitSalesFilter, setVisitSalesFilter] = useState("All");
  const [visitPurposeFilter, setVisitPurposeFilter] = useState("All");
  const [visitStatusFilter, setVisitStatusFilter] = useState<
    "All" | "Completed" | "Scheduled" | "In Progress" | "Cancelled"
  >("All");
  const [visitDateRange, setVisitDateRange] = useState<
    "all" | "today" | "5days" | "1month" | "custom"
  >("all");
  const [visitCustomFrom, setVisitCustomFrom] = useState("");
  const [visitCustomTo, setVisitCustomTo] = useState("");
  // Only sales logs visits in the field. Supervisors / SA only review what sales logged.
  const canLogFieldVisit =
    currentUser?.role === "sales" && hasPermission("field_visits.conduct");

  // Dispatch modal state
  const [dispatchModal, setDispatchModal] = useState(false);
  const [selectedOrderForDispatch, setSelectedOrderForDispatch] = useState<DBOrder | null>(null);
  const [dispatchDate, setDispatchDate] = useState(
    () => new Date().toISOString().split("T")[0] || "",
  );
  const [dispatchTimeWindow, setDispatchTimeWindow] = useState("Morning (09:00 - 13:00)");
  const [vehicleNo, setVehicleNo] = useState("KA 01 AB 1024");
  const [driverName, setDriverName] = useState("");
  const [driverChoices, setDriverChoices] = useState<{ name: string; phone: string }[]>([]);
  const [driverPhone, setDriverPhone] = useState("");

  // Invoice viewer modal state
  const [invoiceViewModal, setInvoiceViewModal] = useState(false);
  const [viewingInvoice, setViewingInvoice] = useState<DBInvoice | null>(null);
  const [viewingOrder, setViewingOrder] = useState<DBOrder | null>(null);

  // Warehouse Manager release (photo → Going for delivery)
  const [warehouseOrder, setWarehouseOrder] = useState<DBOrder | null>(null);
  const [warehousePhoto, setWarehousePhoto] = useState<string | null>(null);
  const [warehouseNotes, setWarehouseNotes] = useState("");
  const [warehouseSaving, setWarehouseSaving] = useState(false);
  const [warehousePhotoError, setWarehousePhotoError] = useState("");

  // Legacy POD modal state
  const [podModal, setPodModal] = useState(false);
  const [selectedDeliveryForPod, setSelectedDeliveryForPod] = useState<DBDelivery | null>(null);
  const [podOutcome, setPodOutcome] = useState<"Delivered" | "Partially Delivered" | "Failed">(
    "Delivered",
  );
  const [podDeliveredQty, setPodDeliveredQty] = useState("1");
  const [podRemainingQty, setPodRemainingQty] = useState("0");
  const [podOrderPendingQty, setPodOrderPendingQty] = useState(1);
  const [podReceiverName, setPodReceiverName] = useState("");
  const [podReceiverPhone, setPodReceiverPhone] = useState("");
  const [podFailureReason, setPodFailureReason] = useState("Customer unavailable / door locked");
  const [podReturnNotes, setPodReturnNotes] = useState("");
  const [podPhotoPreview, setPodPhotoPreview] = useState<string | null>(null);
  const [podPhotoUrls, setPodPhotoUrls] = useState<string[]>([]);
  const [podGps, setPodGps] = useState<{ lat: number; lng: number; time: string } | null>(null);
  const [podGpsError, setPodGpsError] = useState("");
  const [podPhotoError, setPodPhotoError] = useState("");
  const [podRemarks, setPodRemarks] = useState("");
  const [logisticsActiveTab, setLogisticsActiveTab] = useState<"trips" | "order_desk">("trips");

  // Payment modal state
  const [paymentModal, setPaymentModal] = useState(false);
  const [selectedInvoiceForPayment, setSelectedInvoiceForPayment] = useState<DBInvoice | null>(
    null,
  );
  const [payAmount, setPayAmount] = useState("");
  const [paySettlement, setPaySettlement] = useState<"full" | "partial">("full");
  const [payMethod, setPayMethod] = useState<"Online" | "Cash" | "Bank Transfer" | "Cheque" | "UPI">(
    "Online",
  );
  const [payDate, setPayDate] = useState(() => new Date().toISOString().split("T")[0] || "");
  const [payRef, setPayRef] = useState("");
  const [payPaidTo, setPayPaidTo] = useState("");

  // Fleet management state
  const [dbVehicles, setDbVehicles] = useState<DBVehicle[]>([]);
  const [vehicleModal, setVehicleModal] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<DBVehicle | null>(null);
  const [truckName, setTruckName] = useState("");
  const [truckPlate, setTruckPlate] = useState("");
  const [truckCapacity, setTruckCapacity] = useState("2.5 Tons");
  const [truckCompanyId, setTruckCompanyId] = useState("all");
  const [truckStatus, setTruckStatus] = useState<VehicleStatus>("Available / At Godown");
  const [vehicleSaving, setVehicleSaving] = useState(false);

  // Credit control state
  const [dbCreditNotes, setDbCreditNotes] = useState<DBCreditNote[]>([]);
  const [creditSearch, setCreditSearch] = useState("");
  const [creditStatusFilter, setCreditStatusFilter] = useState("all");
  const [creditBalanceFilter, setCreditBalanceFilter] = useState("all");

  // Post credit note form state
  const [noteInvoiceId, setNoteInvoiceId] = useState("");
  const [noteType, setNoteType] = useState<"Credit note" | "Debit note">("Credit note");
  const [noteReason, setNoteReason] = useState("Returned goods");
  const [noteAmount, setNoteAmount] = useState("");
  const [postingNote, setPostingNote] = useState(false);

  // Edit credit limit drawer state
  const [editCreditModal, setEditCreditModal] = useState(false);
  const [selectedCreditCustomer, setSelectedCreditCustomer] = useState<DBCustomer | null>(null);
  const [editCreditLimit, setEditCreditLimit] = useState("");
  const [editCreditDays, setEditCreditDays] = useState("");
  const [savingCreditLimit, setSavingCreditLimit] = useState(false);

  // Deal cost sheet (PO ↔ sales order margin)
  const [dbDealCosts, setDbDealCosts] = useState<DBDealCostEntry[]>([]);
  const [dealPoId, setDealPoId] = useState("");
  const [dealOrderId, setDealOrderId] = useState("");
  const [dealBuyTransport, setDealBuyTransport] = useState("");
  const [dealBuyLabor, setDealBuyLabor] = useState("");
  const [dealBuyMisc, setDealBuyMisc] = useState("");
  const [dealSellHandling, setDealSellHandling] = useState("");
  const [dealSellMisc, setDealSellMisc] = useState("");
  const [dealSellTransport, setDealSellTransport] = useState("");
  const [savingDealCost, setSavingDealCost] = useState(false);

  // Invoices & accounts desk states
  const [invoiceSearch, setInvoiceSearch] = useState("");
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState("All statuses");
  const [invoiceDateFilter, setInvoiceDateFilter] = useState("All dates");
  const [invoiceOverdueOnly, setInvoiceOverdueOnly] = useState(false);
  const [accountsPaymentFilter, setAccountsPaymentFilter] = useState("All");

  // Ready to invoice states
  const [readyToInvoiceSearch, setReadyToInvoiceSearch] = useState("");
  const [readyToInvoiceCreditFilter, setReadyToInvoiceCreditFilter] = useState("All credit");
  const [raiseInvoiceModal, setRaiseInvoiceModal] = useState(false);
  const [selectedOrderForInvoice, setSelectedOrderForInvoice] = useState<DBOrder | null>(null);
  const [customInvoiceNumber, setCustomInvoiceNumber] = useState("");
  const [customDueDate, setCustomDueDate] = useState("");
  const [customBillNotes, setCustomBillNotes] = useState("");
  const [raisingInvoice, setRaisingInvoice] = useState(false);
  const [raisePlaceOfSupply, setRaisePlaceOfSupply] = useState<"Intra-state" | "Inter-state">(
    "Intra-state",
  );
  const [raiseBatchOptions, setRaiseBatchOptions] = useState<DBBatchOption[]>([]);
  const [raiseBatchId, setRaiseBatchId] = useState("");
  const [raiseEwayDetails, setRaiseEwayDetails] = useState(() => emptyEwayBillDetails());

  // Customers → Orders & Customer POs
  const [poSheetOpen, setPoSheetOpen] = useState(false);
  const [poSource, setPoSource] = useState<"customer_po" | "verbal">("customer_po");
  const [poCompanyId, setPoCompanyId] = useState<CompanyId | "">(() =>
    company === "all" ? "" : company,
  );
  const [poCustomerId, setPoCustomerId] = useState("");
  const [poNumber, setPoNumber] = useState("");
  const [poDate, setPoDate] = useState("");
  const [poPdfFile, setPoPdfFile] = useState<File | null>(null);
  const [poReading, setPoReading] = useState(false);
  const [poExtractDraft, setPoExtractDraft] = useState<CustomerPoReadResult | null>(null);
  const [poExtractEditing, setPoExtractEditing] = useState(false);
  const updatePoExtractField = (key: keyof CustomerPoReadResult, value: string) => {
    setPoExtractDraft((current) => {
      if (!current) return current;
      if (key === "customerName") {
        const matched = dbCustomers.find(
          (customer) =>
            customer.company_id === poCompanyId &&
            customer.name.trim().toLowerCase() === value.trim().toLowerCase(),
        );
        return {
          ...current,
          customerName: value,
          customerId: matched?.id || "",
          needsCustomerCreate: Boolean(value.trim() && !matched),
        };
      }
      if (key === "productName" || key === "productCode") {
        return { ...current, [key]: value, productId: "" };
      }
      if (key === "poValidUntil") return { ...current, poValidUntil: value };
      if (key === "poDate") {
        return {
          ...current,
          poDate: value,
          poValidUntil: customerPoValidUntil(value, current.poValidity || "") || "",
        };
      }
      return { ...current, [key]: value };
    });
  };
  const [poFieldsReady, setPoFieldsReady] = useState(false);
  const [poExtractHint, setPoExtractHint] = useState("");
  const [custProductId, setCustProductId] = useState("");
  const [poProducts, setPoProducts] = useState<DBProduct[]>([]);
  const [poProductsLoading, setPoProductsLoading] = useState(false);
  const [poQty, setPoQty] = useState("");
  const [poRate, setPoRate] = useState("");
  const [poGstRate, setPoGstRate] = useState<"18" | "5">("18");
  const [poNeedsProforma, setPoNeedsProforma] = useState(false);
  const [poSaving, setPoSaving] = useState(false);
  const [proformaActionOrder, setProformaActionOrder] = useState<DBOrder | null>(null);
  const [proformaUtr, setProformaUtr] = useState("");
  const [proformaDate, setProformaDate] = useState(() => new Date().toISOString().split("T")[0] || "");

  useEffect(() => {
    if (!poSheetOpen || !poCompanyId) {
      setPoProducts([]);
      setPoProductsLoading(false);
      return;
    }
    let cancelled = false;
    setPoProductsLoading(true);
    void fetchProducts(poCompanyId)
      .then((products) => {
        if (!cancelled) {
          setPoProducts(products.filter((product) => product.company_id === poCompanyId || product.company_id === "all"));
        }
      })
      .finally(() => {
        if (!cancelled) setPoProductsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [poSheetOpen, poCompanyId]);

  const reloadData = useCallback(() => {
    setLoading(true);
    Promise.all([
      fetchOrders(company),
      fetchProducts(company),
      fetchLeads(company),
      fetchFieldVisits(company),
      fetchPurchaseOrders(company),
      fetchInvoices(company),
      fetchPayments(company),
      fetchCustomers(company),
      fetchSuppliers(company),
      fetchDeliveries(company),
      fetchCreditNotes(company),
      fetchVehicles(),
    ])
      .then(
        ([
          orders,
          products,
          leads,
          visits,
          purchaseOrders,
          invoices,
          payments,
          customers,
          suppliers,
          deliveries,
          creditNotes,
          vehicles,
        ]) => {
          const scoped = scopeForDriver(currentUser, {
            orders,
            products,
            leads,
            visits,
            purchaseOrders,
            invoices,
            payments,
            customers,
            deliveries,
            creditNotes,
            vehicles,
          });
          setDbOrders(scoped.orders ?? []);
          setDbProducts(scoped.products ?? []);
          setDbLeads(scoped.leads ?? []);
          setDbVisits(scoped.visits ?? []);
          setDbPOs(scoped.purchaseOrders ?? []);
          setDbInvoices(scoped.invoices ?? []);
          setDbPayments(scoped.payments ?? []);
          setDbCustomers(scoped.customers ?? []);
          setDbSuppliers(suppliers);
          setDbDeliveries(scoped.deliveries ?? []);
          setDbCreditNotes(scoped.creditNotes ?? []);
          setDbVehicles(scoped.vehicles ?? []);
        },
      )
      .finally(() => setLoading(false));
  }, [company, currentUser]);

  useEffect(() => {
    reloadData();
  }, [reloadData, module]);

  useEffect(() => {
    if (module !== "inventory") return;
    const refresh = () => {
      if (document.visibilityState === "visible") reloadData();
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [module, reloadData]);

  useEffect(() => {
    if (module !== "credit") return;
    void fetchDealCostEntries(company).then(setDbDealCosts).catch(() => setDbDealCosts([]));
  }, [module, company]);

  const [activeUsersCount, setActiveUsersCount] = useState<number>(1);

  useEffect(() => {
    if (!currentUser || currentUser.role === "logistics") return;
    listStaffLogins()
      .then((res) => {
        if (!res.ok) return;
        const activeCount = res.users.filter((u) => u.status === "Active").length;
        setActiveUsersCount(activeCount > 0 ? activeCount : 1);
        setDriverChoices(
          res.users
            .filter((user) => user.role === "logistics" && user.status === "Active")
            .map((user) => ({ name: user.name, phone: user.phone })),
        );
      })
      .catch(() => {});
  }, [currentUser?.role, currentUser?.id]);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (isRecording) {
      interval = setInterval(() => {
        setRecordingDuration((prev) => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isRecording]);

  const orderSearchTerm =
    currentUser?.role === "sales" || currentUser?.role === "logistics"
      ? workspaceQuery
      : search;
  const rows = dbOrders.filter((o) => {
    const matchesSearch = `${o.customer_name} ${o.id}`
      .toLowerCase()
      .includes(orderSearchTerm.toLowerCase());
    const matchesStatus = status === "All statuses" || o.status === status;
    return matchesSearch && matchesStatus;
  });

  const titles: Record<string, string> = {
    orders: isFieldApp() && isSuperAdmin ? "Order approvals" : "Orders",
    tasks: "My work",
    leads: "Lead pipeline",
    customers:
      selectedCustomerDetails?.name ||
      (customerId
        ? "Customer profile"
        : currentUser?.role === "sales"
          ? "Receivables"
          : "Customers"),
    suppliers: supplierId ? "Supplier profile" : "Suppliers",
    inventory: "Inventory intelligence",
    purchases: "Purchases",
    logistics:
      currentUser?.role === "logistics"
        ? "Warehouse desk"
        : isSuperAdmin || isSupervisor
          ? "Warehouse & fulfillment"
          : "Warehouse",
    accounts: isSalesCollector ? "Payments due" : "Accounts",
    credit: "Credit control",
    analytics: isSupervisor
      ? "Floor analytics"
      : isAccounts
        ? "Receivables & payables"
        : "Revenue intelligence",
    administration: isSupervisor ? "Team logins" : "Administration",
    "field-visits": "Field visits",
  };

  const subtitle: Record<string, string> = {
    orders: "Every order. Every milestone. One clear view.",
    tasks: "The right work, in the right hands.",
    leads: "Turn meaningful conversations into lasting relationships.",
    customers: selectedCustomerDetails
      ? `${companies.find((c) => c.id === selectedCustomerDetails.company_id)?.name || "Avighna Group"} · ${selectedCustomerDetails.status} · ${Number(selectedCustomerDetails.credit_days) || 30} credit days`
      : customerId
        ? "Loading customer profile…"
        : "Your relationships, at a glance.",
    suppliers: supplierId
      ? "Vendor profile for accounts and purchase orders."
      : "Vendor profiles for purchase orders — owned by accounts.",
    inventory: "Know what’s on hand. Stay ahead of what’s next.",
    purchases: "From supplier to stock, without the guesswork.",
    logistics:
      currentUser?.role === "logistics"
        ? "Photo supplier goods and customer releases — nothing else."
        : isSuperAdmin || isSupervisor
          ? "Warehouse releases and delivery status (Delivered, Partial, Incomplete, Failed)."
          : "Warehouse release and delivery tracking.",
    accounts: isSalesCollector
      ? "See outstanding invoices, collect payments in the field, and track receipts."
      : "Receivables and Payables in one place. Raise invoices, collect customer payments, and record supplier payments. PDFs live in Documents.",
    credit:
      "Limits, days and credit/debit notes. Accounts adjusts receivables — warehouse handles stock.",
    analytics: isSupervisor
      ? "Detailed KPIs for orders, inventory, and logistics — no finance figures."
      : isAccounts
        ? "Money desk: receivables, payables, and collections — no total revenue roll-up."
        : "The numbers behind your next decision.",
    administration: isSupervisor
      ? "Propose team logins and feature access — Super Admin must approve before they can sign in."
      : "Your organization, thoughtfully managed.",
    "field-visits":
      canViewAllFieldVisits
        ? "Sales team visits — review what was logged in the field."
        : "Closer to your customers.",
  };

  // Voice recording timer effect
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    if (isRecording) {
      interval = setInterval(() => {
        setRecordingDuration((prev) => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isRecording]);

  const resetLeadForm = () => {
    setEditingLeadId(null);
    setLeadName("");
    setLeadContact("");
    setLeadPhone("");
    setLeadEmail("");
    setLeadGstin("");
    setLeadCity("");
    setLeadProductInterest("");
    setLeadRequiredQty("");
    setLeadRequiredUnit("kg");
    setLeadEstimatedValue("");
    setLeadSource("WhatsApp");
    setLeadReferrer("");
    setLeadType("Wholesale");
    setLeadPriority("Medium");
    setLeadNotes("");
  };

  const openEditLead = (lead: DBLead) => {
    if (!lead.id) return;
    const typePart = (lead.requirement || "").split(" · ").find((part) => part.startsWith("Type:"));
    const gstPart = (lead.requirement || "").split(" · ").find((part) => part.startsWith("GSTIN:"));
    setEditingLeadId(lead.id);
    setLeadCompany(lead.company_id || "asian");
    setLeadName(lead.business_name);
    setLeadContact(lead.contact_person);
    setLeadPhone(lead.phone || "");
    setLeadEmail(lead.email || "");
    setLeadGstin(lead.gstin || (gstPart ? gstPart.slice(6).trim() : ""));
    setLeadCity(lead.city || "");
    setLeadProductInterest(lead.product_interest || "");
    setLeadEstimatedValue(lead.estimated_value ? String(lead.estimated_value) : "");
    setLeadSource(lead.source || "WhatsApp");
    setLeadReferrer(lead.referred_by || "");
    setLeadType(typePart ? typePart.slice(5).trim() : "Wholesale");
    setLeadPriority(lead.priority || "Medium");
    setLeadNotes(lead.notes || "");
    setSelectedLeadDetails(null);
    setLeadModal(true);
  };

  const handleCreateLead = async (e: React.FormEvent) => {
    e.preventDefault();
    const contactPerson =
      leadContact.trim() ||
      (currentUser?.role === "sales" ? leadName.trim() : leadContact.trim());
    const requiredError =
      missingRequired([
        { label: "Business name", value: leadName },
        { label: "Contact person", value: contactPerson },
      ]) ||
      missingPhone("Phone number", leadPhone) ||
      (leadSource === "Referral"
        ? missingRequired([{ label: "Referred by", value: leadReferrer }])
        : null);
    if (requiredError) {
      toast.error("Required fields missing", { description: requiredError });
      return;
    }
    const safeCompany =
      leadCompany === "all" ? (company !== "all" ? company : "asian") : leadCompany;
    const payload = {
      companyId: safeCompany || "asian",
      businessName: leadName.trim(),
      contactPerson,
      phone: leadPhone.trim(),
      email: leadEmail,
      gstin: leadGstin,
      city: leadCity,
      productInterest: leadRequiredQty.trim()
        ? leadProductInterest
          ? `${leadProductInterest} (Qty: ${leadRequiredQty.trim()} ${leadRequiredUnit})`
          : `Qty: ${leadRequiredQty.trim()} ${leadRequiredUnit}`
        : leadProductInterest,
      estimatedValue: parseFloat(leadEstimatedValue) || undefined,
      source: leadSource,
      leadType: leadType,
      priority: leadPriority,
      notes: leadNotes,
      referredBy: leadSource === "Referral" ? leadReferrer.trim() : undefined,
    };
    try {
      if (editingLeadId) {
        await updateLead(editingLeadId, payload, {
          role: currentUser?.role || "",
          name: currentUser?.name || "User",
        });
      } else {
        await createLead({ ...payload, creatorName: currentUser?.name || "Ravi Kumar" });
      }
      setLeadModal(false);
      resetLeadForm();
      reloadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save lead.");
    }
  };

  const handleConvertLead = async (lead: DBLead) => {
    if (!lead.id) return;
    try {
      const targetCompany =
        lead.company_id && lead.company_id !== "all"
          ? lead.company_id
          : company !== "all"
            ? company
            : "asian";

      const cust = await convertLeadToCustomer(
        lead.id,
        targetCompany,
        lead.business_name || "New Customer",
        lead.contact_person || "Key Contact",
        currentUser?.name || "Ravi Kumar",
        {
          phone: lead.phone || undefined,
          email: lead.email || undefined,
          address: lead.city || undefined,
          notes: [
            lead.notes,
            lead.requirement ? `Requirement: ${lead.requirement}` : "",
            lead.source ? `Source: ${lead.source}` : "",
            lead.expected_quantity ? `Expected: ${lead.expected_quantity}` : "",
            lead.gstin ? `GSTIN: ${lead.gstin}` : "",
          ]
            .filter(Boolean)
            .join(" · "),
        },
      );

      // Immediately add / update in local state so customer displays on Customers page instantly
      setDbCustomers((prev) => {
        const filtered = prev.filter(
          (c) => c.id !== cust.id && c.name.toLowerCase() !== cust.name.toLowerCase(),
        );
        return [cust, ...filtered];
      });

      // Update lead stage in state
      setDbLeads((prev) =>
        prev.map((l) =>
          l.id === lead.id ? { ...l, stage: "Converted", converted_customer_id: cust.id } : l,
        ),
      );

      if (selectedLeadDetails && selectedLeadDetails.id === lead.id) {
        setSelectedLeadDetails((prev) =>
          prev ? { ...prev, stage: "Converted", converted_customer_id: cust.id } : null,
        );
      }

      toast.success(`${cust.name} is now a customer`, {
        description: "Open Customers to take orders or collect dues.",
      });
      reloadData();
    } catch (err) {
      console.error("Failed to convert lead:", err);
      toast.error("Could not convert lead", {
        description: err instanceof Error ? err.message : "Database error",
      });
    }
  };

  const handleUpdateLeadStage = async (
    leadId: string,
    newStage: "New" | "Qualified" | "Follow-up" | "Converted",
  ) => {
    try {
      if (newStage === "Converted") {
        const targetLead =
          dbLeads.find((l) => l.id === leadId) ||
          (selectedLeadDetails?.id === leadId ? selectedLeadDetails : null);
        if (targetLead) {
          await handleConvertLead(targetLead);
          return;
        }
      }
      await updateLeadStage(leadId, newStage, currentUser?.name || "Sales Executive");
      setDbLeads((prev) => prev.map((l) => (l.id === leadId ? { ...l, stage: newStage } : l)));
      if (selectedLeadDetails && selectedLeadDetails.id === leadId) {
        setSelectedLeadDetails((prev) => (prev ? { ...prev, stage: newStage } : null));
      }
      reloadData();
    } catch (err) {
      console.error("Failed to update lead stage:", err);
    }
  };

  const openEditCustomer = (c: DBCustomer) => {
    const matchingLead = dbLeads.find(
      (l) =>
        l.converted_customer_id === c.id ||
        (l.business_name && l.business_name.toLowerCase() === c.name.toLowerCase()) ||
        (l.contact_person &&
          c.contact_person &&
          l.contact_person.toLowerCase() === c.contact_person.toLowerCase()),
    );

    setEditCustId(c.id || "");
    setEditCustName(c.name);
    setEditCustContact(c.contact_person || matchingLead?.contact_person || "");
    setEditCustPhone(c.phone || matchingLead?.phone || "");
    setEditCustEmail(c.email || matchingLead?.email || "");
    setEditCustAddress(c.address || matchingLead?.city || "");
    setEditCustNotes(c.notes || matchingLead?.requirement || "");
    setEditCustStatus(c.status || "Active");
    setEditCustCreditDays(String(c.credit_days || 30));
    setEditCustCompany(c.company_id || "asian");
    setEditCustModal(true);
  };

  const handleUpdateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editCustId) return;
    const requiredError =
      missingRequired([{ label: "Customer / business name", value: editCustName }]) ||
      missingPhone("Phone number", editCustPhone);
    if (requiredError) {
      toast.error("Required fields missing", { description: requiredError });
      return;
    }
    try {
      const updated = await updateCustomer({
        id: editCustId,
        name: editCustName.trim(),
        contactPerson: editCustContact,
        phone: editCustPhone.trim(),
        email: editCustEmail,
        address: editCustAddress,
        notes: editCustNotes,
        status: editCustStatus,
        creditDays: parseInt(editCustCreditDays, 10) || 30,
        companyId: editCustCompany,
        userName: currentUser?.name || "Supervisor",
      });

      setDbCustomers((prev) => prev.map((c) => (c.id === editCustId ? updated : c)));
      if (selectedCustomerDetails && selectedCustomerDetails.id === editCustId) {
        setSelectedCustomerDetails(updated);
      }
      setEditCustModal(false);
      reloadData();
    } catch (err: unknown) {
      alert(`Failed to update customer: ${err instanceof Error ? err.message : "Error"}`);
    }
  };

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    const contactPerson =
      custContact.trim() ||
      (currentUser?.role === "sales" ? custLegalName.trim() : custContact.trim());
    const requiredError =
      missingRequired([
        { label: "Legal name", value: custLegalName },
        { label: "Contact person", value: contactPerson },
      ]) || missingPhone("Phone number", custPhone);
    if (requiredError) {
      toast.error("Required fields missing", { description: requiredError });
      return;
    }
    const createdName = custLegalName.trim();
    const createdCompany = custCompany || visitFirm || "asian";
    await createCustomer({
      companyId: createdCompany,
      name: createdName,
      tradeName: custTradeName,
      phone: custPhone.trim(),
      email: custEmail,
      gstin: custGstin,
      billingAddress: custBillingAddress,
      shippingAddress: custShippingAddress,
      customerType: custType,
      contactPerson,
      creditLimit: currentUser?.role === "sales" ? 0 : parseFloat(custCreditLimit) || 0,
      creditDays: currentUser?.role === "sales" ? 30 : parseInt(custCreditDays) || 30,
      creatorName: currentUser?.name || "Sales",
    });
    setCustModal(false);
    setCustLegalName("");
    setCustTradeName("");
    setCustPhone("");
    setCustEmail("");
    setCustGstin("");
    setCustBillingAddress("");
    setCustShippingAddress("");
    setCustType("Wholesale");
    setCustContact("");
    setCustCreditLimit("0");
    setCustCreditDays("30");
    setSalesCustMore(false);
    // Visit log: keep company + auto-select the client just created.
    if (module === "field-visits") {
      setVisitFirm(createdCompany);
      setVisitSelectedCustomer(createdName);
      toast.success(`${createdName} added — selected for this visit.`);
    }
    reloadData();
  };

  const handleRefreshGps = async () => {
    try {
      setGpsLocation(await captureLiveGps());
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not refresh GPS.");
    }
  };

  const handleTakeProofPhoto = async () => {
    saveVisitCameraDraft({
      visitFirm,
      visitSelectedCustomer,
      visitPurpose,
      visitCustomPurpose,
      visitRequirement,
      visitLogDate: visitLogDate || "",
      visitLogTime: visitLogTime || "",
      gpsLocation,
      proofPhotos,
      visitOrderProductId,
      visitOrderQty,
      visitOrderUnit,
      visitOrderPrice,
      visitOrderGstRate,
      visitOrderIsInterstate,
      visitOrderTransportMode,
      visitOrderDispatchDetails,
      visitOrderTerms,
    });
    try {
      const dataUrl = await takeLivePhoto();
      clearVisitCameraDraft();
      setProofPhotos((prev) => [...prev, dataUrl]);
    } catch (err) {
      clearVisitCameraDraft();
      if (err instanceof Error && /cancel|No photo/i.test(err.message)) return;
      toast.error(err instanceof Error ? err.message : "Camera capture failed.");
    }
  };

  useEffect(() => {
    if (module !== "field-visits") return;
    const draft = consumeVisitCameraDraft();
    if (!draft) return;
    setTab("Log a visit");
    if (draft.visitFirm) setVisitFirm(draft.visitFirm);
    if (draft.visitSelectedCustomer) setVisitSelectedCustomer(draft.visitSelectedCustomer);
    if (draft.visitPurpose) setVisitPurpose(draft.visitPurpose);
    if (draft.visitCustomPurpose) setVisitCustomPurpose(draft.visitCustomPurpose);
    if (draft.visitRequirement) setVisitRequirement(draft.visitRequirement);
    if (draft.visitLogDate) setVisitLogDate(draft.visitLogDate);
    if (draft.visitLogTime) setVisitLogTime(draft.visitLogTime);
    if (draft.gpsLocation) setGpsLocation(draft.gpsLocation);
    if (Array.isArray(draft.proofPhotos) && draft.proofPhotos.length > 0) {
      setProofPhotos(draft.proofPhotos);
    }
    if (draft.visitOrderProductId !== undefined) setVisitOrderProductId(draft.visitOrderProductId);
    if (draft.visitOrderQty !== undefined) setVisitOrderQty(draft.visitOrderQty);
    if (draft.visitOrderUnit !== undefined) setVisitOrderUnit(draft.visitOrderUnit);
    if (draft.visitOrderPrice !== undefined) setVisitOrderPrice(draft.visitOrderPrice);
    if (draft.visitOrderGstRate !== undefined) setVisitOrderGstRate(draft.visitOrderGstRate);
    if (draft.visitOrderIsInterstate !== undefined) {
      setVisitOrderIsInterstate(draft.visitOrderIsInterstate);
    }
    if (draft.visitOrderTransportMode !== undefined) {
      setVisitOrderTransportMode(draft.visitOrderTransportMode);
    }
    if (draft.visitOrderDispatchDetails !== undefined) {
      setVisitOrderDispatchDetails(draft.visitOrderDispatchDetails);
    }
    if (draft.visitOrderTerms !== undefined) setVisitOrderTerms(draft.visitOrderTerms);
  }, [module]);

  const startVoiceRecording = async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        alert("Audio recording is not supported on this browser.");
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioStreamRef.current = stream;
      audioChunksRef.current = [];

      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : MediaRecorder.isTypeSupported("audio/mp4")
            ? "audio/mp4"
            : "";

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const type = recorder.mimeType || "audio/webm";
        const audioBlob = new Blob(audioChunksRef.current, { type });
        const reader = new FileReader();
        reader.onloadend = () => {
          const base64Audio = reader.result as string;
          setVoiceAudioDataUrl(base64Audio);
          setHasVoiceNote(true);
        };
        reader.readAsDataURL(audioBlob);

        if (audioStreamRef.current) {
          audioStreamRef.current.getTracks().forEach((track) => track.stop());
          audioStreamRef.current = null;
        }
      };

      recorder.start(250);
      setIsRecording(true);
      setRecordingDuration(0);
      setHasVoiceNote(false);
      setVoiceAudioDataUrl(null);

      // Start live 1-second interval to accurately count recording duration
      recordStartTimeRef.current = Date.now();
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
      recordTimerRef.current = setInterval(() => {
        const elapsed = Math.max(1, Math.round((Date.now() - recordStartTimeRef.current) / 1000));
        setRecordingDuration(elapsed);
      }, 1000);
    } catch (err: unknown) {
      console.error("Microphone error:", err);
      alert(
        `Could not access microphone: ${err instanceof Error ? err.message : "Permission denied"}. Please allow microphone permissions in your browser.`,
      );
      setIsRecording(false);
    }
  };

  const stopVoiceRecording = () => {
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    const finalDuration = Math.max(
      1,
      Math.round((Date.now() - (recordStartTimeRef.current || Date.now())) / 1000),
    );
    setRecordingDuration(finalDuration);

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach((track) => track.stop());
      audioStreamRef.current = null;
    }
    setIsRecording(false);
  };

  const clearVoiceMemo = () => {
    if (isRecording) stopVoiceRecording();
    stopCurrentAudio();
    setHasVoiceNote(false);
    setVoiceAudioDataUrl(null);
    setRecordingDuration(0);
    audioChunksRef.current = [];
    mediaRecorderRef.current = null;
  };

  const revokeAudioObjectUrl = () => {
    if (audioObjectUrlRef.current) {
      URL.revokeObjectURL(audioObjectUrlRef.current);
      audioObjectUrlRef.current = null;
    }
  };

  /** Convert stored data: URLs into blob: object URLs for reliable CSP-safe playback. */
  const resolvePlayableAudioUrl = (audioUrl: string): string => {
    if (!audioUrl.startsWith("data:audio")) return audioUrl;
    try {
      const comma = audioUrl.indexOf(",");
      if (comma < 0) return audioUrl;
      const header = audioUrl.slice(0, comma);
      const payload = audioUrl.slice(comma + 1);
      const mimeMatch = header.match(/^data:([^;,]+)/i);
      const mime = mimeMatch?.[1] || "audio/webm";
      const isBase64 = /;base64/i.test(header);
      const bytes = isBase64
        ? Uint8Array.from(atob(payload), (c) => c.charCodeAt(0))
        : new TextEncoder().encode(decodeURIComponent(payload));
      revokeAudioObjectUrl();
      const objectUrl = URL.createObjectURL(new Blob([bytes], { type: mime }));
      audioObjectUrlRef.current = objectUrl;
      return objectUrl;
    } catch {
      return audioUrl;
    }
  };

  const stopCurrentAudio = () => {
    if (speechIntervalRef.current) {
      clearInterval(speechIntervalRef.current);
      speechIntervalRef.current = null;
    }
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      audioPlayerRef.current.currentTime = 0;
      audioPlayerRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlayingAudio(false);
    setIsPlayingPreview(false);
    setAudioTimer(0);
  };

  const playRecordedAudioUrl = (
    audioUrl: string,
    expectedDuration?: number,
    onEnd?: () => void,
  ) => {
    stopCurrentAudio();
    const playableUrl = resolvePlayableAudioUrl(audioUrl);
    setPlayableVisitAudioSrc(playableUrl);
    const audio = new Audio(playableUrl);
    audioPlayerRef.current = audio;

    if (expectedDuration && expectedDuration > 0) {
      setAudioTotalDuration(expectedDuration);
    }

    audio.onloadedmetadata = () => {
      if (!isNaN(audio.duration) && isFinite(audio.duration) && audio.duration > 0) {
        setAudioTotalDuration(Math.round(audio.duration));
      } else if (expectedDuration && expectedDuration > 0) {
        setAudioTotalDuration(expectedDuration);
      }
    };

    audio.ondurationchange = () => {
      if (!isNaN(audio.duration) && isFinite(audio.duration) && audio.duration > 0) {
        setAudioTotalDuration(Math.round(audio.duration));
      }
    };

    audio.ontimeupdate = () => {
      const cur = Math.round(audio.currentTime);
      setAudioTimer(cur);
      if (cur > audioTotalDuration) {
        setAudioTotalDuration(cur);
      }
    };

    audio.onended = () => {
      setIsPlayingAudio(false);
      setIsPlayingPreview(false);
      setAudioTimer(0);
      if (onEnd) onEnd();
    };

    audio.onerror = () => {
      setIsPlayingAudio(false);
      setIsPlayingPreview(false);
      toast.error("Could not play voice memo", {
        description: "The recording could not be decoded by this browser.",
      });
    };

    audio
      .play()
      .then(() => {
        setIsPlayingAudio(true);
      })
      .catch((err) => {
        setIsPlayingAudio(false);
        setIsPlayingPreview(false);
        toast.error("Could not play voice memo", {
          description: err instanceof Error ? err.message : "Playback was blocked.",
        });
      });
  };

  const playAudioMemo = (v: DBFieldVisit) => {
    if (isPlayingAudio && selectedVisitAudio?.id === v.id) {
      stopCurrentAudio();
      return;
    }

    stopCurrentAudio();
    setSelectedVisitAudio(v);

    // Duration labels like "voice-memo-12s.m4a" — never parse inside data: payloads.
    const path = v.voice_recording_path || "";
    const isPlayableSrc =
      path.startsWith("data:audio") || path.startsWith("http") || path.startsWith("blob:");
    const match = !isPlayableSrc
      ? path.match(/voice-memo-(\d+)s/i) || path.match(/(\d+)s/i)
      : null;
    const parsedDuration = match && match[1] ? parseInt(match[1], 10) : undefined;
    if (parsedDuration && parsedDuration > 0) {
      setAudioTotalDuration(parsedDuration);
    } else {
      setAudioTotalDuration(8);
    }

    if (isPlayableSrc) {
      playRecordedAudioUrl(path, parsedDuration);
    } else {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const text = v.outcome_notes
          ? `Field briefing for ${v.customer_name}. Purpose: ${v.purpose}. Findings: ${v.outcome_notes}`
          : `Field visit memo for ${v.customer_name}. Completed by ${v.assigned_to_name}.`;
        const utterance = new SpeechSynthesisUtterance(text);
        const estDuration = Math.max(5, Math.round(text.length / 13));
        const effectiveDuration = parsedDuration || estDuration;
        setAudioTotalDuration(effectiveDuration);
        setAudioTimer(0);

        utterance.onstart = () => {
          setIsPlayingAudio(true);
          setAudioTimer(0);
          if (speechIntervalRef.current) clearInterval(speechIntervalRef.current);
          speechIntervalRef.current = setInterval(() => {
            setAudioTimer((prev) => {
              const next = prev + 1;
              if (next >= effectiveDuration) {
                if (speechIntervalRef.current) clearInterval(speechIntervalRef.current);
                return effectiveDuration;
              }
              return next;
            });
          }, 1000);
        };
        utterance.onend = () => {
          if (speechIntervalRef.current) {
            clearInterval(speechIntervalRef.current);
            speechIntervalRef.current = null;
          }
          setIsPlayingAudio(false);
          setAudioTimer(0);
        };
        utterance.onerror = () => {
          if (speechIntervalRef.current) {
            clearInterval(speechIntervalRef.current);
            speechIntervalRef.current = null;
          }
          setIsPlayingAudio(false);
        };
        window.speechSynthesis.speak(utterance);
      }
    }
  };

  const handleInboundStock = async (e: React.FormEvent) => {
    e.preventDefault();
    const qty = parseFloat(inboundQty);
    const requiredError =
      missingRequired([{ label: "Product", value: inboundProductId }]) ||
      (!Number.isFinite(qty) || qty <= 0
        ? "Inbound quantity is required (must be greater than 0)."
        : null);
    if (requiredError) {
      toast.error("Required fields missing", { description: requiredError });
      return;
    }
    const reorder = parseFloat(inboundReorder);
    await inboundStock({
      productId: inboundProductId,
      additionalQuantity: qty,
      newReorderLevel: isNaN(reorder) ? undefined : reorder,
      notes: inboundNotes,
      userName: currentUser?.name || "Supervisor",
    });
    setInboundModal(false);
    setInboundNotes("");
    reloadData();
  };

  const openEditStock = (product: DBProduct) => {
    setEditStockProduct(product);
    setEditStockOnHand(String(product.on_hand ?? 0));
    setEditStockReorder(String(product.reorder_level ?? 20));
    setEditStockUnitPrice(String(product.unit_price ?? 0));
    setEditStockWholesalePrice(String(product.wholesale_price ?? product.unit_price ?? 0));
    const isPreset = PRESET_UNITS.some((u) => u.value === product.unit);
    if (isPreset) {
      setIsCustomEditStockUnit(false);
      setCustomEditStockUnit("");
      setEditStockUnit(product.unit || "kg");
    } else {
      setIsCustomEditStockUnit(true);
      setCustomEditStockUnit(product.unit || "");
      setEditStockUnit(product.unit || "kg");
    }
    setEditStockReason("Physical inventory recount / audit");
    setEditStockNotes("");
    setEditStockModal(true);
  };

  const handleUpdateStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editStockProduct?.id) {
      toast.error("No product selected");
      return;
    }
    const newOnHand = parseFloat(editStockOnHand);
    const newPrice = parseFloat(editStockUnitPrice);
    const newWholesale = parseFloat(editStockWholesalePrice);
    const requiredError =
      (!Number.isFinite(newOnHand) || newOnHand < 0
        ? "On-hand stock is required (0 or greater)."
        : null) ||
      (!Number.isFinite(newPrice) || newPrice <= 0
        ? "Selling price is required (must be greater than 0)."
        : null) ||
      (!Number.isFinite(newWholesale) || newWholesale <= 0
        ? "Wholesale price is required (must be greater than 0)."
        : null);
    if (requiredError) {
      toast.error("Required fields missing", { description: requiredError });
      return;
    }
    const newReorder = parseFloat(editStockReorder);

    try {
      const fullReason = [
        editStockReason,
        editStockNotes.trim() ? `Note: ${editStockNotes.trim()}` : "",
      ]
        .filter(Boolean)
        .join(" · ");

      const finalUnit = isCustomEditStockUnit
        ? customEditStockUnit.trim() || editStockUnit
        : editStockUnit;

      const updated = await updateProductStock({
        productId: editStockProduct.id,
        onHand: newOnHand,
        reorderLevel: isNaN(newReorder) ? undefined : newReorder,
        unitPrice: newPrice,
        wholesalePrice: newWholesale,
        unit: finalUnit,
        reason: fullReason,
        userName: currentUser?.name || "Supervisor",
      });

      setDbProducts((prev) => prev.map((p) => (p.id === editStockProduct.id ? updated : p)));
      if (editStockProduct.id === updated.id) {
        setEditStockProduct(updated);
      }
      setEditStockModal(false);
      reloadData();
    } catch (err: unknown) {
      alert(`Failed to update stock: ${err instanceof Error ? err.message : "Unknown error"}`);
    }
  };

  const handleSaveVisit = async () => {
    if (!canLogFieldVisit) {
      toast.error("Only sales can log field visits.");
      return;
    }
    const requiredError = missingRequired([
      { label: "Firm / company", value: visitFirm },
      { label: "Client", value: visitSelectedCustomer },
    ]);
    if (requiredError) {
      toast.error("Required fields missing", { description: requiredError });
      return;
    }
    const clientName = visitSelectedCustomer;

    const matchedCust = dbCustomers.find(
      (c) =>
        c.name.toLowerCase() === clientName.toLowerCase() &&
        (c.company_id === visitFirm || company === "all"),
    );

    const effectivePurpose =
      visitPurpose === "Custom" ? visitCustomPurpose.trim() || "Client Meeting" : visitPurpose;

    const shouldCreateInlineOrder =
      currentUser?.role !== "sales" &&
      visitPurpose === "Order booking" &&
      visitOrderProductId.trim().length > 0;
    const selectedOrderProduct = shouldCreateInlineOrder
      ? dbProducts.find((p) => p.id === visitOrderProductId)
      : undefined;

    let orderQty = 0;
    let orderFactor = 1;
    let orderEffectiveUnitPrice = 0;
    let orderTaxAmount = 0;
    let orderCombinedNotes = "";

    if (shouldCreateInlineOrder) {
      if (!selectedOrderProduct) {
        toast.error("Selected product not found in inventory.");
        return;
      }
      orderQty = Number(visitOrderQty);
      const basePrice = Number(visitOrderPrice);
      if (!Number.isFinite(orderQty) || orderQty <= 0) {
        toast.error("Please enter a valid order quantity.");
        return;
      }
      if (!Number.isFinite(basePrice) || basePrice <= 0) {
        toast.error("Please enter a valid unit price.");
        return;
      }
      const baseUnit = selectedOrderProduct.unit || "kg";
      orderFactor = unitConversionFactor(visitOrderUnit, baseUnit);
      const qtyInBaseUnit = orderQty * orderFactor;
      const availableStock = Math.max(
        0,
        Number(selectedOrderProduct.on_hand ?? 0) - Number(selectedOrderProduct.reserved ?? 0),
      );
      if (qtyInBaseUnit > availableStock) {
        toast.message("Order will be recorded with a replenishment balance", {
          description: `${availableStock.toLocaleString("en-IN")} ${baseUnit} available now; ${(
            qtyInBaseUnit - availableStock
          ).toLocaleString("en-IN", { maximumFractionDigits: 3 })} ${baseUnit} will remain to fulfill later.`,
        });
      }
      orderEffectiveUnitPrice = basePrice * orderFactor;
      const subtotal = orderQty * orderEffectiveUnitPrice;
      const gstPct = Math.max(0, Number(visitOrderGstRate) || 0);
      orderTaxAmount = Math.round(((subtotal * gstPct) / 100) * 100) / 100;

      const noteParts: string[] = [];
      if (gstPct > 0) {
        if (visitOrderIsInterstate) {
          noteParts.push(`[IGST: ${gstPct}% (₹${orderTaxAmount.toLocaleString("en-IN")})]`);
        } else {
          const halfPct = gstPct / 2;
          const halfAmt = Math.round((orderTaxAmount / 2) * 100) / 100;
          noteParts.push(
            `[CGST: ${halfPct}% (₹${halfAmt.toLocaleString("en-IN")}) + SGST: ${halfPct}% (₹${halfAmt.toLocaleString("en-IN")})]`,
          );
        }
      }
      if (visitOrderDispatchDetails.trim()) {
        noteParts.push(`[Dispatch: ${visitOrderDispatchDetails.trim()}]`);
      }
      if (visitOrderTerms.trim()) {
        noteParts.push(`[Terms: ${visitOrderTerms.trim()}]`);
      }
      if (visitRequirement.trim()) {
        noteParts.push(visitRequirement.trim());
      }
      orderCombinedNotes = noteParts.join(" | ");
    }

    setVisitOrderSubmitting(true);
    try {
      if (shouldCreateInlineOrder && selectedOrderProduct) {
        const orderRes = await createOrder({
          companyId: visitFirm,
          customerName: clientName,
          productId: selectedOrderProduct.id,
          productName: selectedOrderProduct.name,
          quantity: orderQty,
          unit: visitOrderUnit,
          unitPrice: orderEffectiveUnitPrice,
          catalogPrice: selectedOrderProduct.unit_price,
          wholesalePrice: selectedOrderProduct.wholesale_price,
          tax: orderTaxAmount,
          deliveryAddress: matchedCust?.address || undefined,
          notes: orderCombinedNotes || undefined,
          creatorName: currentUser?.name || "Sales Executive",
          transportMode: visitOrderTransportMode,
        });
        if (!orderRes.success) {
          toast.error("Order not created", {
            description: orderRes.error || "Order could not be created.",
          });
          return;
        }
        toast.success(
          orderRes.shortage ? "Order created — stock replenishment needed" : "Order created from visit",
          {
            description: orderRes.shortage
              ? `Order #${orderRes.orderId} is recorded for the full quantity; ${orderRes.shortageQty} ${visitOrderUnit} remain to fulfill.`
              : `Order #${orderRes.orderId} booked for ${clientName}.`,
          },
        );
      }

      await scheduleFieldVisit({
        companyId: visitFirm,
        customerName: clientName,
        customerId: matchedCust?.id,
        purpose: effectivePurpose,
        scheduledDate: (visitLogDate || new Date().toISOString().split("T")[0]) || "",
        scheduledTime:
          visitLogTime || new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        assignedTo: currentUser?.id,
        assignedToName: currentUser?.name || "Sales Executive",
        creatorName: currentUser?.name || "Sales Executive",
        outcomeNotes: visitRequirement || "Visit completed on site.",
        gpsLatitude: gpsLocation?.lat || 12.9716,
        gpsLongitude: gpsLocation?.lng || 77.5946,
        photos: proofPhotos,
        voiceRecordingPath:
          voiceAudioDataUrl ||
          (hasVoiceNote ? `voice-memo-${recordingDuration || 8}s.m4a` : undefined),
        status: "Completed",
      });

      setVisitSuccessNotice(
        shouldCreateInlineOrder
          ? `Visit to "${clientName}" & Order saved successfully!`
          : `Visit to "${clientName}" saved.`,
      );
      setTimeout(() => setVisitSuccessNotice(null), 5000);
      setVisitRequirement("");
      setHasVoiceNote(false);
      setVoiceAudioDataUrl(null);
      setRecordingDuration(0);
      setGpsLocation(null);
      setProofPhotos([]);
      setVisitCustomPurpose("");
      setSalesVisitProofOpen(false);
      setVisitOrderProductId("");
      setVisitOrderQty("1");
      setVisitOrderUnit("kg");
      setVisitOrderPrice("");
      setVisitOrderGstRate("18");
      setVisitOrderIsInterstate(false);
      setVisitOrderTransportMode("Logistics / Assigned Vehicle");
      setVisitOrderDispatchDetails("");
      setVisitOrderTerms("");
      setVisitLogDate(new Date().toISOString().split("T")[0]);
      setVisitLogTime(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
      setTab("Visit history");
      reloadData();
    } finally {
      setVisitOrderSubmitting(false);
    }
  };

  const handleCreateOrderFromVisit = async () => {
    if (!canLogFieldVisit) {
      toast.error("Only sales can log field visits.");
      return;
    }
    const requiredError = missingRequired([
      { label: "Firm / company", value: visitFirm },
      { label: "Client", value: visitSelectedCustomer },
    ]);
    if (requiredError) {
      toast.error("Required fields missing", { description: requiredError });
      return;
    }
    const clientName = visitSelectedCustomer;

    const matchedCust = dbCustomers.find(
      (c) =>
        c.name.toLowerCase() === clientName.toLowerCase() &&
        (c.company_id === visitFirm || company === "all"),
    );

    const effectivePurpose =
      visitPurpose === "Custom" ? visitCustomPurpose.trim() || "Client Meeting" : visitPurpose;

    await scheduleFieldVisit({
      companyId: visitFirm,
      customerName: clientName,
      customerId: matchedCust?.id,
      purpose: effectivePurpose,
      scheduledDate: new Date().toISOString().split("T")[0] || "",
      scheduledTime: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      assignedTo: currentUser?.id,
      assignedToName: currentUser?.name || "Ravi Kumar",
      creatorName: currentUser?.name || "Ravi Kumar",
      outcomeNotes: visitRequirement || "Order conversion initiated from field visit.",
      gpsLatitude: gpsLocation?.lat || 12.9716,
      gpsLongitude: gpsLocation?.lng || 77.5946,
      photos: proofPhotos,
      voiceRecordingPath:
        voiceAudioDataUrl ||
        (hasVoiceNote ? `voice-memo-${recordingDuration || 8}s.m4a` : undefined),
      status: "Completed",
    });

    setVisitCustomPurpose("");
    setVoiceAudioDataUrl(null);
    setHasVoiceNote(false);
    setProofPhotos([]);
    setSalesVisitProofOpen(false);
    reloadData();

    navigateToCreateOrder({
      customerName: clientName,
      companyId: visitFirm,
      notes: visitRequirement || `Converted from field visit (${effectivePurpose})`,
    });
  };

  const openAddVehicleModal = () => {
    setEditingVehicle(null);
    setTruckName("");
    setTruckPlate("");
    setTruckCapacity("2.5 Tons");
    setTruckCompanyId(company !== "all" ? company : "asian");
    setTruckStatus("Available / At Godown");
    setVehicleModal(true);
  };

  const openEditVehicleModal = (veh: DBVehicle) => {
    setEditingVehicle(veh);
    setTruckName(veh.make_model || veh.name || "");
    setTruckPlate(veh.plate_number || "");
    setTruckCapacity(veh.capacity || "2.5 Tons");
    setTruckCompanyId(veh.company_id || "all");
    setTruckStatus(veh.status || "Available / At Godown");
    setVehicleModal(true);
  };

  const handleSaveVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    const requiredError = missingRequired([
      { label: "Vehicle make & model", value: truckName },
      { label: "Plate registration number", value: truckPlate },
    ]);
    if (requiredError) {
      toast.error("Required fields missing", { description: requiredError });
      return;
    }
    setVehicleSaving(true);
    try {
      if (editingVehicle) {
        await updateVehicle(editingVehicle.id, {
          companyId: truckCompanyId,
          plateNumber: truckPlate.trim(),
          makeModel: truckName.trim() || editingVehicle.make_model,
          capacity: truckCapacity.trim() || undefined,
          status: truckStatus,
          updatedByName: currentUser?.name || "Super Admin",
        });
      } else {
        await createVehicle({
          companyId: truckCompanyId,
          plateNumber: truckPlate.trim(),
          makeModel: truckName.trim() || "Commercial Truck",
          capacity: truckCapacity.trim() || "2.5 Tons",
          status: truckStatus,
          creatorName: currentUser?.name || "Super Admin",
        });
      }
      setVehicleModal(false);
      setEditingVehicle(null);
      toast.success(editingVehicle ? "Vehicle updated" : "Vehicle added");
      reloadData();
    } catch (err: unknown) {
      toast.error("Could not save vehicle", {
        description: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setVehicleSaving(false);
    }
  };

  const handleDeleteVehicle = async (vehicle: DBVehicle) => {
    if (!isSuperAdmin) {
      alert("Only Super Admin can delete vehicles.");
      return;
    }
    setDeleteTarget({
      type: "Fleet Vehicle",
      id: vehicle.id,
      name: `${vehicle.plate_number} (${vehicle.make_model})`,
      onDelete: async () => {
        await deleteVehicle(vehicle.id, currentUser?.name);
        setDbVehicles((prev) => prev.filter((v) => v.id !== vehicle.id));
      },
    });
  };

  const handleMarkVehicleReturned = async (plateNumber?: string) => {
    if (!plateNumber) return;
    try {
      await updateVehicleStatus(
        plateNumber,
        "Returned to Godown",
        currentUser?.name || "Logistics",
        "Marked returned to godown after delivery completion",
      );
      reloadData();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : String(err));
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalUnit = isCustomProdUnit ? customProdUnit.trim() : prodUnit;
    const requiredError =
      missingRequired([
        { label: "Product code (SKU)", value: prodCode },
        { label: "Product name", value: prodName },
        { label: "Category", value: prodCategory },
        { label: "Unit", value: finalUnit },
        { label: "Selling price", value: prodPrice },
        { label: "Wholesale price", value: prodWholesalePrice },
      ]);
    if (requiredError) {
      toast.error("Required fields missing", { description: requiredError });
      return;
    }
    const sp = parseFloat(prodPrice);
    const wp = parseFloat(prodWholesalePrice);
    if (isNaN(sp) || sp <= 0) {
      toast.error("Please enter a valid Selling Price (₹)");
      return;
    }
    if (isNaN(wp) || wp <= 0) {
      toast.error("Please enter a valid Wholesale Price (₹)");
      return;
    }
    await createProduct({
      companyId: prodCompany,
      code: prodCode.trim(),
      name: prodName.trim(),
      category: prodCategory.trim(),
      unit: finalUnit || "units",
      unitPrice: sp,
      wholesalePrice: wp,
      onHand: parseFloat(prodOnHand) || 0,
      reorderLevel: parseFloat(prodReorder) || 20,
      creatorName: currentUser?.name || "Ravi Kumar",
    });
    setProdModal(false);
    setProdCode("");
    setProdName("");
    setProdPrice("350");
    setProdWholesalePrice("300");
    setIsCustomProdUnit(false);
    setCustomProdUnit("");
    reloadData();
  };

  const handleViewPurchaseOrder = (po: DBPurchaseOrder) => {
    const uploaded = getPurchaseOrderDocument(po.id);
    if (uploaded) {
      openPurchaseOrderDocument(po.id);
      return;
    }
    const supplier = dbSuppliers.find(
      (profile) =>
        profile.company_id === po.company_id &&
        profile.name.trim().toLocaleLowerCase() === po.supplier_name.trim().toLocaleLowerCase(),
    );
    const html = buildPurchaseOrderHtml(po, supplier);
    const win = window.open("", "_blank");
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
    }
  };

  const updatePoLine = (key: string, patch: Partial<PoLineDraft>) => {
    setPoLines((prev) => prev.map((line) => (line.key === key ? { ...line, ...patch } : line)));
  };

  const handleCreatePO = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasPermission("purchases.create")) {
      toast.error("You do not have permission to create purchase orders.");
      return;
    }
    if (!poSupplier.trim()) {
      toast.error("Required fields missing", { description: "Supplier is required." });
      return;
    }
    if (poLines.length === 0) {
      toast.error("Add at least one product line.");
      return;
    }

    const prepared: Array<{
      productId: string;
      productName: string;
      quantity: number;
      unit: string;
      unitPrice: number;
    }> = [];
    for (let i = 0; i < poLines.length; i++) {
      const line = poLines[i]!;
      const catalog = poCatalogProducts.find((p) => p.id === line.productId);
      const unit = (line.isCustomUnit ? line.customUnit.trim() : line.unit) || catalog?.unit || "kg";
      const qty = parseFloat(line.quantity);
      const rate = parseFloat(line.price);
      const name = (line.productName.trim() || catalog?.name || "").trim();
      if (!catalog?.id) {
        toast.error(`Line ${i + 1}: select a catalog product.`);
        return;
      }
      if (!name) {
        toast.error(`Line ${i + 1}: product name is required.`);
        return;
      }
      if (!unit) {
        toast.error(`Line ${i + 1}: unit is required.`);
        return;
      }
      if (!Number.isFinite(qty) || qty <= 0) {
        toast.error(`Line ${i + 1}: quantity must be greater than 0.`);
        return;
      }
      if (!Number.isFinite(rate) || rate <= 0) {
        toast.error(`Line ${i + 1}: rate must be greater than 0.`);
        return;
      }
      prepared.push({
        productId: catalog.id,
        productName: name,
        quantity: qty,
        unit,
        unitPrice: rate,
      });
    }

    const companyId = poCompany === "all" ? "ganesh" : poCompany;
    const basePoId = suggestPurchaseOrderNumber(poCompany, String(Date.now()).slice(-2));
    try {
      for (let i = 0; i < prepared.length; i++) {
        const item = prepared[i]!;
        const poId =
          prepared.length === 1 ? basePoId : `${basePoId}-L${String(i + 1).padStart(2, "0")}`;
        await createPurchaseOrder({
          companyId,
          supplierName: poSupplier.trim(),
          productId: item.productId,
          productName: item.productName,
          quantity: item.quantity,
          unit: item.unit,
          unitPrice: item.unitPrice,
          poId,
          notes: encodePoNotes({
            text: poRemark,
            remark: poRemark,
            otherReferences: poOtherReferences,
            paymentTerms: poPaymentTerms,
            deliveryTerms: poDeliveryTerms,
            itemName: item.productName,
          }),
          creatorName: currentUser?.name || "Suresh Rao (Accounts)",
        });
      }
      setPoModal(false);
      setPoSupplier("");
      setPoLines([newPoLine()]);
      setPoProductPdfs([]);
      setPoPdfPreviewLineKey(null);
      setPoRemark("");
      setPoOtherReferences("");
      setPoPaymentTerms("");
      setPoDeliveryTerms("");
      setPoDocTick((n) => n + 1);
      toast.success(
        prepared.length === 1
          ? "Purchase order created. Download/print the PDF, then mark it as sent."
          : `${prepared.length} purchase order lines created for ${poSupplier.trim()}.`,
      );
      reloadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create purchase order(s).");
    }
  };

  const handleMarkPoSent = async (po: DBPurchaseOrder) => {
    if (!hasPermission("purchases.create") && !isSuperAdmin) {
      toast.error("Only Accounts can mark a purchase order as sent.");
      return;
    }
    if (po.status !== "Requested") {
      toast.error("Only Requested purchase orders can be marked as sent.");
      return;
    }
    try {
      await markPurchaseOrderSent(po.id, po.company_id, currentUser?.name || "Accounts");
      toast.success("Marked as sent — Logistics can verify arrival when stock lands.");
      reloadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not mark purchase order as sent.");
    }
  };

  const handleScheduleVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canLogFieldVisit) {
      toast.error("Only sales can schedule field visits.");
      return;
    }
    const requiredError = missingRequired([
      { label: "Customer name", value: visitCustomer },
      { label: "Date", value: visitDate },
      { label: "Time", value: visitTime },
    ]);
    if (requiredError) {
      toast.error("Required fields missing", { description: requiredError });
      return;
    }
    await scheduleFieldVisit({
      companyId: visitFirm || "asian",
      customerName: visitCustomer.trim(),
      purpose: visitPurpose,
      scheduledDate: visitDate,
      scheduledTime: visitTime.trim(),
      assignedTo: currentUser?.id,
      assignedToName: currentUser?.name || "Ravi Kumar",
      creatorName: currentUser?.name || "Ravi Kumar",
    });
    setVisitModal(false);
    setVisitCustomer("");
    reloadData();
  };

  const handleCompleteVisitAction = async (v: DBFieldVisit) => {
    if (!v.id) return;
    await completeFieldVisit(
      v.id,
      "Client meeting completed successfully. Order requirements gathered.",
      "Ravi Kumar",
      v.company_id,
    );
    reloadData();
  };

  const openReceiveGoods = (po: DBPurchaseOrder) => {
    if (!hasPermission("purchases.receive")) {
      toast.error("Only Supervisor can receive inbound stock against a purchase order.");
      return;
    }
    if (po.status !== "In transit" && !isSuperAdmin) {
      toast.error("Mark the PO as sent (In transit) before receiving goods.");
      return;
    }
    if (!po.product_id) {
      toast.error(
        "This PO is not linked to a catalog product. Ask Accounts to recreate it with a product selected.",
      );
      return;
    }
    const remaining = poRemainingQuantity(po);
    if (remaining <= 0) {
      toast.error("This purchase order is already fully received.");
      return;
    }
    setReceivePo(po);
  };

  const canEditPurchaseOrder = (po: DBPurchaseOrder) =>
    isSuperAdmin ||
    (hasPermission("purchases.create") &&
      po.status === "Requested" &&
      (Number(po.received_quantity) || 0) === 0);

  const openEditPo = (po: DBPurchaseOrder) => {
    if (!canEditPurchaseOrder(po)) {
      toast.error(
        "Accounts and Supervisors can edit unreceived Requested POs; Super Admin can edit any PO.",
      );
      return;
    }
    setEditingPo(po);
    setEditPoSupplier(po.supplier_name);
    setEditPoProduct(po.product_name);
    setEditPoQuantity(String(po.quantity));
    const presetUnit = presetPoUnitValue(po.unit || "");
    if (presetUnit) {
      setIsCustomEditPoUnit(false);
      setCustomEditPoUnit("");
      setEditPoUnit(po.unit || presetUnit);
    } else {
      setIsCustomEditPoUnit(true);
      setCustomEditPoUnit(po.unit || "");
      setEditPoUnit(po.unit || "");
    }
    setEditPoPrice(String(po.unit_price || 0));
    setEditPoCompany(po.company_id);
    setEditPoStatus(po.status);
    const poMeta = parsePoNotes(po.notes);
    setEditPoPaymentTerms(poMeta.paymentTerms || "");
    setEditPoDeliveryTerms(poMeta.deliveryTerms || "");
    setEditPoOtherReferences(poMeta.otherReferences || "");
    setEditPoRemark(poMeta.remark || poMeta.text || "");
    setEditPoModal(true);
  };

  const handleUpdatePO = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPo) return;
    if (!canEditPurchaseOrder(editingPo)) {
      toast.error("This PO can no longer be edited by your role.");
      return;
    }
    const qty = parseFloat(editPoQuantity);
    const unitRate = parseFloat(editPoPrice);
    const finalUnit = isCustomEditPoUnit ? customEditPoUnit.trim() || editPoUnit : editPoUnit;
    const requiredError =
      missingRequired([
        { label: "Supplier name", value: editPoSupplier },
        { label: "Product name", value: editPoProduct },
        { label: "Unit", value: finalUnit },
      ]) ||
      (!Number.isFinite(qty) || qty <= 0 ? "Quantity is required (must be greater than 0)." : null) ||
      (!Number.isFinite(unitRate) || unitRate < 0
        ? "Rate / unit price is required."
        : null);
    if (requiredError) {
      toast.error("Required fields missing", { description: requiredError });
      return;
    }

    try {
      const updated = await updatePurchaseOrder({
        id: editingPo.id,
        companyId: isSuperAdmin ? editPoCompany : editingPo.company_id,
        supplierName: editPoSupplier.trim(),
        productName: editPoProduct.trim(),
        quantity: qty,
        unit: finalUnit,
        unitPrice: unitRate,
        status: isSuperAdmin ? editPoStatus : editingPo.status,
        notes: encodePoNotes({
          ...parsePoNotes(editingPo.notes),
          text: editPoRemark,
          remark: editPoRemark,
          paymentTerms: editPoPaymentTerms,
          deliveryTerms: editPoDeliveryTerms,
          otherReferences: editPoOtherReferences,
        }),
        updaterName: currentUser?.name || "Admin",
      });

      setDbPOs((prev) => prev.map((p) => (p.id === editingPo.id ? updated : p)));
      setEditPoModal(false);
      setEditingPo(null);
      reloadData();
    } catch (err: unknown) {
      toast.error(
        `Failed to update Purchase Order: ${err instanceof Error ? err.message : "Error"}`,
      );
    }
  };

  const openEditVisit = (v: DBFieldVisit) => {
    setEditingVisit(v);
    setEditVisitDate(v.scheduled_date || new Date().toISOString().split("T")[0] || "");
    setEditVisitTime(v.scheduled_time || "10:00 AM");
    setEditVisitPurpose(v.purpose || "Follow-up");
    const cleanNotes = (v.outcome_notes || "")
      .replace(/\n?\[Edited once.*?\]/g, "")
      .replace(/\n?\[Edited on.*?\]/g, "")
      .trim();
    setEditVisitNotes(cleanNotes);
    setEditVisitModal(true);
  };

  const handleUpdateVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVisit?.id) return;
    if (currentUser?.role === "supervisor" || (!isSuperAdmin && currentUser?.role !== "sales")) {
      toast.error("Supervisors can view sales visits but cannot edit them.");
      return;
    }
    const requiredError = missingRequired([
      { label: "Visit date", value: editVisitDate },
      { label: "Visit time", value: editVisitTime },
    ]);
    if (requiredError) {
      toast.error("Required fields missing", { description: requiredError });
      return;
    }
    try {
      const isSalesUser = currentUser?.role === "sales";
      const tag = isSalesUser
        ? `\n[Edited once on ${new Date().toLocaleDateString()} by ${currentUser?.name || "Sales"}]`
        : `\n[Edited on ${new Date().toLocaleDateString()} by ${currentUser?.name || "Admin"}]`;
      const finalNotes = `${editVisitNotes.trim()}${tag}`;

      const updated = await updateFieldVisit({
        id: editingVisit.id,
        scheduledDate: editVisitDate,
        scheduledTime: editVisitTime,
        purpose: editVisitPurpose,
        outcomeNotes: finalNotes,
        updaterName: currentUser?.name || "User",
      });

      setDbVisits((prev) => prev.map((v) => (v.id === editingVisit.id ? updated : v)));
      setEditVisitModal(false);
      setEditingVisit(null);
      setVisitSuccessNotice("Field visit log updated successfully.");
      setTimeout(() => setVisitSuccessNotice(null), 5000);
      reloadData();
    } catch (err: unknown) {
      toast.error(
        `Failed to update field visit: ${err instanceof Error ? err.message : "Error"}`,
      );
    }
  };

  const pickDriverLogin = (preferredName?: string | null) => {
    const preferred = (preferredName || "").trim();
    const match =
      (preferred && driverChoices.find((d) => d.name === preferred)) ||
      (preferred &&
        driverChoices.find((d) => preferred.toLowerCase().includes(d.name.toLowerCase()))) ||
      null;
    if (match) {
      setDriverName(match.name);
      setDriverPhone(match.phone || "");
      return;
    }
    setDriverName("");
    setDriverPhone("");
  };

  const openDispatchModal = (o: DBOrder) => {
    if (isSupervisor && !isSuperAdmin) {
      toast.error("Logistics is view-only for Supervisor.");
      return;
    }
    setSelectedOrderForDispatch(o);
    if (o.transport_mode === "Manufacturer Vehicle") {
      setVehicleNo("Manufacturer Arranged");
      setDriverName(o.assigned_driver || "Manufacturer Representative");
      setDriverPhone(o.assigned_driver_phone || "");
    } else if (o.assigned_vehicle && o.assigned_vehicle !== "Manufacturer Arranged") {
      setVehicleNo(o.assigned_vehicle);
      pickDriverLogin(o.assigned_driver);
    } else {
      const avail = dbVehicles.find((v) => v.status !== "Dispatched / On Delivery");
      setVehicleNo(avail?.plate_number || "");
      pickDriverLogin(o.assigned_driver);
    }
    setDispatchModal(true);
  };

  const handleDispatchOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSupervisor && !isSuperAdmin) {
      toast.error("Logistics is view-only for Supervisor.");
      return;
    }
    if (!selectedOrderForDispatch) return;
    const isManufacturer =
      selectedOrderForDispatch.transport_mode === "Manufacturer Vehicle";
    const requiredError = isManufacturer
      ? missingRequired([{ label: "Delivery date", value: dispatchDate }])
      : missingRequired([
          { label: "Delivery date", value: dispatchDate },
          { label: "Fleet vehicle", value: vehicleNo },
          { label: "Driver name", value: driverName },
        ]);
    if (requiredError) {
      toast.error("Required fields missing", { description: requiredError });
      return;
    }
    const matchingInv = dbInvoices.find(
      (i) =>
        i.order_id === selectedOrderForDispatch.id ||
        i.id === `INV-${selectedOrderForDispatch.id.replace("ORD-", "")}`,
    );

    const effVehicleNo = isManufacturer ? "Manufacturer Arranged" : vehicleNo;

    try {
      await dispatchDelivery({
        orderId: selectedOrderForDispatch.id,
        companyId: selectedOrderForDispatch.company_id,
        invoiceId: matchingInv?.id,
        vehicleNumber: effVehicleNo,
        driverName: driverName,
        driverPhone: driverPhone,
        deliveryDate: dispatchDate,
        timeWindow: dispatchTimeWindow,
        dispatcherName: currentUser?.name || "Order Desk",
        dispatcherRole: currentUser?.role || "super_admin",
      });
      setDispatchModal(false);
      setSelectedOrderForDispatch(null);
      reloadData();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  const handleMarkOrderDispatched = async (delivery: DBDelivery) => {
    if (currentUser?.role !== "logistics") {
      toast.error("Only the assigned driver can mark Order Dispatched.");
      return;
    }
    try {
      await markOrderDispatched({
        deliveryId: delivery.id || `DEL-${delivery.order_id}`,
        orderId: delivery.order_id,
        companyId: delivery.company_id,
        vehicleNumber: delivery.vehicle_number,
        driverName: currentUser?.name || delivery.driver_name || "Driver",
      });
      toast.success("Order Dispatched", {
        description: `Order #${delivery.order_id} is now out for delivery. Submit POD when delivered.`,
      });
      reloadData();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  const openWarehouseRelease = (order: DBOrder) => {
    setWarehouseOrder(order);
    setWarehousePhoto(null);
    setWarehouseNotes("");
    setWarehousePhotoError("");
  };

  const captureWarehousePhoto = async () => {
    setWarehousePhotoError("");
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Camera is not available on this device.");
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      const video = document.createElement("video");
      video.srcObject = stream;
      video.setAttribute("playsinline", "true");
      await video.play();
      await new Promise((r) => setTimeout(r, 350));
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth || 1280;
      canvas.height = video.videoHeight || 720;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not capture photo.");
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      stream.getTracks().forEach((t) => t.stop());
      setWarehousePhoto(canvas.toDataURL("image/jpeg", 0.85));
    } catch (err) {
      setWarehousePhotoError(
        err instanceof Error ? err.message : "Could not open the camera. Allow camera access and retry.",
      );
    }
  };

  const handleWarehouseRelease = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!warehouseOrder) return;
    if (!warehousePhoto) {
      setWarehousePhotoError("Take a warehouse photo before releasing this order.");
      toast.error("Photo required", { description: "Upload or capture a release photo." });
      return;
    }
    setWarehouseSaving(true);
    try {
      await warehouseReleaseOrder({
        orderId: warehouseOrder.id,
        companyId: warehouseOrder.company_id,
        photoDataUrl: warehousePhoto,
        releasedByName: currentUser?.name || "Warehouse Manager",
        notes: warehouseNotes.trim() || undefined,
      });
      toast.success("Going for delivery", {
        description: `Order #${warehouseOrder.id} released from warehouse.`,
      });
      setWarehouseOrder(null);
      setWarehousePhoto(null);
      reloadData();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setWarehouseSaving(false);
    }
  };

  const handleSupervisorFulfillment = async (order: DBOrder, status: FulfillmentStatus) => {
    try {
      await updateOrderFulfillmentStatus({
        orderId: order.id,
        companyId: order.company_id,
        status,
        updatedByName: currentUser?.name || "Supervisor",
      });
      toast.success(`Order #${order.id} → ${status}`);
      reloadData();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  const handleOpenPodModal = (delivery: DBDelivery) => {
    if (currentUser?.role !== "logistics" && !hasPermission("orders.approve") && !isSuperAdmin) {
      toast.error("You do not have permission to record a delivery receipt.");
      return;
    }
    setSelectedDeliveryForPod(delivery);
    const ord = dbOrders.find((o) => o.id === delivery.order_id);
    const orderedQty = Number(parseOrderItemsSummary(ord?.items_summary)?.quantity) || 1;
    const deliveredBefore = dbDeliveries
      .filter(
        (row) =>
          row.order_id === delivery.order_id &&
          row.id !== delivery.id &&
          ["Delivered", "Partially Delivered"].includes(row.status),
      )
      .reduce((sum, row) => {
        const qty = Number(row.delivered_quantity);
        if (Number.isFinite(qty) && qty > 0) return sum + qty;
        return row.status === "Delivered" ? sum + orderedQty : sum;
      }, 0);
    const pendingQty = Math.max(0, orderedQty - deliveredBefore);
    if (pendingQty <= 0) {
      toast.message("This order has no quantity left to deliver.");
      return;
    }
    setPodOrderPendingQty(pendingQty);
    setPodDeliveredQty(String(pendingQty));
    setPodRemainingQty("0");
    setPodOutcome("Delivered");
    setPodReceiverName(ord?.contact_person || ord?.customer_name || "");
    setPodReceiverPhone("");
    setPodFailureReason("Customer unavailable / door locked");
    setPodReturnNotes("");
    setPodRemarks("");
    setPodPhotoPreview(null);
    setPodPhotoUrls([]);
    setPodGps(null);
    setPodGpsError("");
    setPodPhotoError("");
    setPodModal(true);
    capturePodLocation();
  };

  const capturePodLocation = async () => {
    setPodGpsError("");
    try {
      setPodGps(await captureLiveGps());
      setPodGpsError("");
    } catch (err) {
      setPodGps(null);
      setPodGpsError(
        err instanceof Error
          ? err.message
          : "Could not read the delivery location. Turn location on and try again.",
      );
    }
  };

  const handleTakePodPhoto = async () => {
    setPodPhotoError("");
    try {
      const dataUrl = await takeLivePhoto();
      setPodPhotoPreview(dataUrl);
      setPodPhotoUrls([dataUrl]);
    } catch (err) {
      if (err instanceof Error && /cancel|No photo/i.test(err.message)) return;
      setPodPhotoError(
        err instanceof Error ? err.message : "Take a delivery photo with the camera.",
      );
    }
  };

  const handleSubmittingPod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (currentUser?.role !== "logistics" && !hasPermission("orders.approve") && !isSuperAdmin) {
      toast.error("You do not have permission to record a delivery receipt.");
      return;
    }
    if (!selectedDeliveryForPod) return;
    if (!deliveryProofReady(podGps, podPhotoUrls)) {
      if (!podGps) setPodGpsError("Capture the delivery location before submitting.");
      if (podPhotoUrls.length === 0) setPodPhotoError("Take a delivery photo before submitting.");
      toast.error("Required fields missing", {
        description: "Delivery location and photo are required before submitting POD.",
      });
      return;
    }
    const delQty = parseFloat(podDeliveredQty) || 0;
    const remQty = parseFloat(podRemainingQty) || 0;
    if (podOutcome !== "Failed" && (!(delQty > 0) || delQty > podOrderPendingQty)) {
      toast.error("Invalid delivery quantity", {
        description: `Enter a delivered quantity up to the ${podOrderPendingQty} still pending for this order.`,
      });
      return;
    }
    if (podOutcome !== "Failed") {
      const receiverError = missingRequired([
        { label: "Receiver name", value: podReceiverName },
      ]);
      if (receiverError) {
        toast.error("Required fields missing", { description: receiverError });
        return;
      }
    }

    await completeDelivery({
      deliveryId: selectedDeliveryForPod.id || `DEL-${selectedDeliveryForPod.order_id}`,
      orderId: selectedDeliveryForPod.order_id,
      companyId: selectedDeliveryForPod.company_id,
      outcome: podOutcome,
      deliveredQuantity: delQty,
      remainingQuantity: remQty,
      receiverName: podReceiverName,
      receiverPhone: podReceiverPhone,
      failureReason: podOutcome === "Failed" ? podFailureReason : undefined,
      returnGoodsNotes: podReturnNotes || undefined,
      latitude: podGps?.lat,
      longitude: podGps?.lng,
      photoDataUrls: podPhotoUrls,
      remarks:
        podRemarks ||
        (podOutcome === "Delivered"
          ? "Delivered in full. Recipient verified."
          : podOutcome === "Partially Delivered"
            ? `Partial delivery: ${delQty} delivered, ${remQty} returned.`
            : `Delivery failed: ${podFailureReason}`),
      completedByName: currentUser?.name || "Mahesh Patel (Logistics)",
    });

    setPodModal(false);
    setSelectedDeliveryForPod(null);
    reloadData();
  };

  const handleOpenInvoiceModal = (orderId: string) => {
    const ord = dbOrders.find((o) => o.id === orderId);
    const inv = dbInvoices.find(
      (i) => i.order_id === orderId || i.id === `INV-${orderId.replace("ORD-", "")}`,
    );
    setViewingOrder(ord || null);
    setViewingInvoice(inv || null);
    setInvoiceViewModal(true);
  };

  const handleRecordPaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoiceForPayment) return;
    const remaining = Number(selectedInvoiceForPayment.remaining_amount) || 0;
    const amount = paySettlement === "full" && remaining > 0 ? remaining : parseFloat(payAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error("Required fields missing", {
        description: "Amount to record is required (must be greater than 0).",
      });
      return;
    }
    if (remaining > 0 && amount > remaining + 1e-9) {
      toast.error("Amount exceeds remaining balance", {
        description: `Only ${money(remaining)} is remaining on Invoice #${selectedInvoiceForPayment.id}.`,
      });
      return;
    }
    const isOnline = payMethod === "Online" || payMethod === "Bank Transfer" || payMethod === "UPI";
    if (isOnline && !payRef.trim()) {
      toast.error("UTR number required", {
        description: "Enter the UTR / transaction reference for online payments.",
      });
      return;
    }
    if (payMethod === "Cash" && !payPaidTo.trim()) {
      toast.error("Paid to whom required", {
        description: "Enter who received the cash payment.",
      });
      return;
    }
    const refParts = [
      isOnline || payMethod === "Cheque" ? payRef.trim() : "",
      payDate ? `Date: ${payDate}` : "",
    ].filter(Boolean);
    try {
      await recordPayment({
        invoiceId: selectedInvoiceForPayment.id,
        companyId: selectedInvoiceForPayment.company_id,
        customerId: selectedInvoiceForPayment.customer_id,
        amount,
        paymentMethod: payMethod,
        referenceNumber: refParts.join(" · "),
        paidTo: payMethod === "Cash" ? payPaidTo.trim() : undefined,
        notes: paySettlement === "full" ? "Full payment" : "Partial payment",
        recordedByName: currentUser?.name || "Supervisor",
      });
      toast.success("Payment recorded", {
        description: `${money(amount)} recorded for Invoice #${selectedInvoiceForPayment.id}.`,
      });
      setPaymentModal(false);
      setSelectedInvoiceForPayment(null);
      setPayAmount("");
      setPayRef("");
      setPayPaidTo("");
      setPaySettlement("full");
      setPayDate(new Date().toISOString().split("T")[0] || "");
      reloadData();
    } catch (err) {
      toast.error("Could not record payment", {
        description: err instanceof Error ? err.message : "Failed to save payment.",
      });
    }
  };

  const totalCollectedRevenue = dbInvoices.reduce(
    (sum, i) => sum + (Number(i.paid_amount) || 0),
    0,
  );
  const totalOutstanding = dbInvoices.reduce(
    (sum, i) => sum + (Number(i.remaining_amount) || 0),
    0,
  );

  const analyticsKpis = useMemo(() => {
    if (module !== "analytics") return [] as { n: string; v: string; sub: string }[];

    if (isSupervisor) {
      const pendingOrders = dbOrders.filter((o) =>
        ["Pending approval", "Procuring", "Approved", "Ready to dispatch"].includes(o.status),
      ).length;
      const outForDelivery = dbDeliveries.filter((d) => d.status === "Out for delivery").length;
      const readyDispatch = dbOrders.filter((o) => o.status === "Ready to dispatch").length;
      const lowStock = dbProducts.filter((p) => {
        const outbound = outboundOrderedQuantity(dbOrders, p);
        return availableFromStock(Number(p.on_hand) || 0, outbound) <= Number(p.reorder_level || 0);
      }).length;
      const delivered = dbOrders.filter((o) => o.status === "Delivered").length;
      const activePipeline = dbOrders.filter(
        (o) => !["Delivered", "Rejected", "Draft"].includes(o.status),
      ).length;

      if (tab === "Inventory") {
        const outOfStock = dbProducts.filter((p) => {
          const outbound = outboundOrderedQuantity(dbOrders, p);
          return availableFromStock(Number(p.on_hand) || 0, outbound) <= 0;
        }).length;
        return [
          { n: "SKUs tracked", v: String(dbProducts.length), sub: "In current company filter" },
          { n: "At / below reorder", v: String(lowStock), sub: "Needs restock attention" },
          { n: "Out of stock", v: String(outOfStock), sub: "Available qty is zero" },
          {
            n: "Healthy stock",
            v: String(Math.max(0, dbProducts.length - lowStock)),
            sub: "Above reorder level",
          },
        ];
      }

      if (tab === "Logistics") {
        const partial = dbDeliveries.filter((d) => d.status === "Partially Delivered").length;
        const queued = dbDeliveries.filter((d) => d.status === "Queued").length;
        return [
          { n: "Out for delivery", v: String(outForDelivery), sub: "Active trips on road" },
          { n: "Ready to dispatch", v: String(readyDispatch), sub: "Awaiting release" },
          { n: "Queued loads", v: String(queued), sub: "Assigned, not yet out" },
          { n: "Partial deliveries", v: String(partial), sub: "Needs follow-up" },
        ];
      }

      if (tab === "Orders") {
        const awaitingApproval = dbOrders.filter((o) =>
          ["Pending approval", "Procuring"].includes(o.status),
        ).length;
        return [
          { n: "Active pipeline", v: String(activePipeline), sub: "Open operational orders" },
          { n: "Awaiting approval", v: String(awaitingApproval), sub: "Supervisor action" },
          { n: "Ready to dispatch", v: String(readyDispatch), sub: "Invoiced / staged" },
          { n: "Delivered", v: String(delivered), sub: "Completed orders" },
        ];
      }

      // Overview
      return [
        { n: "Pending orders", v: String(pendingOrders), sub: "Need action or movement" },
        { n: "Low / out of stock", v: String(lowStock), sub: "At or below reorder" },
        { n: "Out for delivery", v: String(outForDelivery), sub: "Active logistics trips" },
        { n: "Active pipeline", v: String(activePipeline), sub: "Orders still in flight" },
      ];
    }

    if (tab === "Product Performance") {
      const moved = new Map<string, number>();
      for (const order of dbOrders) {
        const line = parseOrderItemsSummary(order.items_summary);
        if (!line) continue;
        moved.set(line.productName, (moved.get(line.productName) || 0) + line.quantity);
      }
      let bestName = "—";
      let bestQty = 0;
      for (const [name, qty] of moved) {
        if (qty > bestQty) {
          bestName = name;
          bestQty = qty;
        }
      }
      const bestProduct = dbProducts.find(
        (p) => p.name.trim().toLowerCase() === bestName.trim().toLowerCase(),
      );
      const criticalStock = dbProducts.filter(
        (p) => Number(p.on_hand) <= Number(p.reorder_level || 0),
      );
      const aboutToExpireCount =
        nearExpiryBatchCount > 0 ? nearExpiryBatchCount : criticalStock.length;
      const inventoryValue = dbProducts.reduce(
        (sum, p) => sum + Number(p.on_hand || 0) * Number(p.unit_price || 0),
        0,
      );
      const healthyCount = dbProducts.length - criticalStock.length;
      const healthyPct =
        dbProducts.length > 0 ? Math.round((healthyCount / dbProducts.length) * 100) : 100;
      const slowMovers = dbProducts.filter((p) => {
        const key = p.name.trim().toLowerCase();
        const qtyMoved = [...moved.entries()].find(([n]) => n.trim().toLowerCase() === key)?.[1] || 0;
        return Number(p.on_hand) > 0 && qtyMoved === 0;
      }).length;

      return [
        {
          n: "Best-performing stock",
          v: bestQty > 0 ? `${bestQty}${bestProduct?.unit ? ` ${bestProduct.unit}` : ""}` : "—",
          sub: bestQty > 0 ? bestName : "No outbound movement yet",
        },
        {
          n: "About-to-expiry stock",
          v: String(aboutToExpireCount),
          sub:
            nearExpiryBatchCount > 0
              ? `Batches expiring ≤60 days${nearExpiryProductName ? ` · ${nearExpiryProductName}` : ""}`
              : criticalStock.length > 0
                ? `At/below reorder · ${criticalStock[0]?.name || "SKU"}`
                : "No near-expiry or critical SKUs",
        },
        {
          n: "Inventory valuation",
          v: money(inventoryValue),
          sub: `${dbProducts.length} SKUs on hand`,
        },
        {
          n: "Stock health rate",
          v: `${healthyPct}%`,
          sub:
            slowMovers > 0
              ? `${healthyCount} healthy · ${slowMovers} idle SKUs`
              : `${healthyCount} of ${dbProducts.length || 0} SKUs above reorder`,
        },
      ];
    }

    if (tab === "Conversion Funnel") {
      const salesPeople = new Map<string, { leads: number; hits: number; orders: number }>();
      const bump = (rawName: string | null | undefined, field: "leads" | "hits" | "orders") => {
        const name = (rawName || "").trim();
        if (!name || name === "—") return;
        const key = name.split(" (")[0]?.trim() || name;
        const row = salesPeople.get(key) || { leads: 0, hits: 0, orders: 0 };
        row[field] += 1;
        salesPeople.set(key, row);
      };
      for (const lead of dbLeads) {
        bump(lead.assigned_to, "leads");
        if (lead.stage === "Converted") bump(lead.assigned_to, "hits");
      }
      for (const order of dbOrders) {
        bump(getOrderManager(order), "orders");
      }

      const hitRates: number[] = [];
      const lossRates: number[] = [];
      let orderTotal = 0;
      for (const row of salesPeople.values()) {
        if (row.leads > 0) {
          hitRates.push(row.hits / row.leads);
          lossRates.push((row.leads - row.hits) / row.leads);
        }
        orderTotal += row.orders;
      }
      const avgHit =
        hitRates.length > 0
          ? Math.round((hitRates.reduce((a, b) => a + b, 0) / hitRates.length) * 100)
          : dbLeads.length > 0
            ? Math.round(
                (dbLeads.filter((l) => l.stage === "Converted").length / dbLeads.length) * 100,
              )
            : 0;
      const avgLoss =
        lossRates.length > 0
          ? Math.round((lossRates.reduce((a, b) => a + b, 0) / lossRates.length) * 100)
          : Math.max(0, 100 - avgHit);
      const leadToOrderPct =
        dbLeads.length > 0 ? Math.round((dbOrders.length / dbLeads.length) * 100) : 0;
      const visitHitPct =
        visibleFieldVisits.length > 0
          ? Math.round((dbOrders.length / visibleFieldVisits.length) * 100)
          : 0;
      const avgOrdersPerRep =
        salesPeople.size > 0 ? (orderTotal / salesPeople.size).toFixed(1) : "0";

      return [
        {
          n: "Avg salesperson hit rate",
          v: `${avgHit}%`,
          sub: `${salesPeople.size || 0} reps · converted leads`,
        },
        {
          n: "Avg salesperson loss rate",
          v: `${avgLoss}%`,
          sub: "Leads not converted to customers",
        },
        {
          n: "Lead → order conversion",
          v: `${Math.min(leadToOrderPct, 100)}%`,
          sub: `${dbOrders.length} orders from ${dbLeads.length} leads`,
        },
        {
          n: "Visit → order traction",
          v: `${Math.min(visitHitPct, 100)}%`,
          sub: `${avgOrdersPerRep} avg orders / salesperson`,
        },
      ];
    }

    // Accounts: money desk KPIs only (receivables / payables) — no total revenue.
    if (isAccounts) {
      const receivables = dbInvoices.reduce(
        (s, i) => s + (Number(i.remaining_amount) || 0),
        0,
      );
      const overdueReceivables = dbInvoices
        .filter((i) => {
          const today = new Date().toISOString().split("T")[0] || "";
          return Number(i.remaining_amount) > 0 && Boolean(i.due_date && i.due_date < today);
        })
        .reduce((s, i) => s + (Number(i.remaining_amount) || 0), 0);
      const payables = dbPOs
        .filter((p) => !["Rejected", "Received"].includes(p.status))
        .reduce((s, p) => s + (Number(p.total_amount) || 0), 0);
      const awaitingPayment = dbInvoices.filter(
        (i) => i.status !== "Paid" && (Number(i.remaining_amount) || 0) > 0,
      ).length;

      return [
        {
          n: "Receivables",
          v: money(receivables),
          sub: `${awaitingPayment} open invoices`,
        },
        {
          n: "Overdue receivables",
          v: money(overdueReceivables),
          sub: "Past due date",
        },
        {
          n: "Payables",
          v: money(payables),
          sub: `${dbPOs.filter((p) => !["Rejected", "Received"].includes(p.status)).length} open POs`,
        },
        {
          n: "Collected",
          v: money(totalCollectedRevenue),
          sub: `${dbPayments.length} receipts`,
        },
      ];
    }

    // Revenue Trends / Overview / Company Comparison (super admin)
    return [
      {
        n: "Total ERP Gross",
        v: money(dbOrders.reduce((s, o) => s + (Number(o.total_amount) || 0), 0)),
        sub: currentUser?.role === "logistics" ? "Assigned to you" : "Across all companies",
      },
      { n: "Realized Collections", v: money(totalCollectedRevenue), sub: "Cash collected" },
      {
        n: "Active Customer Accounts",
        v: String(dbCustomers.length),
        sub: "Verified CRM clients",
      },
      {
        n: "Lead Win Rate",
        v:
          dbLeads.length > 0
            ? `${Math.round((dbLeads.filter((l) => l.stage === "Converted").length / dbLeads.length) * 100)}%`
            : "0%",
        sub: "Conversion to customer",
      },
    ];
  }, [
    module,
    tab,
    dbOrders,
    dbProducts,
    dbLeads,
    dbCustomers,
    dbInvoices,
    dbDeliveries,
    dbPOs,
    dbPayments,
    visibleFieldVisits,
    totalCollectedRevenue,
    nearExpiryBatchCount,
    nearExpiryProductName,
    currentUser?.role,
    isSupervisor,
    isAccounts,
    money,
  ]);

  const modulePermissions: Record<string, string> = {
    tasks: "tasks.view",
    leads: "leads.view",
    customers: "customers.view",
    suppliers: "suppliers.view",
    "field-visits": "field_visits.view",
    orders: "orders.view",
    inventory: "inventory.view",
    purchases: "purchases.view",
    logistics: "logistics.view",
    accounts: "invoices.view",
    credit: "credit.view",
    analytics: "analytics.view",
    administration: "admin.manage",
  };

  const requiredModulePerm = modulePermissions[module];
  const isModuleAllowed =
    module === "administration"
      ? isSuperAdmin
      : module === "analytics"
        ? (isSuperAdmin || currentUser?.role === "accounts" || isSupervisor) &&
          hasPermission("analytics.view")
        : !requiredModulePerm || hasPermission(requiredModulePerm);

  const handleDownloadInvoice = (inv: DBInvoice, ord?: DBOrder | null) => {
    const orderDetails = ord || dbOrders.find((o) => o.id === inv.order_id);
    const customer = dbCustomers.find(
      (c) =>
        (inv.customer_id && c.id === inv.customer_id) ||
        c.name.trim().toLowerCase() === inv.customer_name.trim().toLowerCase(),
    );
    const delivery = dbDeliveries.find(
      (d) => d.order_id === inv.order_id || d.invoice_id === inv.id,
    );
    const htmlContent = buildSalesInvoiceHtml({
      invoice: inv,
      order: orderDetails || null,
      customer: customer || null,
      delivery: delivery || null,
    });

    const printWindow = window.open("", "_blank");
    if (printWindow) {
      printWindow.document.open();
      printWindow.document.write(htmlContent);
      printWindow.document.close();
    }

    try {
      const blob = new Blob([htmlContent], { type: "text/html" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `Sales_${String(inv.id).replace(/[\\/]/g, "_")}.html`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (e) {
      console.warn("Direct blob download notice", e);
    }
  };

  // Credit calculations
  const customersForCredit = useMemo(() => {
    return company === "all" ? dbCustomers : dbCustomers.filter((c) => c.company_id === company);
  }, [dbCustomers, company]);

  const creditPositions = useMemo(() => {
    const today = new Date().toISOString().split("T")[0] || "";
    return customersForCredit.map((c) => {
      const limit = Number(c.credit_limit) || 500000;
      const days = Number(c.credit_days) || 30;

      const custInvoices = dbInvoices.filter(
        (i) =>
          (c.name && i.customer_name?.toLowerCase().trim() === c.name.toLowerCase().trim()) ||
          (c.id && i.customer_id === c.id),
      );

      const outstanding = custInvoices.reduce(
        (sum, i) => sum + (Number(i.remaining_amount) || 0),
        0,
      );

      const overdue = custInvoices
        .filter((i) => i.status !== "Paid" && i.due_date && i.due_date < today)
        .reduce((sum, i) => sum + (Number(i.remaining_amount) || 0), 0);

      const headroom = Math.max(0, limit - outstanding);

      let status: "Within limit" | "Near limit" | "Limit breached" = "Within limit";
      if (outstanding > limit) {
        status = "Limit breached";
      } else if (limit > 0 && outstanding >= limit * 0.8) {
        status = "Near limit";
      }

      return {
        customer: c,
        limit,
        days,
        outstanding,
        overdue,
        headroom,
        status,
      };
    });
  }, [customersForCredit, dbInvoices]);

  const limitAlertsCount = useMemo(() => {
    return creditPositions.filter((p) => p.status === "Limit breached" || p.status === "Near limit")
      .length;
  }, [creditPositions]);

  const filteredCreditPositions = useMemo(() => {
    return creditPositions.filter((p) => {
      const matchesSearch =
        creditSearch === "" ||
        p.customer.name.toLowerCase().includes(creditSearch.toLowerCase()) ||
        (p.customer.contact_person &&
          p.customer.contact_person.toLowerCase().includes(creditSearch.toLowerCase()));

      let matchesStatus = true;
      if (creditStatusFilter === "within") matchesStatus = p.status === "Within limit";
      else if (creditStatusFilter === "near") matchesStatus = p.status === "Near limit";
      else if (creditStatusFilter === "breached") matchesStatus = p.status === "Limit breached";

      let matchesBalance = true;
      if (creditBalanceFilter === "outstanding") matchesBalance = p.outstanding > 0;
      else if (creditBalanceFilter === "zero") matchesBalance = p.outstanding === 0;

      return matchesSearch && matchesStatus && matchesBalance;
    });
  }, [creditPositions, creditSearch, creditStatusFilter, creditBalanceFilter]);

  const dealSelectedPo = useMemo(
    () => dbPOs.find((p) => p.id === dealPoId) || null,
    [dbPOs, dealPoId],
  );
  const dealSelectedOrder = useMemo(
    () => dbOrders.find((o) => o.id === dealOrderId) || null,
    [dbOrders, dealOrderId],
  );
  const dealSalesPrefill = useMemo(
    () =>
      dealSelectedOrder
        ? salesPriceAndQtyFromOrder(dealSelectedOrder)
        : { unitPrice: 0, quantity: 0 },
    [dealSelectedOrder],
  );
  const dealLiveTotals = useMemo(
    () =>
      computeDealCost({
        purchaseUnitPrice: dealSelectedPo?.unit_price || 0,
        salesUnitPrice: dealSalesPrefill.unitPrice,
        salesQuantity: dealSalesPrefill.quantity,
        buyTransport: parseFloat(dealBuyTransport) || 0,
        buyLabor: parseFloat(dealBuyLabor) || 0,
        buyMisc: parseFloat(dealBuyMisc) || 0,
        sellHandling: parseFloat(dealSellHandling) || 0,
        sellMisc: parseFloat(dealSellMisc) || 0,
        sellTransport: parseFloat(dealSellTransport) || 0,
      }),
    [
      dealSelectedPo,
      dealSalesPrefill,
      dealBuyTransport,
      dealBuyLabor,
      dealBuyMisc,
      dealSellHandling,
      dealSellMisc,
      dealSellTransport,
    ],
  );

  const handleSaveDealCost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dealSelectedPo || !dealSelectedOrder) {
      toast.error("Select a purchase order and a sales order.");
      return;
    }
    if (dealSalesPrefill.quantity <= 0 || dealSalesPrefill.unitPrice <= 0) {
      toast.error("Sales order is missing quantity or price.");
      return;
    }
    setSavingDealCost(true);
    try {
      const entry = await createDealCostEntry({
        companyId: dealSelectedPo.company_id || dealSelectedOrder.company_id,
        purchaseOrderId: dealSelectedPo.id,
        orderId: dealSelectedOrder.id,
        purchaseUnitPrice: Number(dealSelectedPo.unit_price) || 0,
        purchaseQuantity: Number(dealSelectedPo.quantity) || 0,
        salesUnitPrice: dealSalesPrefill.unitPrice,
        salesQuantity: dealSalesPrefill.quantity,
        buyTransport: parseFloat(dealBuyTransport) || 0,
        buyLabor: parseFloat(dealBuyLabor) || 0,
        buyMisc: parseFloat(dealBuyMisc) || 0,
        sellHandling: parseFloat(dealSellHandling) || 0,
        sellMisc: parseFloat(dealSellMisc) || 0,
        sellTransport: parseFloat(dealSellTransport) || 0,
        userName: currentUser?.name || "Super Admin",
      });
      setDbDealCosts((prev) => [entry, ...prev]);
      setDealPoId("");
      setDealOrderId("");
      setDealBuyTransport("");
      setDealBuyLabor("");
      setDealBuyMisc("");
      setDealSellHandling("");
      setDealSellMisc("");
      setDealSellTransport("");
      toast.success(`Deal cost saved — margin ${money(entry.margin)}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save deal cost.");
    } finally {
      setSavingDealCost(false);
    }
  };

  const handlePostCreditNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = parseFloat(noteAmount);
    const requiredError =
      missingRequired([
        { label: "Invoice", value: noteInvoiceId },
        { label: "Reason", value: noteReason },
      ]) ||
      (!Number.isFinite(parsedAmount) || parsedAmount <= 0
        ? "Amount is required (must be greater than 0)."
        : null);
    if (requiredError) {
      toast.error("Required fields missing", { description: requiredError });
      return;
    }

    const inv = dbInvoices.find((i) => i.id === noteInvoiceId);
    const targetCustomerName = inv ? inv.customer_name : "General Customer";
    const targetCompanyId = inv ? inv.company_id : company === "all" ? "asian" : company;

    setPostingNote(true);
    try {
      const newNote = await createCreditNote({
        companyId: targetCompanyId,
        customerName: targetCustomerName,
        invoiceId: noteInvoiceId || undefined,
        type: noteType,
        reason: noteReason,
        amount: parsedAmount,
        userName: currentUser?.name || "Super Admin",
      });
      setDbCreditNotes((prev) => [newNote, ...prev]);
      setNoteAmount("");
      setNoteInvoiceId("");
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : "Could not post note.");
    } finally {
      setPostingNote(false);
    }
  };

  const handleSaveCreditLimit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCreditCustomer || !selectedCreditCustomer.id) return;
    const parsedLimit = parseFloat(editCreditLimit);
    const parsedDays = parseInt(editCreditDays, 10);
    const requiredError =
      (!Number.isFinite(parsedLimit) || parsedLimit < 0
        ? "Credit limit is required."
        : null) ||
      (!Number.isFinite(parsedDays) || parsedDays < 1
        ? "Credit days is required (at least 1)."
        : null);
    if (requiredError) {
      toast.error("Required fields missing", { description: requiredError });
      return;
    }

    setSavingCreditLimit(true);
    try {
      const updated = await updateCustomerCreditLimit(
        selectedCreditCustomer.id,
        parsedLimit,
        parsedDays,
        currentUser?.name || "Super Admin",
      );
      setDbCustomers((prev) =>
        prev.map((c) =>
          c.id === updated.id
            ? { ...c, credit_limit: updated.credit_limit, credit_days: updated.credit_days }
            : c,
        ),
      );
      setEditCreditModal(false);
      setSelectedCreditCustomer(null);
    } catch (err) {
      console.error(err);
    } finally {
      setSavingCreditLimit(false);
    }
  };

  // Invoices & accounts desk helpers
  const companyInvoices = useMemo(() => {
    return company === "all" ? dbInvoices : dbInvoices.filter((i) => i.company_id === company);
  }, [dbInvoices, company]);

  const companyDeliveries = useMemo(() => {
    return company === "all" ? dbDeliveries : dbDeliveries.filter((d) => d.company_id === company);
  }, [dbDeliveries, company]);

  const ordersReadyToInvoice = useMemo(() => {
    return dbOrders.filter((o) => {
      const matchesCompany = company === "all" || o.company_id === company;
      const isApprovedOrDispatch = [
        "Approved",
        "Ready to dispatch",
        "Out for delivery",
        "Delivered",
      ].includes(o.status);
      const isNotInvoiced = !dbInvoices.some(
        (inv) => inv.order_id === o.id || inv.id === `INV-${o.id.replace("ORD-", "")}`,
      );
      return matchesCompany && isApprovedOrDispatch && isNotInvoiced;
    });
  }, [dbOrders, dbInvoices, company]);

  const filteredReadyOrders = useMemo(() => {
    return ordersReadyToInvoice.filter((o) => {
      const comp = companies.find((c) => c.id === o.company_id);
      const matchesSearch =
        readyToInvoiceSearch === "" ||
        `${o.id} ${o.customer_name} ${comp?.name || ""} ${comp?.short || ""}`
          .toLowerCase()
          .includes(readyToInvoiceSearch.toLowerCase());

      const cust = dbCustomers.find(
        (c) =>
          c.name?.toLowerCase().trim() === o.customer_name?.toLowerCase().trim() ||
          c.id === o.customer_id,
      );
      const custLimit = Number(cust?.credit_limit) || 500000;
      const custInvoices = dbInvoices.filter(
        (i) =>
          (cust?.name &&
            i.customer_name?.toLowerCase().trim() === cust.name.toLowerCase().trim()) ||
          (cust?.id && i.customer_id === cust.id),
      );
      const outstanding = custInvoices.reduce((s, i) => s + (Number(i.remaining_amount) || 0), 0);
      let creditStatus = "Within limit";
      if (outstanding > custLimit) creditStatus = "Limit breached";
      else if (custLimit > 0 && outstanding >= custLimit * 0.8) creditStatus = "Near limit";

      let matchesCredit = true;
      if (readyToInvoiceCreditFilter === "Within limit")
        matchesCredit = creditStatus === "Within limit";
      else if (readyToInvoiceCreditFilter === "Near limit")
        matchesCredit = creditStatus === "Near limit";
      else if (readyToInvoiceCreditFilter === "Limit breached")
        matchesCredit = creditStatus === "Limit breached";

      return matchesSearch && matchesCredit;
    });
  }, [
    ordersReadyToInvoice,
    readyToInvoiceSearch,
    readyToInvoiceCreditFilter,
    dbCustomers,
    dbInvoices,
  ]);

  const filteredIssuedInvoices = useMemo(() => {
    const today = new Date().toISOString().split("T")[0] || "";
    const now = Date.now();

    return companyInvoices.filter((inv) => {
      if (tab === "Payments due" && !(Number(inv.remaining_amount) > 0 && inv.status !== "Paid")) {
        return false;
      }

      const matchesSearch =
        invoiceSearch === "" ||
        `${inv.id} ${inv.customer_name} ${inv.order_id || ""}`
          .toLowerCase()
          .includes(invoiceSearch.toLowerCase());

      let matchesStatus = true;
      if (invoiceStatusFilter === "Unpaid") {
        matchesStatus =
          (inv.status as string) === "Unpaid" || (inv.remaining_amount === inv.amount && inv.status !== "Paid");
      } else if (invoiceStatusFilter === "Partially paid") {
        matchesStatus =
          inv.status === "Partially Paid" ||
          (inv.remaining_amount > 0 && inv.remaining_amount < inv.amount);
      } else if (invoiceStatusFilter === "Paid") {
        matchesStatus = inv.status === "Paid" || inv.remaining_amount === 0;
      } else if (invoiceStatusFilter === "Overdue") {
        matchesStatus =
          inv.status === "Overdue" ||
          Boolean(inv.due_date && inv.due_date < today && inv.remaining_amount > 0);
      } else if (invoiceStatusFilter === "Cancelled") {
        matchesStatus = (inv.status as string) === "Cancelled";
      }

      let matchesDate = true;
      if (invoiceDateFilter !== "All dates") {
        const invDate = inv.created_at ? new Date(inv.created_at) : new Date();
        const diffDays = Math.floor((now - invDate.getTime()) / (1000 * 60 * 60 * 24));
        if (invoiceDateFilter === "Today") {
          matchesDate = inv.created_at?.split("T")[0] === today;
        } else if (invoiceDateFilter === "This week") {
          matchesDate = diffDays <= 7;
        } else if (invoiceDateFilter === "This month") {
          matchesDate = diffDays <= 31 && invDate.getMonth() === new Date().getMonth();
        } else if (invoiceDateFilter === "Last 30 days") {
          matchesDate = diffDays <= 30;
        }
      }

      let matchesOverdueOnly = true;
      if (invoiceOverdueOnly) {
        matchesOverdueOnly = Boolean(
          inv.due_date && inv.due_date < today && inv.remaining_amount > 0,
        );
      }

      return matchesSearch && matchesStatus && matchesDate && matchesOverdueOnly;
    });
  }, [
    companyInvoices,
    invoiceSearch,
    invoiceStatusFilter,
    invoiceDateFilter,
    invoiceOverdueOnly,
    tab,
  ]);

  useEffect(() => {
    if (module !== "accounts" || !isSalesCollector) return;
    if (
      tab === "Overview" ||
      tab === "All sections" ||
      tab === "Receivables" ||
      tab === "Payables" ||
      tab === "Payment Collections"
    ) {
      setTab("Payments due");
    }
  }, [module, isSalesCollector, tab]);

  useEffect(() => {
    if (module !== "accounts" || isSalesCollector) return;
    if (tab === "Payment Collections" || tab === "Receivables" || tab === "Payables") {
      setTab("Payment collection");
    } else if (tab === "Dispatch inbox" || tab === "Issued invoices") {
      setTab("Dispatch & invoices");
    }
  }, [module, isSalesCollector, tab]);

  useEffect(() => {
    if (module !== "analytics") return;
    if (isSupervisor) {
      if (!["Floor overview", "Orders", "Inventory", "Logistics"].includes(tab)) {
        setTab("Floor overview");
      }
      return;
    }
    if (isSuperAdmin) return;
    const accountsHome = isAccounts ? "Receivables & payables" : "Revenue Trends";
    if (
      tab === "Company Comparison" ||
      tab === "Product Performance" ||
      tab === "Conversion Funnel" ||
      tab === "Floor overview" ||
      tab === "Orders" ||
      tab === "Inventory" ||
      tab === "Logistics" ||
      tab === "Overview" ||
      (isAccounts && tab === "Revenue Trends") ||
      (!isAccounts && tab === "Receivables & payables")
    ) {
      setTab(accountsHome);
    }
  }, [module, isSuperAdmin, isSupervisor, isAccounts, tab]);

  useEffect(() => {
    if (module !== "field-visits") return;
    if (!canLogFieldVisit && tab === "Log a visit") setTab("Visit history");
  }, [module, canLogFieldVisit, tab]);

  // Leads always land on the pipeline — never flash another module’s leftover tab view.
  useEffect(() => {
    if (module === "leads") setTab("Pipeline");
  }, [module]);

  // Customers land on orders first; preserve Customer Profiles only after it is explicitly selected.
  useEffect(() => {
    if (module !== "customers" || customerId) return;
    if (tab !== "Orders & Customer POs" && tab !== "Customer Profiles") {
      setTab("Orders & Customer POs");
    }
  }, [module, customerId, tab]);

  // Deep-link from Supervisor Desk: open verbal / customer-PO create sheet.
  useEffect(() => {
    if (module !== "customers" || customerId) return;
    if (!hasPermission("orders.create")) return;
    const openOrder = routerSearch?.["openOrder"];
    if (openOrder !== "verbal" && openOrder !== "customer_po") return;
    setTab("Orders & Customer POs");
    setPoSource(openOrder);
    setPoFieldsReady(openOrder === "verbal");
    setPoPdfFile(null);
    setPoExtractDraft(null);
    setPoNumber("");
    setPoDate("");
    setPoCompanyId(company !== "all" ? company : "");
    setPoCustomerId("");
    setPoSheetOpen(true);
    void navigate({ to: "/customers", search: {}, replace: true });
  }, [module, customerId, routerSearch, hasPermission, company, navigate]);

  // Suppliers land on purchase orders first and keep profiles available as the second tab.
  useEffect(() => {
    if (module !== "suppliers" || supplierId) return;
    if (tab !== "Supplier POs" && tab !== "Supplier Profiles") {
      setTab("Supplier POs");
    }
  }, [module, supplierId, tab]);

  // Prefill purchase order from supplier profile deep link.
  useEffect(() => {
    if (module !== "purchases") return;
    const prefillSupplier = routerSearch?.["supplier"];
    const prefillCompany = routerSearch?.["company"];
    const shouldOpen =
      routerSearch?.["openCreate"] === true || routerSearch?.["openCreate"] === "true";
    if (prefillCompany) setPoCompany(prefillCompany);
    if (prefillSupplier) setPoSupplier(prefillSupplier);
    if (shouldOpen) setPoModal(true);
  }, [module, routerSearch]);

  // Prefill field-visit log from customer profile deep link.
  useEffect(() => {
    if (module !== "field-visits") return;
    const prefillCustomer = routerSearch?.["customer"];
    const prefillCompany = routerSearch?.["company"];
    const shouldLog = routerSearch?.["log"] === "1" || routerSearch?.["log"] === "true";
    if (!prefillCustomer && !shouldLog) return;
    if (prefillCompany) setVisitFirm(prefillCompany);
    if (prefillCustomer) setVisitSelectedCustomer(prefillCustomer);
    if (shouldLog && canLogFieldVisit) setTab("Log a visit");
  }, [module, routerSearch, canLogFieldVisit]);

  // Visit log client list must match the selected company (workspace filter may differ).
  useEffect(() => {
    if (module !== "field-visits" || !visitFirm) return;
    let cancelled = false;
    void fetchCustomers(visitFirm as CompanyId).then((rows) => {
      if (cancelled) return;
      setDbCustomers((prev) => {
        const byId = new Map(prev.map((c) => [c.id, c]));
        for (const row of rows) byId.set(row.id, row);
        return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
      });
    });
    return () => {
      cancelled = true;
    };
  }, [module, visitFirm]);

  const handleOpenRaiseInvoiceModal = (o: DBOrder) => {
    setSelectedOrderForInvoice(o);
    setCustomInvoiceNumber(suggestSalesInvoiceNumber(o.company_id, o.id));
    const cust = dbCustomers.find(
      (c) =>
        (o.customer_id && c.id === o.customer_id) ||
        c.name.trim().toLowerCase() === o.customer_name.trim().toLowerCase(),
    );
    const due = new Date();
    due.setDate(due.getDate() + (Number(cust?.credit_days) || 30));
    setCustomDueDate(due.toISOString().split("T")[0] || "");
    setCustomBillNotes("Sales tax invoice for logistics delivery copy");
    setRaisePlaceOfSupply("Intra-state");
    setRaiseEwayDetails(
      emptyEwayBillDetails({
        vehicleNumber: o.assigned_vehicle || "",
        consigneePlace: o.delivery_address || "",
      }),
    );
    setRaiseBatchId("");
    setRaiseBatchOptions([]);
    setRaiseInvoiceModal(true);
    void fetchBatchOptionsForOrder(o).then((res) => {
      const requiredQuantity = parseOrderItemsSummary(o.items_summary)?.quantity || 0;
      const fullOrderBatches = res.batches.filter(
        (batch) => Number(batch.quantity) >= requiredQuantity,
      );
      setRaiseBatchOptions(fullOrderBatches);
      if (fullOrderBatches.length === 1) setRaiseBatchId(fullOrderBatches[0]?.id || "");
    });
  };

  const handleConfirmRaiseInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrderForInvoice) return;
    if (raiseBatchOptions.length > 0 && !raiseBatchId) {
      toast.error("Pick a batch", { description: "Select the batch this sale is dispatched from." });
      return;
    }
    if (raiseEwayDetails.needed === null) {
      toast.error("e-Way Bill required?", {
        description: "Choose Yes or No for e-Way Bill before raising the invoice.",
      });
      return;
    }
    const ewayNo = normalizeEwayBillNumber(raiseEwayDetails.billNumber);
    if (raiseEwayDetails.needed === true) {
      if (!ewayNo) {
        toast.error("Enter e-Way Bill No.", {
          description: "Add the 12-digit e-Way Bill number.",
        });
        return;
      }
      if (!raiseEwayDetails.billDate?.trim()) {
        toast.error("Enter e-Way Bill date");
        return;
      }
      if (
        !raiseEwayDetails.irn?.trim() ||
        !raiseEwayDetails.ackNo?.trim() ||
        !raiseEwayDetails.ackDate?.trim()
      ) {
        toast.error("Enter e-Invoice details", {
          description: "Fill IRN, Ack No. and Ack Date from the Tax Invoice.",
        });
        return;
      }
      const qr = raiseEwayDetails.signedQrPayload || raiseEwayDetails.qrPayload;
      if (!qr?.trim()) {
        toast.error("Upload e-Invoice QR", {
          description: "Upload the e-Invoice QR image shown on the Tax Invoice.",
        });
        return;
      }
    }
    setRaisingInvoice(true);
    try {
      const ewayPayload =
        raiseEwayDetails.needed === true
          ? {
              ...raiseEwayDetails,
              billNumber: ewayNo,
              ackNo: raiseEwayDetails.ackNo || ewayNo,
            }
          : { needed: false };
      await generateInvoice(selectedOrderForInvoice, currentUser?.name || "Suresh Rao (Accounts)", {
        invoiceId: customInvoiceNumber,
        dueDate: customDueDate,
        notes: customBillNotes,
        placeOfSupply: raisePlaceOfSupply,
        ...(raiseBatchId ? { batchId: raiseBatchId } : {}),
        ...(raiseEwayDetails.needed === true
          ? {
              ewayBillNo: ewayNo,
              ewayDetails: ewayPayload,
            }
          : {
              ewayDetails: ewayPayload,
            }),
      });
      setRaiseInvoiceModal(false);
      setSelectedOrderForInvoice(null);
      reloadData();
    } catch (err) {
      toast.error("Could not raise sales invoice", {
        description: err instanceof Error ? err.message : "Please try again.",
      });
    } finally {
      setRaisingInvoice(false);
    }
  };

  useEffect(() => {
    if (!poModal || !poProductId) {
      setPoProductPdfs([]);
      setPoProductPdfsLoading(false);
      return;
    }
    let cancelled = false;
    setPoProductPdfsLoading(true);
    void listProductBatches({ data: { productId: poProductId } })
      .then((res) => {
        if (cancelled) return;
        if (!res.ok) {
          setPoProductPdfs([]);
          return;
        }
        setPoProductPdfs(
          (res.batches || [])
            .filter((b) => b.has_coa)
            .map((b) => ({
              id: String(b.id),
              batch_number: String(b.batch_number || ""),
              coa_file_name: b.coa_file_name ? String(b.coa_file_name) : null,
              has_coa: true,
            })),
        );
      })
      .catch(() => {
        if (!cancelled) setPoProductPdfs([]);
      })
      .finally(() => {
        if (!cancelled) setPoProductPdfsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [poModal, poProductId]);

  const openPoProductPdf = async (batchId: string) => {
    setPoPdfBusyId(batchId);
    try {
      const res = await getBatchCoaAccess({
        data: { batchId, ...(poProduct ? { productName: poProduct } : {}) },
      });
      if (!res.ok) {
        toast.error(res.error || "Could not open PDF.");
        return;
      }
      window.open(res.viewUrl || res.downloadUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not open PDF.");
    } finally {
      setPoPdfBusyId(null);
    }
  };

  // Keep this after all hooks — an early return above would change hook order on role switch.
  if (!isModuleAllowed) {
    if (currentUser?.role === "logistics") {
      return <Navigate to="/logistics" />;
    }
    if (currentUser?.role === "sales" || currentUser?.role === "supervisor") {
      return <Navigate to="/" />;
    }
    return (
      <main className="content page-chrome">
        <PageHeader
          eyebrow={
            company === "all"
              ? "Organization workspace"
              : companies.find((c) => c.id === company)?.short
          }
          title={titles[module] || module}
          subtitle="This login does not include this feature."
        />
        <div className="max-w-md mx-auto text-center p-8 rounded-xl border border-border bg-card space-y-4">
          <div className="size-12 rounded-full bg-warning/15 text-warning flex items-center justify-center mx-auto">
            <Lock className="size-6" />
          </div>
          <div>
            <h2 className="text-base font-bold text-foreground">Access Restricted</h2>
            <p className="text-xs text-muted-foreground mt-1.5">
              <strong>{currentUser?.roleName || "This login"}</strong> does not include this
              feature.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Button size="sm" variant="outline" asChild>
              <a href="/">Return to Overview</a>
            </Button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main
      className={`content page-chrome${
        (module === "customers" && customerId) || (module === "suppliers" && supplierId)
          ? " customer-dossier-content"
          : ""
      }`}
    >
      {module === "customers" && customerId ? (
        <div className="customer-dossier-topbar mb-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 -ml-2 mb-2 gap-1.5 px-2 text-xs font-semibold text-muted-foreground hover:text-foreground"
            onClick={() => navigate({ to: "/customers" })}
          >
            <ArrowLeft className="size-3.5" />
            Back to customers
          </Button>
        </div>
      ) : null}
      {!(module === "inventory" && (isSuperAdmin || isSupervisor)) &&
        !(module === "field-visits" && tab === "Log a visit") &&
        !(module === "logistics" && currentUser?.role === "logistics") && (
        <PageHeader
          eyebrow={
            currentUser?.role === "sales" || currentUser?.role === "logistics"
              ? undefined
              : company === "all"
                ? "Organization workspace"
                : companies.find((c) => c.id === company)?.short
          }
          title={titles[module]}
          subtitle={
            currentUser?.role !== "sales" && currentUser?.role !== "logistics"
              ? subtitle[module]
              : undefined
          }
          actions={
            module === "leads" ? (
              <Button
                size="sm"
                onClick={() => setLeadModal(true)}
                className="h-9 gap-2 px-4 text-xs font-bold shrink-0 cursor-pointer"
              >
                <Plus className="size-3.5" />
                Add Lead
              </Button>
            ) : undefined
          }
        />
      )}

      {(() => {
        const hideTabsForField =
          currentUser?.role === "sales" || currentUser?.role === "logistics";

        if (
          module === "credit" ||
          (module === "customers" && (customerId || currentUser?.role === "sales")) ||
          (module === "suppliers" && supplierId) ||
          module === "field-visits" ||
          module === "leads" ||
          (module === "inventory" && (isSuperAdmin || isSupervisor))
        ) {
          // Field app: no empty spacer under the page title.
          if (hideTabsForField) return null;
          return module === "customers" ||
            module === "suppliers" ||
            module === "field-visits" ||
            module === "leads" ? (
            <div className="mt-4" />
          ) : (
            <div className="mt-6" />
          );
        }

        const moduleTabs =
          module === "administration"
            ? isSuperAdmin
              ? ["Companies", "Users", "Fleet", "Roles", "Audit"]
              : ["Team logins"]
            : module === "suppliers"
              ? ["Supplier POs", "Supplier Profiles"]
              : module === "customers"
                ? ["Orders & Customer POs", "Customer Profiles"]
                : module === "accounts"
                  ? isSalesCollector
                    ? ["Payments due"]
                    : [
                        "All sections",
                        "Payment collection",
                        "Ready to invoice",
                        "Dispatch & invoices",
                      ]
                  : module === "analytics"
                    ? isSupervisor
                      ? ["Floor overview", "Orders", "Inventory", "Logistics"]
                      : isSuperAdmin
                        ? [
                            "Revenue Trends",
                            "Company Comparison",
                            "Product Performance",
                            "Conversion Funnel",
                          ]
                        : isAccounts
                          ? ["Receivables & payables"]
                          : ["Revenue Trends"]
                    : [];

        if (hideTabsForField || moduleTabs.length === 0 || moduleTabs.length === 1) {
          return null;
        }

        return (
        <div className="flex items-center justify-between gap-4 flex-wrap mt-1 mb-2 pb-3 border-b border-border/60">
          <div className="flex items-center gap-3 flex-wrap">
            {moduleTabs.map((t) => {
              const isSelected =
                tab === t ||
                (module === "administration" &&
                  tab === "Overview" &&
                  t === (isSuperAdmin ? "Companies" : "Team logins")) ||
                (module === "suppliers" && tab === "Overview" && t === "Supplier POs") ||
                (module === "customers" && tab === "Overview" && t === "Orders & Customer POs") ||
                (module === "accounts" &&
                  (tab === "Overview" || tab === "Invoices & Receivables") &&
                  t === (isSalesCollector ? "Payments due" : "All sections")) ||
                (module === "analytics" &&
                  tab === "Overview" &&
                  t ===
                    (isSupervisor
                      ? "Floor overview"
                      : isAccounts
                        ? "Receivables & payables"
                        : "Revenue Trends"));

              const getIcon = (label: string) => {
                switch (label) {
                  case "All sections":
                    return <Columns3 className="size-3.5" />;
                  case "Issued invoices":
                    return <FileCheck2 className="size-3.5" />;
                  case "Ready to invoice":
                    return <Clock className="size-3.5" />;
                  case "Dispatch inbox":
                    return <Truck className="size-3.5" />;
                  case "Companies":
                    return <Building2 className="size-3.5" />;
                  case "Users":
                    return <Users className="size-3.5" />;
                  case "Fleet":
                    return <Truck className="size-3.5" />;
                  case "Roles":
                    return <ShieldCheck className="size-3.5" />;
                  case "Audit":
                    return <FileText className="size-3.5" />;
                  case "Invoices & Receivables":
                  case "Receivables":
                    return <FileCheck2 className="size-3.5" />;
                  case "Payables":
                    return <Scale className="size-3.5" />;
                  case "Payment collection":
                    return <IndianRupee className="size-3.5" />;
                  case "Dispatch & invoices":
                    return <Truck className="size-3.5" />;
                  case "Payments due":
                    return <Clock className="size-3.5" />;
                  case "Awaiting Invoicing":
                    return <Clock className="size-3.5" />;
                  case "Revenue Trends":
                  case "Receivables & payables":
                  case "Floor overview":
                    return <TrendingUp className="size-3.5" />;
                  case "Company Comparison":
                    return <BarChart3 className="size-3.5" />;
                  case "Product Performance":
                    return <Package className="size-3.5" />;
                  case "Conversion Funnel":
                    return <Target className="size-3.5" />;
                  case "Orders":
                    return <ShoppingBag className="size-3.5" />;
                  case "Inventory":
                    return <Package className="size-3.5" />;
                  case "Logistics":
                    return <Truck className="size-3.5" />;
                  default:
                    return null;
                }
              };

              return (
                <Button
                  key={t}
                  type="button"
                  variant={isSelected ? "default" : "outline"}
                  size="sm"
                  className={`h-9 px-4 text-xs font-bold gap-2 cursor-pointer transition-all shadow-xs ${
                    isSelected
                      ? "bg-primary text-primary-foreground hover:bg-primary/90 ring-2 ring-primary/25"
                      : "bg-card text-muted-foreground hover:text-foreground hover:bg-muted/60 border-border"
                  }`}
                  onClick={() => setTab(t)}
                >
                  {getIcon(t)}
                  <span>{t}</span>
                </Button>
              );
            })}
          </div>
        </div>
        );
      })()}

      {module === "tasks" ? (
        <TaskWorkspace />
      ) : module === "orders" ? (
        <>
          {currentUser?.role === "sales" ? null : currentUser?.role === "logistics" ? (
            <div className="field-control-lane field-orders-toolbar">
              <select
                aria-label="Filter order status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="field-control min-w-0 flex-1 px-2.5"
              >
                <option>All statuses</option>
                {Array.from(new Set(dbOrders.map((o) => o.status))).map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <span className="text-[11px] text-muted-foreground shrink-0">
                {rows.length} orders
              </span>
            </div>
          ) : (
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <div className="relative min-w-0 flex-1">
                <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <input
                  className="pl-10 text-xs w-full"
                  aria-label="Search orders"
                  placeholder="Search orders or customers..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <select
                aria-label="Filter order status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="text-xs"
              >
                <option>All statuses</option>
                {Array.from(new Set(dbOrders.map((o) => o.status))).map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <span className="ml-auto text-xs text-muted-foreground">{rows.length} orders</span>
            </div>
          )}
          {currentUser?.role === "sales" ? (
            <OrderTable
              rows={rows}
              invoices={dbInvoices}
              onRefresh={reloadData}
              initialCustomerName={routerSearch?.["customer"]}
              initialCompanyId={routerSearch?.["company"]}
              initialNotes={routerSearch?.["notes"]}
              openCreateOnMount={
                routerSearch?.["openCreate"] === true || routerSearch?.["openCreate"] === "true"
              }
            />
          ) : (
            <section className="panel">
              <OrderTable
                rows={rows}
                invoices={dbInvoices}
                onRefresh={reloadData}
                initialCustomerName={routerSearch?.["customer"]}
                initialCompanyId={routerSearch?.["company"]}
                initialNotes={routerSearch?.["notes"]}
                openCreateOnMount={
                  routerSearch?.["openCreate"] === true || routerSearch?.["openCreate"] === "true"
                }
              />
            </section>
          )}
        </>
      ) : module === "suppliers" && !supplierId && tab === "Supplier POs" ? (
        <div className="space-y-4">
          {/* Reuses the Purchases / Supplier POs & Purchase Invoice upload desk */}
          {(() => {
            const poRows = dbPOs;
            return (
              <section className="panel">
                <div className="panel-head flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="panel-title">Supplier POs & Purchase Invoices</h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Create Supplier POs, print PDFs, and upload Supplier Purchase Invoices to add stock &amp; batches.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      className="h-8 text-xs font-bold gap-1.5"
                      onClick={() => navigate({ to: "/purchases" })}
                    >
                      <Plus className="size-3.5" />
                      Create / Manage POs
                    </Button>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border text-[11px] font-bold uppercase tracking-wider text-muted-foreground bg-muted/30">
                        <th className="py-2.5 px-4">PO #</th>
                        <th className="py-2.5 px-4">Supplier</th>
                        <th className="py-2.5 px-4">Product</th>
                        <th className="py-2.5 px-4">Qty</th>
                        <th className="py-2.5 px-4">Total</th>
                        <th className="py-2.5 px-4">Status</th>
                        <th className="py-2.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border text-xs">
                      {poRows.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-muted-foreground">
                            No Supplier POs yet.
                          </td>
                        </tr>
                      ) : (
                        poRows.map((p) => {
                          const rem = poPaymentRemaining(p);
                          return (
                            <tr key={p.id} className="hover:bg-muted/20">
                              <td className="py-2.5 px-4 font-mono font-semibold">{p.id}</td>
                              <td className="py-2.5 px-4 font-medium">{p.supplier_name}</td>
                              <td className="py-2.5 px-4">{p.product_name}</td>
                              <td className="py-2.5 px-4">
                                {Number(p.received_quantity || 0)}/{Number(p.quantity || 0)} {p.unit}
                              </td>
                              <td className="py-2.5 px-4 font-semibold">
                                {money(Number(p.total_amount) || 0)}
                              </td>
                              <td className="py-2.5 px-4">
                                <span className="status">{p.status}</span>
                              </td>
                              <td className="py-2.5 px-4 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  {p.status !== "Received" && p.status !== "Rejected" && (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="h-7 px-2.5 text-[11px]"
                                      onClick={() => setReceivePo(p)}
                                    >
                                      Upload Invoice
                                    </Button>
                                  )}
                                  {rem > 0 && (
                                    <Button
                                      size="sm"
                                      className="h-7 px-2.5 text-[11px]"
                                      onClick={() => setSupplierPayPo(p)}
                                    >
                                      Pay
                                    </Button>
                                  )}
                                  {hasPermission("purchases.create") && (
                                    <Button
                                      size="icon"
                                      variant="ghost"
                                      className="size-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                                      title={
                                        Number(p.received_quantity || 0) > 0 || p.status === "Received"
                                          ? "Cannot delete after stock is received"
                                          : Number(p.paid_amount || 0) > 0
                                            ? "Cannot delete after a payment is recorded"
                                            : "Delete purchase order"
                                      }
                                      aria-label={`Delete purchase order ${p.id}`}
                                      disabled={Number(p.received_quantity || 0) > 0 || p.status === "Received" || Number(p.paid_amount || 0) > 0}
                                      onClick={() => {
                                        setDeleteTarget({
                                          type: "Purchase Order",
                                          id: p.id,
                                          name: `#${p.id} · ${p.product_name} (${p.supplier_name})`,
                                          onDelete: async () => {
                                            await deletePurchaseOrder(p.id, currentUser?.name);
                                            setDbPOs((previous) => previous.filter((item) => item.id !== p.id));
                                          },
                                        });
                                      }}
                                    >
                                      <Trash2 className="size-3.5" />
                                    </Button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            );
          })()}
        </div>
      ) : module === "suppliers" ? (
        <SuppliersWorkspace supplierId={supplierId} />
      ) : module === "customers" && !customerId && tab === "Orders & Customer POs" ? (
        <div className="space-y-4">
          {hasPermission("orders.create") ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                className="h-9 gap-1.5 text-xs font-semibold"
                onClick={() => {
                  setPoSource("verbal");
                  setPoFieldsReady(true);
                  setPoPdfFile(null);
                  setPoExtractDraft(null);
                  setPoNumber("");
                  setPoDate("");
                  setPoCompanyId(company !== "all" ? company : "");
                  setPoCustomerId("");
                  setPoSheetOpen(true);
                }}
              >
                <Plus className="size-3.5" />
                Verbal order
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-9 gap-1.5 text-xs font-semibold"
                onClick={() => {
                  setPoSource("customer_po");
                  setPoFieldsReady(false);
                  setPoPdfFile(null);
                  setPoExtractDraft(null);
                  setPoNumber("");
                  setPoDate("");
                  setPoCompanyId(company !== "all" ? company : "");
                  setPoCustomerId("");
                  setPoSheetOpen(true);
                }}
              >
                <Upload className="size-3.5" />
                Upload Customer PO (PDF)
              </Button>
            </div>
          ) : null}
          {dbOrders.some((o) => o.proforma_required) && (
            <section className="panel">
              <div className="panel-head">
                <h2 className="panel-title">Proforma invoices (optional)</h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Send the proforma, then record the customer&apos;s payment (UTR + date) to unlock the sales
                  invoice.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border text-[11px] font-bold uppercase tracking-wider text-muted-foreground bg-muted/30">
                      <th className="py-2.5 px-4">Order #</th>
                      <th className="py-2.5 px-4">Customer</th>
                      <th className="py-2.5 px-4">Proforma</th>
                      <th className="py-2.5 px-4">UTR / Date</th>
                      <th className="py-2.5 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border text-xs">
                    {dbOrders
                      .filter((o) => o.proforma_required)
                      .map((o) => (
                        <tr key={o.id} className="hover:bg-muted/20">
                          <td className="py-2.5 px-4 font-mono font-semibold">{o.id}</td>
                          <td className="py-2.5 px-4">{o.customer_name}</td>
                          <td className="py-2.5 px-4">
                            <span className="status">{o.proforma_status || "Pending"}</span>
                          </td>
                          <td className="py-2.5 px-4 text-muted-foreground">
                            {o.proforma_utr ? `${o.proforma_utr} · ${o.proforma_received_date || ""}` : "—"}
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            {o.proforma_status === "Paid" ? (
                              <span className="text-[11px] font-semibold text-emerald-600">Received</span>
                            ) : o.proforma_status === "Sent" ? (
                              <Button
                                size="sm"
                                className="h-7 px-2.5 text-[11px]"
                                onClick={() => {
                                  setProformaActionOrder(o);
                                  setProformaUtr("");
                                  setProformaDate(new Date().toISOString().split("T")[0] || "");
                                }}
                              >
                                Record payment (UTR)
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2.5 text-[11px]"
                                onClick={async () => {
                                  try {
                                    await updateProformaStatus(o.id, { type: "sent" }, currentUser?.name || "Supervisor");
                                    toast.success("Proforma marked as sent");
                                    reloadData();
                                  } catch (err) {
                                    toast.error("Could not update proforma", {
                                      description: err instanceof Error ? err.message : "Try again.",
                                    });
                                  }
                                }}
                              >
                                Mark sent
                              </Button>
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          <section className="panel">
            <OrderTable
              rows={dbOrders}
              invoices={dbInvoices}
              onRefresh={reloadData}
              initialCustomerName={routerSearch?.["customer"]}
              initialCompanyId={routerSearch?.["company"]}
              initialNotes={routerSearch?.["notes"]}
              openCreateOnMount={false}
              customerPoFirst
            />
          </section>
        </div>
      ) : module === "customers" &&
        !customerId &&
        currentUser?.role === "sales" &&
        hasPermission("payments.record") ? (
        <SalesCustomerReceivables
          customers={dbCustomers}
          invoices={companyInvoices}
          money={money}
          onAddCustomer={hasPermission("customers.manage") ? () => setCustModal(true) : undefined}
          onOpenProfile={(c) =>
            navigate({
              to: "/customers/$customerId",
              params: { customerId: c.id || encodeURIComponent(c.name) },
            })
          }
          onCollect={(inv) => {
            setSelectedInvoiceForPayment(inv);
            setPayAmount(String(inv.remaining_amount));
            setPaymentModal(true);
          }}
        />
      ) : module === "customers" ? (
        customerId ? (
          loading && !selectedCustomerDetails ? (
            <p className="mt-8 text-sm text-muted-foreground">Loading customer profile…</p>
          ) : !selectedCustomerDetails ? (
            <div className="mt-8 max-w-md rounded-2xl border border-border bg-card p-6 space-y-3">
              <h2 className="text-sm font-bold text-foreground">Customer not found</h2>
              <p className="text-xs text-muted-foreground">
                This profile may have been removed or belongs to another company workspace.
              </p>
              <Button size="sm" onClick={() => navigate({ to: "/customers" })}>
                Back to customers
              </Button>
            </div>
          ) : null
        ) : (
        <div className="customers-page">
          {(() => {
            const q = custSearch.trim().toLowerCase();
            const filteredCustomers = dbCustomers.filter((c) => {
              if (company === "all" && custCompanyFilter !== "all" && c.company_id !== custCompanyFilter) {
                return false;
              }
              if (custStatusFilter !== "all" && c.status !== custStatusFilter) {
                return false;
              }
              if (q) {
                const coName = companies.find((co) => co.id === c.company_id)?.name || "";
                const hay = `${c.name} ${coName} ${c.phone || ""} ${c.email || ""} ${c.address || ""} ${c.notes || ""}`.toLowerCase();
                if (!hay.includes(q)) return false;
              }
              return true;
            });
            const isFiltered = Boolean(q || (company === "all" && custCompanyFilter !== "all") || custStatusFilter !== "all");
            return (
              <>
                <div className="customers-toolbar mb-5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
                    <div className="relative flex-1 min-w-[200px] max-w-sm">
                      <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="search"
                        value={custSearch}
                        onChange={(e) => setCustSearch(e.target.value)}
                        placeholder="Search customers, GSTIN, city..."
                        className="w-full h-9 pl-9 pr-3 text-sm rounded-md border border-border bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                      />
                    </div>
                    {company === "all" && (
                      <select
                        value={custCompanyFilter}
                        onChange={(e) => setCustCompanyFilter(e.target.value)}
                        className="h-9 rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
                        aria-label="Filter by company"
                      >
                        <option value="all">All companies</option>
                        {companies.map((co) => (
                          <option key={co.id} value={co.id}>
                            {co.name}
                          </option>
                        ))}
                      </select>
                    )}
                    <select
                      value={custStatusFilter}
                      onChange={(e) => setCustStatusFilter(e.target.value as "all" | "Active" | "Inactive")}
                      className="h-9 rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
                      aria-label="Filter by status"
                    >
                      <option value="all">All statuses</option>
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                    {isFiltered && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-9 text-xs text-muted-foreground"
                        onClick={() => {
                          setCustSearch("");
                          setCustCompanyFilter("all");
                          setCustStatusFilter("all");
                        }}
                      >
                        Clear
                      </Button>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="customers-toolbar-count text-xs text-muted-foreground">
                      {isFiltered
                        ? `${filteredCustomers.length} of ${dbCustomers.length} customers`
                        : `${dbCustomers.length} customer${dbCustomers.length === 1 ? "" : "s"}`}
                    </span>
                    {hasPermission("customers.manage") && (
                      <Button
                        size="sm"
                        className="customers-toolbar-action h-9 gap-1.5 text-xs font-semibold px-3.5"
                        onClick={() => setCustModal(true)}
                      >
                        <Plus className="size-4" />
                        Add customer
                      </Button>
                    )}
                  </div>
                </div>
                {dbCustomers.length === 0 ? (
                  <p className="customers-empty p-8 text-center text-muted-foreground text-sm">
                    No customer records. Create your first customer or convert a qualified lead.
                  </p>
                ) : filteredCustomers.length === 0 ? (
                  <p className="customers-empty p-8 text-center text-muted-foreground text-sm">
                    No customers match the current search or filter.
                  </p>
                ) : (
                  <div className="module-grid customers-grid">
                    {filteredCustomers.map((c) => (
                      <article
                        className="module-item customer-card cursor-pointer hover:border-primary/60 hover:shadow-md transition-all group select-none !p-4"
                        key={c.id || c.name}
                        onClick={() =>
                          navigate({
                            to: "/customers/$customerId",
                            params: { customerId: c.id || encodeURIComponent(c.name) },
                          })
                        }
                        title={`Open profile for ${c.name}`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="avatar customer-card-avatar size-9 text-xs font-bold group-hover:scale-105 transition-transform shrink-0">
                            {c.initials}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <h2 className="font-semibold text-sm text-foreground group-hover:text-primary transition-colors leading-snug truncate">
                                {c.name}
                              </h2>
                              <span
                                className={`status shrink-0 !text-[10px] ${c.status === "Active" ? "success" : ""}`}
                              >
                                {c.status}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground flex items-center gap-1.5 min-w-0">
                              <Building2 className="size-3 text-primary shrink-0" />
                              <span className="truncate">
                                {companies.find((co) => co.id === c.company_id)?.name || "Asian Apex & Co."}
                              </span>
                            </p>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </>
            );
          })()}
        </div>
        )
      ) : module === "inventory" ? (
        (() => {
          const inventoryDashboard =
            isSuperAdmin || isSupervisor || currentUser?.role === "accounts";
          const isSalesInventory = currentUser?.role === "sales";
          const cleanInventoryCategory = (raw: string | undefined) =>
            String(raw || "")
              .replace(/\s*#ws:.*$/i, "")
              .trim() || "Uncategorized";
          const inventoryQuery = (
            isSalesInventory ? workspaceQuery : inventorySearch
          )
            .trim()
            .toLowerCase();
          const suppliersByProduct = new Map<string, Set<string>>();
          for (const po of dbPOs) {
            const name = (po.supplier_name || "").trim();
            if (!name) continue;
            const keys = [po.product_id, po.product_name].filter(Boolean) as string[];
            for (const key of keys) {
              const set = suppliersByProduct.get(key) || new Set<string>();
              set.add(name);
              suppliersByProduct.set(key, set);
            }
          }
          const productMetrics = dbProducts.map((p) => {
            const total = p.on_hand;
            const outbound = outboundOrderedQuantity(dbOrders, p);
            const available = availableFromStock(total, outbound);
            const reorder = Number(p.reorder_level) || 0;
            const suppliers = [
              ...new Set([
                ...(p.id ? suppliersByProduct.get(p.id) || [] : []),
                ...(suppliersByProduct.get(p.name) || []),
                ...(suppliersByProduct.get(p.code) || []),
              ]),
            ].sort((a, b) => a.localeCompare(b));
            return {
              product: p,
              total,
              outbound,
              available,
              reorder,
              outOfStock: available <= 0,
              lowStock: available > 0 && available < reorder,
              needsReorder: available < reorder,
              healthy: available >= reorder,
              category: cleanInventoryCategory(p.category),
              suppliers,
            };
          });
          const kpiTotal = productMetrics.length;
          const kpiLow = productMetrics.filter((m) => m.lowStock).length;
          const kpiHealthy = productMetrics.filter((m) => m.healthy).length;
          const kpiReorder = productMetrics.filter((m) => m.needsReorder).length;
          const kpiOut = productMetrics.filter((m) => m.outOfStock).length;
          const kpiInStock = productMetrics.filter((m) => !m.outOfStock).length;
          const inventoryCategories = [
            ...new Set(productMetrics.map((m) => m.category).filter(Boolean)),
          ].sort((a, b) => a.localeCompare(b));
          const inventorySuppliers = [
            ...new Set(productMetrics.flatMap((m) => m.suppliers)),
          ].sort((a, b) => a.localeCompare(b));
          const searchedMetrics =
            inventoryQuery === ""
              ? productMetrics
              : productMetrics.filter((m) =>
                  `${m.product.name} ${m.product.code} ${m.category} ${m.suppliers.join(" ")}`
                    .toLowerCase()
                    .includes(inventoryQuery),
                );
          const filteredMetrics = searchedMetrics.filter((m) => {
            if (inventoryCategoryFilter !== "all" && m.category !== inventoryCategoryFilter) {
              return false;
            }
            if (
              inventorySupplierFilter !== "all" &&
              !m.suppliers.some((s) => s === inventorySupplierFilter)
            ) {
              return false;
            }
            if (inventoryStockFilter === "in_stock") return !m.outOfStock;
            if (inventoryStockFilter === "low") return m.lowStock;
            if (inventoryStockFilter === "reorder") return m.needsReorder;
            if (inventoryStockFilter === "out") return m.outOfStock;
            return true;
          });
          const categoryCounts = productMetrics.reduce<Record<string, number>>((acc, m) => {
            acc[m.category] = (acc[m.category] || 0) + 1;
            return acc;
          }, {});
          const dominantCategory =
            Object.entries(categoryCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ||
            "All categories";
          const canMutateInventory = hasPermission("inventory.adjust");

          if (inventoryDashboard) {
            return (
              <div className="inventory-page inventory-dashboard">
                <header className="inv-dash-header">
                  <div className="inv-dash-header-copy min-w-0">
                    <div className="inv-dash-title-row">
                      <h1 className="inv-dash-title">Inventory</h1>
                      <span className="inv-dash-count-badge">
                        {kpiTotal} products tracked
                      </span>
                    </div>
                    <p className="inv-dash-subtitle">{dominantCategory}</p>
                  </div>
                  <div className="inv-dash-header-actions">
                    {canMutateInventory && (
                      <label className="inline-flex">
                        <input
                          type="file"
                          accept=".xls,.xlsx"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            e.target.value = "";
                            if (!file) return;
                            try {
                              const XLSX = await import("xlsx");
                              const { parseTallyStockWorkbook } = await import(
                                "@/lib/stock-excel-parser"
                              );
                              const buf = await file.arrayBuffer();
                              const wb = XLSX.read(buf, { type: "array" });
                              const fallbackCompany = company !== "all" ? company : "asian";
                              const parsed = parseTallyStockWorkbook(wb, fallbackCompany);
                              if (parsed.rows.length === 0) {
                                toast.error("No stock items found in Excel", {
                                  description:
                                    "Expected Tally Stock Summary columns: Particulars, Quantity, Rate, Value.",
                                });
                                return;
                              }
                              const res = await importStockExcelRows(
                                parsed.rows,
                                currentUser?.name || "Admin",
                              );
                              toast.success("Stock Excel imported", {
                                description: `${res.inserted} added, ${res.updated} updated from ${file.name}.`,
                              });
                              reloadData();
                            } catch (err) {
                              toast.error("Excel import failed", {
                                description:
                                  err instanceof Error ? err.message : "Could not parse file.",
                              });
                            }
                          }}
                        />
                        <span className="inv-dash-action-btn inline-flex items-center justify-center whitespace-nowrap rounded-md border border-input bg-background px-3 h-9 gap-1.5 text-xs font-semibold shadow-xs hover:bg-accent hover:text-accent-foreground cursor-pointer">
                          <Upload className="size-3.5" />
                          Import Excel
                        </span>
                      </label>
                    )}
                    {canMutateInventory && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          className="inv-dash-action-btn h-9 gap-1.5 text-xs font-semibold"
                          onClick={() => {
                            if (dbProducts.length > 0 && dbProducts[0]) {
                              setInboundProductId(dbProducts[0].id || "");
                              setInboundReorder(String(dbProducts[0].reorder_level || 20));
                            }
                            setInboundModal(true);
                          }}
                        >
                          <Package className="size-3.5" />
                          Add Stock
                        </Button>
                        <Button
                          size="sm"
                          className="inv-dash-action-btn h-9 gap-1.5 text-xs font-semibold"
                          onClick={() => setProdModal(true)}
                        >
                          <Plus className="size-3.5" />
                          Add Product
                        </Button>
                      </>
                    )}
                  </div>
                </header>

                <div className="inv-dash-kpis">
                  {[
                    {
                      key: "total",
                      label: "Total Products",
                      value: kpiTotal,
                      icon: Package,
                      tone: "primary",
                    },
                    {
                      key: "low",
                      label: "Low Stock",
                      value: kpiLow,
                      icon: AlertTriangle,
                      tone: "warning",
                    },
                    {
                      key: "healthy",
                      label: "In Stock",
                      value: kpiHealthy,
                      icon: Check,
                      tone: "success",
                    },
                    {
                      key: "reorder",
                      label: "Reorder Needed",
                      value: kpiReorder,
                      icon: ShoppingBag,
                      tone: "primary",
                    },
                  ].map((kpi) => (
                    <div key={kpi.key} className={`inv-dash-kpi inv-dash-kpi-${kpi.tone}`}>
                      <span className="inv-dash-kpi-icon" aria-hidden>
                        <kpi.icon className="size-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="inv-dash-kpi-value">{kpi.value}</p>
                        <p className="inv-dash-kpi-label">{kpi.label}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="inv-dash-controls">
                  <div className="inv-dash-segments" role="tablist" aria-label="Stock filters">
                    {(
                      [
                        { id: "in_stock" as const, label: "In Stock", count: kpiInStock },
                        { id: "all" as const, label: "All Products", count: kpiTotal },
                        { id: "low" as const, label: "Low Stock", count: kpiLow },
                        { id: "reorder" as const, label: "To Reorder", count: kpiReorder },
                        { id: "out" as const, label: "Out of Stock", count: kpiOut },
                      ] as const
                    ).map((seg) => (
                      <button
                        key={seg.id}
                        type="button"
                        role="tab"
                        aria-selected={inventoryStockFilter === seg.id}
                        className={`inv-dash-segment ${
                          inventoryStockFilter === seg.id ? "is-active" : ""
                        }`}
                        onClick={() => setInventoryStockFilter(seg.id)}
                      >
                        {seg.label}
                      </button>
                    ))}
                  </div>
                  <div className="inv-dash-search-wrap">
                    <div className="inv-dash-search relative min-w-0 flex-1">
                      <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                      <input
                        type="search"
                        aria-label="Search inventory products"
                        placeholder="Search products by name or code..."
                        value={inventorySearch}
                        onChange={(e) => setInventorySearch(e.target.value)}
                        className="inv-dash-search-input"
                      />
                      {inventorySearch && (
                        <button
                          type="button"
                          aria-label="Clear inventory search"
                          onClick={() => setInventorySearch("")}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        >
                          <X className="size-3.5" />
                        </button>
                      )}
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="inv-dash-filter-btn h-9 w-9 shrink-0 p-0"
                      aria-label="Filter inventory"
                      title="Filter"
                    >
                      <Filter className="size-3.5" />
                    </Button>
                  </div>
                </div>

                <div className="inv-dash-table-shell">
                  <div className="inv-dash-table-scroll">
                    <table className="inv-dash-table">
                      <thead>
                        <tr>
                          <th scope="col">Product</th>
                          <th scope="col">Category</th>
                          <th scope="col">Price</th>
                          <th scope="col">Total</th>
                          <th scope="col">Outbound</th>
                          <th scope="col">Available</th>
                          <th scope="col">Min reorder</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredMetrics.map((m) => {
                          const p = m.product;
                          const stockMax = Math.max(m.reorder, 1);
                          const stockPct = Math.max(
                            0,
                            Math.min(100, (Math.max(m.available, 0) / stockMax) * 100),
                          );
                          return (
                            <tr
                              key={p.id || p.code}
                              className="inv-dash-row"
                              tabIndex={0}
                              aria-label={`Open details for ${p.name}`}
                              onClick={() =>
                                navigate({
                                  to: "/inventory/$productId",
                                  params: { productId: p.id },
                                })
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  navigate({
                                    to: "/inventory/$productId",
                                    params: { productId: p.id },
                                  });
                                }
                              }}
                            >
                              <td className="inv-dash-col-product">
                                <div className="inv-dash-product">
                                  {m.outOfStock ? (
                                    <span className="inv-dash-status is-low">
                                      <span className="inv-dash-status-dot" aria-hidden />
                                      Out of stock
                                    </span>
                                  ) : m.needsReorder ? (
                                    <span className="inv-dash-status is-low">
                                      <span className="inv-dash-status-dot" aria-hidden />
                                      Low stock
                                    </span>
                                  ) : (
                                    <span className="inv-dash-status is-ok">
                                      <span className="inv-dash-status-dot" aria-hidden />
                                      Healthy
                                    </span>
                                  )}
                                  <p className="inv-dash-product-name">{p.name}</p>
                                  <p className="inv-dash-product-code">{p.code}</p>
                                  {canViewAmounts && (
                                    <p className="inv-dash-product-prices">
                                      Selling ₹{p.unit_price}/{p.unit}
                                      <span aria-hidden> · </span>
                                      Wholesale ₹{p.wholesale_price || p.unit_price}/{p.unit}
                                    </p>
                                  )}
                                </div>
                              </td>
                              <td>
                                <span className="inv-dash-cat">{m.category}</span>
                              </td>
                              <td className="inv-dash-num">
                                {canViewAmounts ? (
                                  <span className="inv-dash-price">
                                    ₹{p.unit_price}/{p.unit}
                                  </span>
                                ) : (
                                  <span className="text-muted-foreground">—</span>
                                )}
                              </td>
                              <td className="inv-dash-num">
                                <span className="inv-dash-metric">
                                  {m.total}
                                  <span className="inv-dash-unit">{p.unit}</span>
                                </span>
                              </td>
                              <td className="inv-dash-num">
                                <span className="inv-dash-metric">
                                  {m.outbound}
                                  <span className="inv-dash-unit">{p.unit}</span>
                                </span>
                              </td>
                              <td className="inv-dash-num">
                                <span
                                  className={`inv-dash-metric ${
                                    m.needsReorder ? "is-warn" : ""
                                  }`}
                                >
                                  {m.available}
                                  <span className="inv-dash-unit">{p.unit}</span>
                                </span>
                                <div
                                  className="inv-dash-stock-track"
                                  role="progressbar"
                                  aria-valuemin={0}
                                  aria-valuemax={stockMax}
                                  aria-valuenow={Math.max(m.available, 0)}
                                  aria-label={`${p.name} available stock versus min reorder`}
                                  title={`Available ${Math.max(m.available, 0)} ${p.unit} · Min reorder ${m.reorder} ${p.unit}`}
                                >
                                  <span
                                    className={`inv-dash-stock-fill ${
                                      m.needsReorder ? "is-low" : "is-ok"
                                    }`}
                                    style={{ width: `${stockPct}%` }}
                                  />
                                </div>
                              </td>
                              <td className="inv-dash-num">
                                <span className="inv-dash-metric">
                                  {m.reorder}
                                  <span className="inv-dash-unit">{p.unit}</span>
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  {dbProducts.length === 0 ? (
                    <p className="inventory-empty p-8 text-center text-muted-foreground text-sm">
                      No products in inventory yet.
                    </p>
                  ) : filteredMetrics.length === 0 ? (
                    <p className="inventory-empty p-8 text-center text-muted-foreground text-sm">
                      No products match the current search or filter.
                    </p>
                  ) : null}
                </div>
              </div>
            );
          }

          const filteredInventoryProducts = filteredMetrics.map((m) => m.product);
          const inventoryFiltersActive =
            Boolean(inventoryQuery) ||
            inventoryCategoryFilter !== "all" ||
            inventorySupplierFilter !== "all" ||
            inventoryStockFilter !== "all";
          const clearInventoryFilters = () => {
            setInventorySearch("");
            setWorkspaceQuery("");
            setInventoryCategoryFilter("all");
            setInventorySupplierFilter("all");
            setInventoryStockFilter("all");
          };

          return (
            <div className={`inventory-page ${isSalesInventory ? "inventory-page-sales" : ""}`}>
              <div className="inventory-toolbar">
                <div className="inventory-toolbar-meta">
                  <span className="inventory-toolbar-count">
                    {filteredInventoryProducts.length} of {dbProducts.length} products
                  </span>
                  {inventoryFiltersActive ? (
                    <button
                      type="button"
                      className="inventory-clear-filters"
                      onClick={clearInventoryFilters}
                    >
                      Clear filters
                    </button>
                  ) : null}
                </div>

                {isSalesInventory ? (
                  <>
                    <div
                      className="field-control-lane field-control-chips"
                      role="group"
                      aria-label="Stock status"
                    >
                      {(
                        [
                          { id: "all" as const, label: "All" },
                          { id: "in_stock" as const, label: "In stock" },
                          { id: "low" as const, label: "Low" },
                          { id: "reorder" as const, label: "Reorder" },
                          { id: "out" as const, label: "Out" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          className={`field-control field-chip ${
                            inventoryStockFilter === opt.id ? "is-active" : ""
                          }`}
                          onClick={() => setInventoryStockFilter(opt.id)}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    <div className="field-control-lane">
                      <select
                        aria-label="Filter by category"
                        value={inventoryCategoryFilter}
                        onChange={(e) => setInventoryCategoryFilter(e.target.value)}
                        className="field-control min-w-0 flex-1 px-2.5"
                      >
                        <option value="all">All categories</option>
                        {inventoryCategories.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                      <select
                        aria-label="Filter by supplier"
                        value={inventorySupplierFilter}
                        onChange={(e) => setInventorySupplierFilter(e.target.value)}
                        className="field-control min-w-0 flex-1 px-2.5"
                      >
                        <option value="all">All suppliers</option>
                        {inventorySuppliers.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                ) : (
                  <div className="inventory-toolbar-actions inventory-filters">
                    <div className="inventory-search relative min-w-0">
                      <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                      <input
                        type="search"
                        aria-label="Search inventory items"
                        placeholder="Search name, code, supplier…"
                        value={inventorySearch}
                        onChange={(e) => setInventorySearch(e.target.value)}
                        className="inventory-search-input"
                      />
                      {inventorySearch ? (
                        <button
                          type="button"
                          aria-label="Clear inventory search"
                          onClick={() => setInventorySearch("")}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        >
                          <X className="size-3.5" />
                        </button>
                      ) : null}
                    </div>
                    <select
                      aria-label="Filter by supplier"
                      value={inventorySupplierFilter}
                      onChange={(e) => setInventorySupplierFilter(e.target.value)}
                      className="inventory-filter-select"
                    >
                      <option value="all">All suppliers</option>
                      {inventorySuppliers.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Filter by category"
                      value={inventoryCategoryFilter}
                      onChange={(e) => setInventoryCategoryFilter(e.target.value)}
                      className="inventory-filter-select"
                    >
                      <option value="all">All categories</option>
                      {inventoryCategories.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Filter by stock status"
                      value={inventoryStockFilter}
                      onChange={(e) =>
                        setInventoryStockFilter(
                          e.target.value as "in_stock" | "all" | "low" | "reorder" | "out",
                        )
                      }
                      className="inventory-filter-select"
                    >
                      <option value="all">All stock</option>
                      <option value="in_stock">In stock</option>
                      <option value="low">Low stock</option>
                      <option value="reorder">Needs reorder</option>
                      <option value="out">Out of stock</option>
                    </select>
                  </div>
                )}
              </div>
              <div className="module-grid inventory-grid">
                {filteredInventoryProducts.map((p) => {
                  const totalStock = p.on_hand;
                  const outbound = outboundOrderedQuantity(dbOrders, p);
                  const available = availableFromStock(totalStock, outbound);
                  return (
                    <article className="module-item inventory-card" key={p.code}>
                      <div className="inventory-card-head">
                        <div className="min-w-0 flex-1">
                          <div className="inventory-card-top">
                            <h2 className="inventory-card-name truncate">{p.name}</h2>
                            <span
                              className={`status shrink-0 ${available < p.reorder_level ? "warning" : "success"}`}
                            >
                              {available < p.reorder_level ? "Low" : "OK"}
                            </span>
                          </div>
                          <p className="inventory-card-meta truncate">
                            {p.category} · {p.code}
                            {canViewAmounts ? ` · ₹${p.unit_price}/${p.unit}` : ""}
                            {" · "}Min {p.reorder_level} {p.unit}
                          </p>
                        </div>
                        {canMutateInventory && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="inventory-edit-btn h-7 w-7 shrink-0 p-0"
                            title="Edit on-hand stock and reorder level"
                            onClick={() => openEditStock(p)}
                          >
                            <Pencil className="size-3" />
                            <span className="sr-only">Edit Stock</span>
                          </Button>
                        )}
                      </div>
                      <div className="inventory-stock-grid">
                        {[
                          { n: "Total", v: totalStock },
                          { n: "Out", v: outbound },
                          { n: "Avail", v: available },
                        ].map((x) => (
                          <div key={x.n} className="inventory-stock-cell">
                            <p className="inventory-stock-label">{x.n}</p>
                            <p className="inventory-stock-value">
                              {x.v}
                              <span>{p.unit}</span>
                            </p>
                          </div>
                        ))}
                      </div>
                      {p.id && (
                        <ProductBatchesPanel
                          productId={p.id}
                          productName={p.name}
                          actorRole={currentUser?.role}
                          actorName={currentUser?.name}
                        />
                      )}
                    </article>
                  );
                })}
              </div>
              {dbProducts.length === 0 ? (
                <p className="inventory-empty p-8 text-center text-muted-foreground text-sm">
                  No products in inventory. Add a product to configure the catalog.
                </p>
              ) : filteredInventoryProducts.length === 0 ? (
                <p className="inventory-empty p-8 text-center text-muted-foreground text-sm">
                  No products match these filters.
                </p>
              ) : null}
            </div>
          );
        })()
      ) : module === "accounts" ? (
        <>
          {tab === "Payment collection" && !isSalesCollector && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/20 px-4 py-3">
              <div>
                <p className="text-sm font-semibold">Payment collection</p>
                <p className="text-xs text-muted-foreground">View customer receivables and supplier payables together, or filter by payment direction.</p>
              </div>
              <label className="flex items-center gap-2 text-xs font-medium">
                Show
                <select
                  value={accountsPaymentFilter}
                  onChange={(event) => setAccountsPaymentFilter(event.target.value)}
                  className="min-w-40 rounded-lg border border-border bg-background px-3 py-2 text-xs"
                >
                  <option value="All">All payments</option>
                  <option value="Receivables">Receivables · customers</option>
                  <option value="Payables">Payables · suppliers</option>
                </select>
              </label>
            </div>
          )}
          {/* INVOICES & FINANCE DESK KPIS */}
          <div className="kpi-grid">
            {isSalesCollector ? (
              <>
                <div className="kpi">
                  <p className="text-xs text-muted-foreground">Open bills</p>
                  <p className="kpi-value">
                    {
                      companyInvoices.filter(
                        (i) => i.status !== "Paid" && (Number(i.remaining_amount) || 0) > 0,
                      ).length
                    }
                  </p>
                  <span className="trend">To collect</span>
                </div>
                <div className="kpi">
                  <p className="text-xs text-muted-foreground">Amount due</p>
                  <p className="kpi-value">
                    {money(
                      companyInvoices.reduce(
                        (s, i) =>
                          i.status !== "Paid" ? s + (Number(i.remaining_amount) || 0) : s,
                        0,
                      ),
                    )}
                  </p>
                  <span className="trend">Still unpaid</span>
                </div>
                <div className="kpi">
                  <p className="text-xs text-muted-foreground">Collected</p>
                  <p className="kpi-value">{money(totalCollectedRevenue)}</p>
                  <span className="trend">{dbPayments.length} paid</span>
                </div>
                <div className="kpi">
                  <p className="text-xs text-muted-foreground">Overdue</p>
                  <p className="kpi-value">
                    {
                      companyInvoices.filter((i) => {
                        const today = new Date().toISOString().split("T")[0] || "";
                        return (
                          Number(i.remaining_amount) > 0 &&
                          Boolean(i.due_date && i.due_date < today)
                        );
                      }).length
                    }
                  </p>
                  <span className="trend">Late</span>
                </div>
              </>
            ) : (
              <>
                <div className="kpi">
                  <p className="text-xs text-muted-foreground">Dispatch inbox</p>
                  <p className="kpi-value">{companyDeliveries.length}</p>
                  <span className="trend">Loads Accounts can see</span>
                </div>
                <div className="kpi">
                  <p className="text-xs text-muted-foreground">Ready to invoice</p>
                  <p className="kpi-value">{ordersReadyToInvoice.length}</p>
                  <span className="trend">Approved orders</span>
                </div>
                <div className="kpi">
                  <p className="text-xs text-muted-foreground">Invoiced</p>
                  <p className="kpi-value">
                    {money(companyInvoices.reduce((s, i) => s + (Number(i.amount) || 0), 0))}
                  </p>
                  <span className="trend">{companyInvoices.length} documents</span>
                </div>
                <div className="kpi">
                  <p className="text-xs text-muted-foreground">Receivables open</p>
                  <p className="kpi-value">
                    {
                      companyInvoices.filter(
                        (i) => i.status !== "Paid" && (Number(i.remaining_amount) || 0) > 0,
                      ).length
                    }
                  </p>
                  <span className="trend">
                    Payables{" "}
                    {
                      dbPOs.filter(
                        (p) =>
                          (Number(p.received_quantity) || 0) > 0 && poPaymentRemaining(p) > 0,
                      ).length
                    }{" "}
                    open
                  </span>
                </div>
              </>
            )}
          </div>
          {!isSalesCollector && (tab === "All sections" || tab === "Overview") && (
            <p className="mb-4 text-xs text-muted-foreground">
              Money desk: record <strong className="text-foreground">Receivables</strong> (customer
              payments) and <strong className="text-foreground">Payables</strong> (supplier
              payments) here. Store PO / invoice PDFs in Documents.
            </p>
          )}

          {/* RECEIVABLES (CUSTOMER SALES INVOICES) */}
          {!isSalesCollector &&
            (tab === "Overview" ||
              (tab === "Payment collection" && accountsPaymentFilter !== "Payables")) && (
            <section className="panel mb-6">
              <div className="panel-head flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h2 className="panel-title flex items-center gap-2">
                    <IndianRupee className="size-4 text-emerald-600" />
                    Receivables (Customer Sales Invoices)
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Click an invoice to add or verify Full / Partial payment via Online (UTR) or Cash (Paid to whom).
                  </p>
                </div>
                <span className="text-xs font-semibold text-foreground">
                  Outstanding:{" "}
                  {money(
                    companyInvoices.reduce(
                      (s, i) => s + (Number(i.remaining_amount) || 0),
                      0,
                    ),
                  )}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border text-[11px] font-bold uppercase tracking-wider text-muted-foreground bg-muted/30">
                      <th className="py-2.5 px-4">Invoice #</th>
                      <th className="py-2.5 px-4">Customer</th>
                      <th className="py-2.5 px-4">Due Date</th>
                      <th className="py-2.5 px-4">Total</th>
                      <th className="py-2.5 px-4">Paid</th>
                      <th className="py-2.5 px-4">Remaining</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border text-xs">
                    {companyInvoices.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-8 text-center text-muted-foreground">
                          No sales invoices in Receivables yet.
                        </td>
                      </tr>
                    ) : (
                      companyInvoices.map((inv) => {
                        const rem = Number(inv.remaining_amount) || 0;
                        return (
                          <tr key={inv.id} className="hover:bg-muted/20">
                            <td className="py-2.5 px-4 font-mono font-semibold">{inv.id}</td>
                            <td className="py-2.5 px-4 font-medium">{inv.customer_name}</td>
                            <td className="py-2.5 px-4 text-muted-foreground">
                              {inv.due_date || "—"}
                            </td>
                            <td className="py-2.5 px-4 font-semibold">
                              {money(Number(inv.amount) || 0)}
                            </td>
                            <td className="py-2.5 px-4 text-emerald-600 font-medium">
                              {money(Number(inv.paid_amount) || 0)}
                            </td>
                            <td className="py-2.5 px-4 font-bold">
                              {money(rem)}
                            </td>
                            <td className="py-2.5 px-4">
                              <span className="status">{inv.status}</span>
                            </td>
                            <td className="py-2.5 px-4 text-right">
                              {rem > 0 && inv.status !== "Paid" ? (
                                <Button
                                  size="sm"
                                  className="h-7 px-2.5 text-[11px] bg-emerald-600 hover:bg-emerald-700 text-white"
                                  onClick={() => {
                                    setSelectedInvoiceForPayment(inv);
                                    setPaySettlement("full");
                                    setPayAmount(String(rem));
                                    setPayMethod("Online");
                                    setPayRef("");
                                    setPayPaidTo("");
                                    setPaymentModal(true);
                                  }}
                                >
                                  Add / Verify Payment
                                </Button>
                              ) : (
                                <span className="text-[11px] font-semibold text-emerald-600">
                                  Settled
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* PAYABLES (SUPPLIER POs & PURCHASE INVOICES) */}
          {!isSalesCollector &&
            (tab === "Payables" ||
              (tab === "Payment collection" && accountsPaymentFilter !== "Receivables")) && (
            <section className="panel mb-6">
              <div className="panel-head flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h2 className="panel-title flex items-center gap-2">
                    <IndianRupee className="size-4 text-amber-600" />
                    Payables (Supplier POs &amp; Purchase Invoices)
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Supplier POs appear immediately on creation. Record Full / Partial supplier payments via Online (UTR) or Cash (Paid to whom).
                  </p>
                </div>
                <span className="text-xs font-semibold text-foreground">
                  Total Payable:{" "}
                  {money(dbPOs.reduce((s, po) => s + poPaymentRemaining(po), 0))}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border text-[11px] font-bold uppercase tracking-wider text-muted-foreground bg-muted/30">
                      <th className="py-2.5 px-4">PO #</th>
                      <th className="py-2.5 px-4">Supplier</th>
                      <th className="py-2.5 px-4">Product</th>
                      <th className="py-2.5 px-4">Invoice Status</th>
                      <th className="py-2.5 px-4">Total</th>
                      <th className="py-2.5 px-4">Paid</th>
                      <th className="py-2.5 px-4">Remaining</th>
                      <th className="py-2.5 px-4">Payment</th>
                      <th className="py-2.5 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border text-xs">
                    {dbPOs.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-8 text-center text-muted-foreground">
                          No supplier payables yet.
                        </td>
                      </tr>
                    ) : (
                      dbPOs.map((po) => {
                        const rem = poPaymentRemaining(po);
                        const payStat = poPaymentStatus(po);
                        const invoiceReceived =
                          po.status === "Received" || Number(po.received_quantity || 0) > 0;
                        return (
                          <tr key={po.id} className="hover:bg-muted/20">
                            <td className="py-2.5 px-4 font-mono font-semibold">{po.id}</td>
                            <td className="py-2.5 px-4 font-medium">{po.supplier_name}</td>
                            <td className="py-2.5 px-4">{po.product_name}</td>
                            <td className="py-2.5 px-4">
                              <span className="status">
                                {invoiceReceived
                                  ? `Invoice ${parsePoNotes(po.notes).invoiceNumber || "received"}`
                                  : "Awaiting Invoice"}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 font-semibold">
                              {money(Number(po.total_amount) || 0)}
                            </td>
                            <td className="py-2.5 px-4 text-emerald-600 font-medium">
                              {money(Number(po.paid_amount) || 0)}
                            </td>
                            <td className="py-2.5 px-4 font-bold">{money(rem)}</td>
                            <td className="py-2.5 px-4">
                              <span className="status">{payStat}</span>
                            </td>
                            <td className="py-2.5 px-4 text-right">
                              {rem > 0 ? (
                                <Button
                                  size="sm"
                                  className="h-7 px-2.5 text-[11px]"
                                  onClick={() => setSupplierPayPo(po)}
                                >
                                  Record Payment
                                </Button>
                              ) : (
                                <span className="text-[11px] font-semibold text-emerald-600">
                                  Settled
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* SECTION 1: READY TO INVOICE */}
          {canGenerateInvoices &&
            (tab === "All sections" || tab === "Ready to invoice") && (
            <section className="panel mb-6">
              <div className="panel-head flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h2 className="panel-title flex items-center gap-2">
                    <Clock className="size-4 text-primary" />
                    Ready to invoice
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Owner approved · manufacturer ready anytime · own vehicle only after truck +
                    driver assigned
                  </p>
                </div>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 self-start sm:self-auto">
                  {filteredReadyOrders.length} approved orders
                </span>
              </div>

              {/* Filter bar: Search order, customer, company | All credit */}
              <div className="p-4 border-b border-border bg-muted/20 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <div className="relative flex-1">
                  <Search className="size-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Search order, customer, company"
                    value={readyToInvoiceSearch}
                    onChange={(e) => setReadyToInvoiceSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-border bg-background focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
                <div className="w-full sm:w-44">
                  <select
                    value={readyToInvoiceCreditFilter}
                    onChange={(e) => setReadyToInvoiceCreditFilter(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-border bg-background focus:outline-none focus:ring-1 focus:ring-primary font-medium"
                  >
                    <option value="All credit">All credit</option>
                    <option value="Within limit">Within limit</option>
                    <option value="Near limit">Near limit</option>
                    <option value="Limit breached">Limit breached</option>
                  </select>
                </div>
              </div>

              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>COMPANY</th>
                      <th>ORDER</th>
                      <th>CUSTOMER</th>
                      <th>DELIVERY</th>
                      <th>EST. TOTAL</th>
                      <th>CREDIT</th>
                      <th>ACTION</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredReadyOrders.map((o) => {
                      const comp = companies.find((c) => c.id === o.company_id);
                      const cust = dbCustomers.find(
                        (c) =>
                          c.name?.toLowerCase().trim() === o.customer_name?.toLowerCase().trim() ||
                          c.id === o.customer_id,
                      );
                      const custLimit = Number(cust?.credit_limit) || 500000;
                      const custInvoices = dbInvoices.filter(
                        (i) =>
                          (cust?.name &&
                            i.customer_name?.toLowerCase().trim() ===
                              cust.name.toLowerCase().trim()) ||
                          (cust?.id && i.customer_id === cust.id),
                      );
                      const outstanding = custInvoices.reduce(
                        (s, i) => s + (Number(i.remaining_amount) || 0),
                        0,
                      );
                      let creditBadgeClass = "success";
                      let creditText = "Within limit";
                      if (outstanding > custLimit) {
                        creditBadgeClass = "destructive";
                        creditText = "Limit breached";
                      } else if (custLimit > 0 && outstanding >= custLimit * 0.8) {
                        creditBadgeClass = "warning";
                        creditText = "Near limit";
                      }

                      const del = dbDeliveries.find((d) => d.order_id === o.id);

                      return (
                        <tr key={o.id}>
                          <td>
                            <span className="font-semibold text-xs text-foreground">
                              {comp?.short || o.company_id}
                            </span>
                          </td>
                          <td>
                            <span className="font-mono text-xs font-bold text-foreground">
                              #{o.id}
                            </span>
                          </td>
                          <td>
                            <p className="font-semibold text-xs text-foreground">
                              {o.customer_name}
                            </p>
                            <p className="text-[10px] text-muted-foreground">
                              {o.items_summary || "Commercial supplies"}
                            </p>
                          </td>
                          <td>
                            <p className="text-xs font-medium text-foreground">
                              {del?.vehicle_number
                                ? `Vehicle: ${del.vehicle_number}`
                                : o.destination_city || o.delivery_address || "Ready for dispatch"}
                            </p>
                            <p className="text-[10px] text-muted-foreground">
                              {del?.driver_name
                                ? `Driver: ${del.driver_name}`
                                : "Confirmed / Approved"}
                            </p>
                          </td>
                          <td className="font-semibold text-xs text-foreground">
                            {money(o.total_amount)}
                          </td>
                          <td>
                            <span className={`status ${creditBadgeClass}`}>{creditText}</span>
                          </td>
                          <td>
                            <Button
                              size="sm"
                              className="h-7 text-xs font-semibold gap-1.5 cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
                              onClick={() => handleOpenRaiseInvoiceModal(o)}
                            >
                              <FileCheck2 className="size-3.5" />
                              Raise invoice
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {filteredReadyOrders.length === 0 && (
                  <div className="p-8 text-center text-muted-foreground">
                    <p className="font-medium text-sm">
                      No orders waiting to bill. Owner must confirm price, then Supervisor must
                      confirm or add the vehicle.
                    </p>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* SECTION 2: DISPATCH INBOX */}
          {canGenerateInvoices && (tab === "All sections" || tab === "Dispatch & invoices") && (
            <section className="panel mb-6">
              <div className="panel-head flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h2 className="panel-title flex items-center gap-2">
                    <Truck className="size-4 text-primary" />
                    Dispatch inbox
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Operational status only — Accounts does not assign vehicles
                  </p>
                </div>
                <span className="text-xs text-muted-foreground">
                  {companyDeliveries.length} loads visible
                </span>
              </div>

              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>CUSTOMER</th>
                      <th>PRODUCT</th>
                      <th>QTY</th>
                      <th>STAGE</th>
                      <th>VEHICLE / LR</th>
                      <th>BILLING</th>
                    </tr>
                  </thead>
                  <tbody>
                    {companyDeliveries.map((d) => {
                      const relatedOrder = dbOrders.find((o) => o.id === d.order_id);
                      const invoice = dbInvoices.find(
                        (i) =>
                          i.order_id === d.order_id ||
                          i.id === `INV-${d.order_id.replace("ORD-", "")}`,
                      );

                      return (
                        <tr key={d.id}>
                          <td>
                            <p className="font-semibold text-xs text-foreground">
                              {d.customer_name}
                            </p>
                            <p className="text-[10px] text-muted-foreground font-mono">
                              Order #{d.order_id}
                            </p>
                          </td>
                          <td className="text-xs">
                            {relatedOrder?.items_summary || "Commercial B2B Goods"}
                          </td>
                          <td className="text-xs font-semibold">
                            {Number(d.delivered_quantity) > 0
                              ? `${d.delivered_quantity} delivered · ${Number(d.remaining_quantity) || 0} pending`
                              : relatedOrder?.items_summary || `${relatedOrder?.items_count || 1} units`}
                          </td>
                          <td>
                            <span
                              className={`status ${
                                d.status === "Delivered"
                                  ? "success"
                                  : d.status === "Out for delivery"
                                    ? "info"
                                    : "warning"
                              }`}
                            >
                              {d.status}
                            </span>
                          </td>
                          <td>
                            <p className="text-xs font-medium text-foreground">
                              {d.vehicle_number || "Vehicle Assigned"}
                            </p>
                            <p className="text-[10px] text-muted-foreground">
                              {d.lr_number
                                ? `LR: ${d.lr_number}`
                                : d.driver_name
                                  ? `Driver: ${d.driver_name}`
                                  : "—"}
                            </p>
                          </td>
                          <td>
                            {invoice ? (
                              <span className="status success">Invoiced (#{invoice.id})</span>
                            ) : (
                              <span className="status warning">Pending invoice</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {companyDeliveries.length === 0 && (
                  <div className="p-8 text-center text-muted-foreground">
                    <p className="font-medium text-sm">
                      No dispatch loads yet. They appear here when supervisor / logistics books a
                      movement.
                    </p>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* SECTION 3: ISSUED INVOICES / RECEIVABLES / PAYMENTS DUE */}
          {(tab === "All sections" ||
            tab === "Issued invoices" ||
            tab === "Receivables" ||
            tab === "Dispatch & invoices" ||
            tab === "Payments due") && (
            <section className="panel mb-6">
              <div className="panel-head flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h2 className="panel-title flex items-center gap-2">
                    <FileCheck2 className="size-4 text-primary" />
                    {tab === "Payments due"
                      ? "Payments due"
                      : tab === "Receivables"
                        ? "Receivables"
                        : "Issued invoices"}
                  </h2>
                </div>
                <p className="text-sm text-muted-foreground">
                  {tab === "Payments due"
                    ? "Tap a bill → enter amount collected → Save."
                    : tab === "Receivables"
                      ? "Customer bills with outstanding balance — record receivable payments here."
                      : "Invoice ↔ sales order ↔ dispatch. Filters stay on this company."}
                </p>
              </div>

              {/* Filter bar matching reference UI */}
              <div className="accounts-invoice-filters p-4 border-b border-border bg-muted/20 flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-0 basis-full sm:basis-auto sm:min-w-[200px]">
                  <Search className="size-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Search invoice or customer"
                    value={invoiceSearch}
                    onChange={(e) => setInvoiceSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-border bg-background focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>

                <div className="min-w-0 flex-1 sm:w-36 sm:flex-none">
                  <select
                    value={invoiceStatusFilter}
                    onChange={(e) => setInvoiceStatusFilter(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-border bg-background focus:outline-none focus:ring-1 focus:ring-primary font-medium cursor-pointer"
                  >
                    <option value="All statuses">All statuses</option>
                    <option value="Unpaid">Unpaid</option>
                    <option value="Partially paid">Partially paid</option>
                    <option value="Paid">Paid</option>
                    <option value="Overdue">Overdue</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </div>

                <div className="min-w-0 flex-1 sm:w-36 sm:flex-none">
                  <select
                    value={invoiceDateFilter}
                    onChange={(e) => setInvoiceDateFilter(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-border bg-background focus:outline-none focus:ring-1 focus:ring-primary font-medium cursor-pointer"
                  >
                    <option value="All dates">All dates</option>
                    <option value="Today">Today</option>
                    <option value="This week">This week</option>
                    <option value="This month">This month</option>
                    <option value="Last 30 days">Last 30 days</option>
                  </select>
                </div>

                <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer select-none px-2.5 py-1.5 rounded-lg border border-border bg-background hover:bg-muted/50 w-full sm:w-auto">
                  <input
                    type="checkbox"
                    checked={invoiceOverdueOnly}
                    onChange={(e) => setInvoiceOverdueOnly(e.target.checked)}
                    className="rounded border-border text-primary focus:ring-primary size-3.5 cursor-pointer"
                  />
                  <span className="font-medium">Overdue only</span>
                </label>
              </div>

              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>INVOICE</th>
                      <th>CUSTOMER</th>
                      <th>SO / DISPATCH</th>
                      <th>DATE</th>
                      <th>DUE</th>
                      <th>TOTAL</th>
                      <th>OUTSTANDING</th>
                      <th>STATUS</th>
                      <th>ACTION</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredIssuedInvoices.map((inv) => {
                      const today = new Date().toISOString().split("T")[0] || "";
                      const isOverdue =
                        inv.due_date && inv.due_date < today && Number(inv.remaining_amount) > 0;
                      const delivery = dbDeliveries.find((d) => d.order_id === inv.order_id);

                      return (
                        <tr key={inv.id}>
                          <td className="font-mono text-xs font-bold text-foreground">#{inv.id}</td>
                          <td>
                            <p className="font-semibold text-xs text-foreground">
                              {inv.customer_name}
                            </p>
                            <p className="text-[10px] text-muted-foreground">
                              {companies.find((c) => c.id === inv.company_id)?.short}
                            </p>
                          </td>
                          <td>
                            <p className="text-xs font-mono font-medium text-foreground">
                              {inv.order_id || "—"}
                            </p>
                            <p className="text-[10px] text-muted-foreground">
                              {delivery?.vehicle_number
                                ? `Veh: ${delivery.vehicle_number}`
                                : "Dispatch linked"}
                            </p>
                          </td>
                          <td className="text-xs text-muted-foreground">
                            {inv.created_at
                              ? new Date(inv.created_at).toLocaleDateString()
                              : "Today"}
                          </td>
                          <td className="text-xs">
                            <span
                              className={
                                isOverdue
                                  ? "text-destructive font-bold"
                                  : "text-foreground font-medium"
                              }
                            >
                              {inv.due_date || "—"}
                            </span>
                            {isOverdue && (
                              <span className="block text-[9px] text-destructive font-semibold">
                                Overdue
                              </span>
                            )}
                          </td>
                          <td className="font-semibold text-xs text-foreground">
                            {money(inv.amount)}
                          </td>
                          <td className="font-semibold text-xs text-warning">
                            {money(inv.remaining_amount)}
                          </td>
                          <td>
                            <span
                              className={`status ${
                                inv.status === "Paid"
                                  ? "success"
                                  : isOverdue || inv.status === "Overdue"
                                    ? "destructive"
                                    : inv.status === "Partially Paid"
                                      ? "info"
                                      : "warning"
                              }`}
                            >
                              {isOverdue && inv.status !== "Paid" ? "Overdue" : inv.status}
                            </span>
                          </td>
                          <td>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 px-2 text-xs flex items-center gap-1 text-muted-foreground hover:text-foreground cursor-pointer"
                                title="View Invoice"
                                onClick={() => {
                                  setViewingInvoice(inv);
                                  const ord = dbOrders.find((o) => o.id === inv.order_id);
                                  setViewingOrder(ord || null);
                                  setInvoiceViewModal(true);
                                }}
                              >
                                <Eye className="size-3.5" />
                                <span className="hidden sm:inline">View</span>
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 text-xs flex items-center gap-1 font-medium border-border hover:bg-muted cursor-pointer"
                                title="Download GST Tax Invoice"
                                onClick={() => handleDownloadInvoice(inv)}
                              >
                                <Download className="size-3.5 text-primary" />
                                <span>Download</span>
                              </Button>
                              {inv.status !== "Paid" &&
                                Number(inv.remaining_amount) > 0 &&
                                hasPermission("payments.record") && (
                                  <Button
                                    size="sm"
                                    className="h-7 px-2 text-xs bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                                    onClick={() => {
                                      setSelectedInvoiceForPayment(inv);
                                      setPayAmount(String(inv.remaining_amount));
                                      setPaymentModal(true);
                                    }}
                                  >
                                    Record Payment
                                  </Button>
                                )}
                              {isSuperAdmin && (
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="size-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                                  title="Delete Invoice (Super Admin)"
                                  onClick={() => {
                                    setDeleteTarget({
                                      type: "Invoice",
                                      id: inv.id,
                                      name: `#${inv.id} (${inv.customer_name})`,
                                      onDelete: async () => {
                                        await deleteInvoice(inv.id, currentUser?.name);
                                        setDbInvoices((prev) =>
                                          prev.filter((x) => x.id !== inv.id),
                                        );
                                      },
                                    });
                                  }}
                                >
                                  <Trash2 className="size-3.5" />
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {filteredIssuedInvoices.length === 0 && (
                  <div className="p-8 text-center text-muted-foreground">
                    <p className="font-medium text-sm">No invoices match these filters.</p>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* SECTION 4: PAYABLES (supplier payments) */}
          {!isSalesCollector &&
            (tab === "All sections" || tab === "Payables") && (
              <section className="panel mb-6">
                <div className="panel-head flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <h2 className="panel-title flex items-center gap-2">
                      <Scale className="size-4 text-primary" />
                      Payables
                    </h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Supplier balances after stock receive. Upload invoice PDFs in Documents;
                      record supplier payments here.
                    </p>
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 self-start sm:self-auto">
                    {
                      dbPOs.filter(
                        (p) =>
                          (Number(p.received_quantity) || 0) > 0 && poPaymentRemaining(p) > 0,
                      ).length
                    }{" "}
                    unpaid
                  </span>
                </div>
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>PO</th>
                        <th>SUPPLIER</th>
                        <th>PRODUCT</th>
                        <th>RECEIVED</th>
                        <th>TOTAL</th>
                        <th>PAID</th>
                        <th>PAYABLE LEFT</th>
                        <th>STATUS</th>
                        <th>ACTION</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dbPOs
                        .filter((p) => (Number(p.received_quantity) || 0) > 0)
                        .map((p) => {
                          const payRem = poPaymentRemaining(p);
                          const payStatus = poPaymentStatus(p);
                          const received = Number(p.received_quantity) || 0;
                          const canPay =
                            payRem > 0 &&
                            (hasPermission("purchases.receive") ||
                              hasPermission("payments.record") ||
                              isSuperAdmin);
                          return (
                            <tr key={p.id}>
                              <td className="font-mono text-xs font-bold">#{p.id}</td>
                              <td>
                                <p className="font-semibold text-xs">{p.supplier_name}</p>
                                <p className="text-[10px] text-muted-foreground">
                                  {companies.find((c) => c.id === p.company_id)?.short}
                                </p>
                              </td>
                              <td className="text-xs font-medium">{p.product_name}</td>
                              <td className="text-xs">
                                {received} / {p.quantity} {p.unit}
                              </td>
                              <td className="text-xs font-semibold">
                                {money(Number(p.total_amount) || 0)}
                              </td>
                              <td className="text-xs">
                                {money(Number(p.paid_amount) || 0)}
                              </td>
                              <td className="text-xs font-semibold text-warning">
                                {money(payRem)}
                              </td>
                              <td>
                                <span
                                  className={`status ${
                                    payStatus === "Fully paid"
                                      ? "success"
                                      : payStatus === "Partially paid"
                                        ? "warning"
                                        : "brand"
                                  }`}
                                >
                                  {payStatus}
                                </span>
                              </td>
                              <td>
                                {canPay ? (
                                  <Button
                                    size="sm"
                                    className="h-7 px-2 text-xs bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                                    onClick={() => setSupplierPayPo(p)}
                                  >
                                    Supplier payment
                                  </Button>
                                ) : (
                                  <span className="text-[10px] text-muted-foreground">—</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                  {dbPOs.filter((p) => (Number(p.received_quantity) || 0) > 0).length === 0 && (
                    <div className="p-8 text-center text-muted-foreground">
                      <p className="font-medium text-sm">No received POs yet.</p>
                      <p className="text-xs mt-1">
                        After stock is received (from Documents purchase invoice or Purchases →
                        Receive stock), supplier balances appear here.
                      </p>
                    </div>
                  )}
                </div>
              </section>
            )}

        </>
      ) : module === "credit" ? (
        <>
          {/* CREDIT CONTROL WORKSPACE */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="p-5 rounded-2xl border border-border bg-card shadow-2xs">
              <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                CUSTOMERS
              </div>
              <div className="text-3xl font-extrabold text-foreground mt-2">
                {creditPositions.length}
              </div>
            </div>
            <div className="p-5 rounded-2xl border border-border bg-card shadow-2xs">
              <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                LIMIT ALERTS
              </div>
              <div
                className={`text-3xl font-extrabold mt-2 ${
                  limitAlertsCount > 0
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-emerald-600 dark:text-emerald-400"
                }`}
              >
                {limitAlertsCount}
              </div>
            </div>
            <div className="p-5 rounded-2xl border border-border bg-card shadow-2xs">
              <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                NOTES POSTED
              </div>
              <div className="text-3xl font-extrabold text-foreground mt-2">
                {dbCreditNotes.length}
              </div>
            </div>
          </div>

          {/* SECTION 1: CREDIT POSITION */}
          <section className="panel mb-6">
            <div className="panel-head flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div>
                <h2 className="panel-title text-base font-bold">Credit position</h2>
              </div>
              <span className="text-xs text-muted-foreground">Projected exposure vs limit</span>
            </div>

            <div className="p-4 border-b border-border bg-muted/10 space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[240px]">
                  <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Search customer"
                    value={creditSearch}
                    onChange={(e) => setCreditSearch(e.target.value)}
                    className="w-full h-9 pl-9 pr-3 text-xs rounded-lg border border-border bg-card focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
                <select
                  value={creditStatusFilter}
                  onChange={(e) => setCreditStatusFilter(e.target.value)}
                  className="h-9 px-3 text-xs rounded-lg border border-border bg-card font-medium"
                >
                  <option value="all">All statuses</option>
                  <option value="within">Within limit</option>
                  <option value="near">Near limit</option>
                  <option value="breached">Limit breached</option>
                </select>
                <select
                  value={creditBalanceFilter}
                  onChange={(e) => setCreditBalanceFilter(e.target.value)}
                  className="h-9 px-3 text-xs rounded-lg border border-border bg-card font-medium"
                >
                  <option value="all">All balances</option>
                  <option value="outstanding">Has outstanding</option>
                  <option value="zero">Zero balance</option>
                </select>
              </div>
              <div className="text-xs text-muted-foreground font-medium">
                {filteredCreditPositions.length} customer(s)
              </div>
            </div>

            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>CUSTOMER</th>
                    <th>LIMIT</th>
                    <th>DAYS</th>
                    <th>OUTSTANDING</th>
                    <th>OVERDUE</th>
                    <th>HEADROOM</th>
                    <th>STATUS</th>
                    <th>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCreditPositions.map((p) => (
                    <tr key={p.customer.id || p.customer.name}>
                      <td>
                        <p className="font-bold text-foreground">{p.customer.name}</p>
                        <p className="text-[10px] text-muted-foreground">
                          {p.customer.contact_person || p.customer.phone || "Active Customer"}
                        </p>
                      </td>
                      <td className="font-semibold">{money(p.limit)}</td>
                      <td>{p.days}d</td>
                      <td
                        className={`font-semibold ${
                          p.outstanding > 0 ? "text-amber-600 dark:text-amber-400" : ""
                        }`}
                      >
                        {money(p.outstanding)}
                      </td>
                      <td
                        className={`font-semibold ${
                          p.overdue > 0 ? "text-destructive" : "text-muted-foreground"
                        }`}
                      >
                        {money(p.overdue)}
                      </td>
                      <td className="font-semibold text-emerald-600 dark:text-emerald-400">
                        {money(p.headroom)}
                      </td>
                      <td>
                        <span
                          className={`status ${
                            p.status === "Limit breached"
                              ? "danger"
                              : p.status === "Near limit"
                                ? "warning"
                                : "success"
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs font-semibold cursor-pointer"
                          onClick={() => {
                            setSelectedCreditCustomer(p.customer);
                            setEditCreditLimit(String(p.limit));
                            setEditCreditDays(String(p.days));
                            setEditCreditModal(true);
                          }}
                        >
                          Edit Limit
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filteredCreditPositions.length === 0 && (
                <div className="p-8 text-center text-muted-foreground">
                  <p className="text-sm font-medium">No credit positions yet.</p>
                </div>
              )}
            </div>
          </section>

          {/* SECTION 2: CREDIT / DEBIT NOTE */}
          <section className="panel mb-6">
            <div className="panel-head flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div>
                <h2 className="panel-title text-base font-bold">Credit / debit note</h2>
              </div>
              <span className="text-xs text-muted-foreground">
                Posted notes adjust outstanding. They do not change warehouse stock.
              </span>
            </div>

            <form
              onSubmit={handlePostCreditNote}
              className="p-4 border-b border-border bg-muted/10"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">
                    Invoice <span className="text-destructive">*</span>
                  </label>
                  <select
                    required
                    value={noteInvoiceId}
                    onChange={(e) => setNoteInvoiceId(e.target.value)}
                    className="w-full h-9 px-2 text-xs rounded-lg border border-border bg-card"
                  >
                    <option value="">Select</option>
                    {dbInvoices.map((inv) => (
                      <option key={inv.id} value={inv.id}>
                        #{inv.id} &bull; {inv.customer_name} ({money(inv.remaining_amount)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">
                    Type
                  </label>
                  <select
                    value={noteType}
                    onChange={(e) => setNoteType(e.target.value as "Credit note" | "Debit note")}
                    className="w-full h-9 px-2 text-xs rounded-lg border border-border bg-card font-medium"
                  >
                    <option value="Credit note">Credit note</option>
                    <option value="Debit note">Debit note</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">
                    Reason <span className="text-destructive">*</span>
                  </label>
                  <select
                    required
                    value={noteReason}
                    onChange={(e) => setNoteReason(e.target.value)}
                    className="w-full h-9 px-2 text-xs rounded-lg border border-border bg-card font-medium"
                  >
                    <option value="Returned goods">Returned goods</option>
                    <option value="Pricing discrepancy">Pricing discrepancy</option>
                    <option value="Quality rebate">Quality rebate</option>
                    <option value="Damaged in transit">Damaged in transit</option>
                    <option value="Correction">Correction</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">
                    Amount <span className="text-destructive">*</span>
                  </label>
                  <input
                    type="number"
                    step="any"
                    placeholder="₹ Amount"
                    value={noteAmount}
                    onChange={(e) => setNoteAmount(e.target.value)}
                    required
                    className="w-full h-9 px-3 text-xs rounded-lg border border-border bg-card focus:outline-none focus:ring-1 focus:ring-primary font-semibold"
                  />
                </div>

                <div>
                  <Button
                    type="submit"
                    disabled={postingNote}
                    className="w-full h-9 text-xs font-bold bg-[#1e4620] hover:bg-[#163618] text-white cursor-pointer"
                  >
                    {postingNote ? "Posting..." : "Post note"}
                  </Button>
                </div>
              </div>
            </form>

            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>TYPE</th>
                    <th>INVOICE</th>
                    <th>CUSTOMER</th>
                    <th>AMOUNT</th>
                    <th>REASON</th>
                    <th>STATUS</th>
                    <th>DATE</th>
                    <th>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {dbCreditNotes.map((note) => (
                    <tr key={note.id}>
                      <td>
                        <span
                          className={`status ${note.type === "Credit note" ? "success" : "brand"}`}
                        >
                          {note.type}
                        </span>
                      </td>
                      <td className="font-mono text-xs font-semibold">
                        {note.invoice_id ? `#${note.invoice_id}` : "Direct"}
                      </td>
                      <td className="font-semibold">{note.customer_name}</td>
                      <td className="font-bold text-foreground">{money(note.amount)}</td>
                      <td className="text-xs text-muted-foreground">{note.reason}</td>
                      <td>
                        <span className="status success">{note.status}</span>
                      </td>
                      <td className="text-xs text-muted-foreground">
                        {note.created_at ? note.created_at.split("T")[0] : "Today"}
                      </td>
                      <td>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="size-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                          title="Delete note (Super Admin)"
                          onClick={async () => {
                            await deleteCreditNote(note.id, currentUser?.name);
                            setDbCreditNotes((prev) => prev.filter((n) => n.id !== note.id));
                          }}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {dbCreditNotes.length === 0 && (
                <div className="p-8 text-center text-muted-foreground">
                  <p className="text-sm font-medium">No credit or debit notes yet.</p>
                </div>
              )}
            </div>
          </section>

          {/* SECTION 3: DEAL COST SHEET */}
          <section className="panel mb-6">
            <div className="panel-head flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div>
                <h2 className="panel-title text-base font-bold">Deal cost</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Link a purchase order and sales order. Prices and quantities fill automatically;
                  enter transport, labor, and miscellaneous charges. Goods cost uses sold qty.
                </p>
              </div>
            </div>

            <form
              onSubmit={handleSaveDealCost}
              className="p-4 border-b border-border bg-muted/10 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">
                    Purchase order <span className="text-destructive">*</span>
                  </label>
                  <select
                    required
                    value={dealPoId}
                    onChange={(e) => setDealPoId(e.target.value)}
                    className="w-full h-9 px-2 text-xs rounded-lg border border-border bg-card"
                  >
                    <option value="">Select PO / inbound</option>
                    {dbPOs.map((p) => (
                      <option key={p.id} value={p.id}>
                        #{p.id} · {p.product_name} · {p.quantity} {p.unit} @ {money(p.unit_price)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">
                    Sales order <span className="text-destructive">*</span>
                  </label>
                  <select
                    required
                    value={dealOrderId}
                    onChange={(e) => setDealOrderId(e.target.value)}
                    className="w-full h-9 px-2 text-xs rounded-lg border border-border bg-card"
                  >
                    <option value="">Select sales order</option>
                    {dbOrders.map((o) => (
                      <option key={o.id} value={o.id}>
                        #{o.id} · {o.customer_name}
                        {o.items_summary ? ` · ${o.items_summary}` : ""}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-lg border border-border bg-card p-3">
                  <p className="text-[10px] font-bold uppercase text-muted-foreground">
                    Purchase price
                  </p>
                  <p className="mt-1 text-sm font-bold">
                    {dealSelectedPo ? money(dealSelectedPo.unit_price) : "—"}
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-card p-3">
                  <p className="text-[10px] font-bold uppercase text-muted-foreground">
                    PO quantity
                  </p>
                  <p className="mt-1 text-sm font-bold">
                    {dealSelectedPo
                      ? `${dealSelectedPo.quantity} ${dealSelectedPo.unit}`
                      : "—"}
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-card p-3">
                  <p className="text-[10px] font-bold uppercase text-muted-foreground">
                    Sales price
                  </p>
                  <p className="mt-1 text-sm font-bold">
                    {dealSelectedOrder ? money(dealSalesPrefill.unitPrice) : "—"}
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-card p-3">
                  <p className="text-[10px] font-bold uppercase text-muted-foreground">
                    Sales quantity
                  </p>
                  <p className="mt-1 text-sm font-bold">
                    {dealSelectedOrder ? dealSalesPrefill.quantity : "—"}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-[11px] font-bold text-foreground mb-2">
                  Purchase charges (owner)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="drawer-field !gap-1">
                    Transportation
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={dealBuyTransport}
                      onChange={(e) => setDealBuyTransport(e.target.value)}
                      placeholder="0"
                    />
                  </label>
                  <label className="drawer-field !gap-1">
                    Labor / handling
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={dealBuyLabor}
                      onChange={(e) => setDealBuyLabor(e.target.value)}
                      placeholder="0"
                    />
                  </label>
                  <label className="drawer-field !gap-1">
                    Miscellaneous
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={dealBuyMisc}
                      onChange={(e) => setDealBuyMisc(e.target.value)}
                      placeholder="0"
                    />
                  </label>
                </div>
              </div>

              <div>
                <p className="text-[11px] font-bold text-foreground mb-2">Sales charges (owner)</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="drawer-field !gap-1">
                    Handling
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={dealSellHandling}
                      onChange={(e) => setDealSellHandling(e.target.value)}
                      placeholder="0"
                    />
                  </label>
                  <label className="drawer-field !gap-1">
                    Miscellaneous
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={dealSellMisc}
                      onChange={(e) => setDealSellMisc(e.target.value)}
                      placeholder="0"
                    />
                  </label>
                  <label className="drawer-field !gap-1">
                    Transportation
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={dealSellTransport}
                      onChange={(e) => setDealSellTransport(e.target.value)}
                      placeholder="0"
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-lg border border-border bg-card p-3">
                  <p className="text-[10px] font-bold uppercase text-muted-foreground">Buy total</p>
                  <p className="mt-1 text-lg font-extrabold">{money(dealLiveTotals.buyTotal)}</p>
                  <p className="text-[10px] text-muted-foreground">
                    Goods {money(dealLiveTotals.buyGoods)} (price × sold qty)
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-card p-3">
                  <p className="text-[10px] font-bold uppercase text-muted-foreground">
                    Sell total
                  </p>
                  <p className="mt-1 text-lg font-extrabold">{money(dealLiveTotals.sellTotal)}</p>
                  <p className="text-[10px] text-muted-foreground">
                    Goods {money(dealLiveTotals.sellGoods)}
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-card p-3">
                  <p className="text-[10px] font-bold uppercase text-muted-foreground">Margin</p>
                  <p
                    className={`mt-1 text-lg font-extrabold ${
                      dealLiveTotals.margin >= 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-destructive"
                    }`}
                  >
                    {money(dealLiveTotals.margin)}
                  </p>
                </div>
              </div>

              <Button
                type="submit"
                disabled={savingDealCost || !dealPoId || !dealOrderId}
                className="h-9 text-xs font-semibold"
              >
                {savingDealCost ? "Saving…" : "Save deal cost"}
              </Button>
            </form>

            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>PURCHASE ORDER</th>
                    <th>SALES ORDER</th>
                    <th>SOLD QTY</th>
                    <th>BUY TOTAL</th>
                    <th>SELL TOTAL</th>
                    <th>MARGIN</th>
                    <th>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {dbDealCosts.map((entry) => (
                    <tr key={entry.id}>
                      <td className="font-mono text-xs font-semibold">{entry.id}</td>
                      <td className="font-mono text-xs">#{entry.purchase_order_id}</td>
                      <td className="font-mono text-xs">#{entry.order_id}</td>
                      <td>{entry.sales_quantity}</td>
                      <td className="font-semibold">{money(entry.buy_total)}</td>
                      <td className="font-semibold">{money(entry.sell_total)}</td>
                      <td
                        className={`font-bold ${
                          entry.margin >= 0
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-destructive"
                        }`}
                      >
                        {money(entry.margin)}
                      </td>
                      <td>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="size-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                          title="Delete deal cost"
                          onClick={async () => {
                            await deleteDealCostEntry(entry.id, currentUser?.name);
                            setDbDealCosts((prev) => prev.filter((e) => e.id !== entry.id));
                          }}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {dbDealCosts.length === 0 && (
                <div className="p-8 text-center text-muted-foreground">
                  <p className="text-sm font-medium">No deal cost entries yet.</p>
                </div>
              )}
            </div>
          </section>
        </>
      ) : module === "analytics" ? (
        isSupervisor ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <p className="text-xs text-muted-foreground">
                Operational &amp; inventory reports across your workspace.
              </p>
              <Button
                size="sm"
                variant="outline"
                className="h-8 gap-1.5 text-xs font-semibold"
                onClick={() => {
                  const rows = [
                    ["SKU", "Product", "Company", "On Hand", "Unit", "Reorder Level", "Selling Price"],
                    ...dbProducts.map((p) => [
                      p.sku,
                      p.name,
                      companies.find((c) => c.id === p.company_id)?.name || p.company_id,
                      String(p.on_hand),
                      p.unit,
                      String(p.reorder_level ?? 0),
                      String(p.unit_price ?? 0),
                    ]),
                  ];
                  const csv = rows
                    .map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","))
                    .join("\n");
                  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `inventory-report-${new Date().toISOString().slice(0, 10)}.csv`;
                  a.click();
                  URL.revokeObjectURL(url);
                  toast.success("Inventory report downloaded");
                }}
              >
                <BarChart3 className="size-3.5" />
                Reports (Export Inventory CSV)
              </Button>
            </div>
            <div className="kpi-grid">
              {analyticsKpis.map((k) => (
                <div className="kpi" key={k.n}>
                  <p className="text-xs text-muted-foreground">{k.n}</p>
                  <p className="kpi-value">{k.v}</p>
                  <span className="trend break-words">{k.sub}</span>
                </div>
              ))}
            </div>

            {(tab === "Floor overview" || tab === "Overview" || tab === "Orders") && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <OrderStatusPieChart orders={dbOrders} />
                  <section className="panel">
                    <div className="panel-head">
                      <div>
                        <h2 className="panel-title">Order pipeline</h2>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          Open orders by status — no amounts
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 text-xs"
                        onClick={() => navigate({ to: "/orders" })}
                      >
                        Open orders
                      </Button>
                    </div>
                    <div className="divide-y divide-border">
                      {dbOrders
                        .filter((o) => !["Delivered", "Rejected"].includes(o.status))
                        .slice(0, 8)
                        .map((o) => (
                          <div
                            key={o.id}
                            className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-[23px] py-3"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-semibold truncate">{o.customer_name}</p>
                              <p className="text-[11px] text-muted-foreground truncate">
                                #{o.id}
                                {o.items_summary ? ` · ${o.items_summary}` : ""}
                              </p>
                            </div>
                            <span
                              className={`status shrink-0 ${
                                o.status === "Pending approval" || o.status === "Procuring"
                                  ? "warning"
                                  : "brand"
                              }`}
                            >
                              {o.status}
                            </span>
                          </div>
                        ))}
                      {dbOrders.filter((o) => !["Delivered", "Rejected"].includes(o.status))
                        .length === 0 && (
                        <p className="px-4 sm:px-[23px] py-8 text-sm text-muted-foreground">
                          No open orders in the pipeline.
                        </p>
                      )}
                    </div>
                  </section>
                </div>
              </div>
            )}

            {(tab === "Floor overview" || tab === "Inventory") && (
              <section className="panel mt-5">
                <div className="panel-head">
                  <div>
                    <h2 className="panel-title">Stock pressure</h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Available vs reorder — going out of stock first
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() => navigate({ to: "/inventory" })}
                  >
                    Open inventory
                  </Button>
                </div>
                <div className="divide-y divide-border">
                  {dbProducts
                    .map((p) => {
                      const outbound = outboundOrderedQuantity(dbOrders, p);
                      const available = availableFromStock(Number(p.on_hand) || 0, outbound);
                      return { product: p, available, outbound };
                    })
                    .filter(
                      ({ product, available }) =>
                        available <= Number(product.reorder_level || 0),
                    )
                    .sort((a, b) => a.available - b.available)
                    .slice(0, tab === "Inventory" ? 20 : 8)
                    .map(({ product, available }) => (
                      <div
                        key={product.id || product.code}
                        className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-[23px] py-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold truncate">{product.name}</p>
                          <p className="text-[11px] text-muted-foreground truncate">
                            {product.code ? `${product.code} · ` : ""}
                            Reorder at {product.reorder_level} {product.unit}
                          </p>
                        </div>
                        <span className="status warning shrink-0">
                          {available <= 0 ? "Out of stock" : `${available} left`}
                        </span>
                      </div>
                    ))}
                  {dbProducts.filter((p) => {
                    const outbound = outboundOrderedQuantity(dbOrders, p);
                    return (
                      availableFromStock(Number(p.on_hand) || 0, outbound) <=
                      Number(p.reorder_level || 0)
                    );
                  }).length === 0 && (
                    <p className="px-4 sm:px-[23px] py-8 text-sm text-muted-foreground">
                      All tracked SKUs are above reorder level.
                    </p>
                  )}
                </div>
              </section>
            )}

            {(tab === "Floor overview" || tab === "Logistics") && (
              <section className="panel mt-5">
                <div className="panel-head">
                  <div>
                    <h2 className="panel-title">Out for delivery</h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Who has the load and where it is going
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() => navigate({ to: "/logistics" })}
                  >
                    Open logistics
                  </Button>
                </div>
                <div className="divide-y divide-border">
                  {dbDeliveries
                    .filter((d) => d.status === "Out for delivery")
                    .slice(0, tab === "Logistics" ? 20 : 8)
                    .map((d) => {
                      const order = dbOrders.find((o) => o.id === d.order_id);
                      const destination =
                        order?.delivery_address ||
                        order?.destination_city ||
                        "Destination not set";
                      return (
                        <div
                          key={d.id || d.order_id}
                          className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-[23px] py-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold truncate">
                              {order?.customer_name || "Customer"} · #{d.order_id}
                            </p>
                            <p className="text-[11px] text-muted-foreground truncate">
                              {d.driver_name || "—"}
                              {d.vehicle_number ? ` · ${d.vehicle_number}` : ""} · {destination}
                            </p>
                          </div>
                          <span className="status brand shrink-0">Out for delivery</span>
                        </div>
                      );
                    })}
                  {dbDeliveries.filter((d) => d.status === "Out for delivery").length === 0 && (
                    <p className="px-4 sm:px-[23px] py-8 text-sm text-muted-foreground">
                      Nothing out for delivery right now.
                    </p>
                  )}
                </div>
              </section>
            )}
          </>
        ) : (
        <>
          {/* Tab-specific executive KPIs (inventory / funnel / revenue) */}
          <div className="kpi-grid">
            {analyticsKpis.map((k) => (
              <div className="kpi" key={k.n}>
                <p className="text-xs text-muted-foreground">{k.n}</p>
                <p className="kpi-value">{k.v}</p>
                <span className="trend break-words">{k.sub}</span>
              </div>
            ))}
          </div>

          {tab === "Receivables & payables" ||
          (isAccounts && (tab === "Overview" || tab === "Revenue Trends")) ? (
            <div className="space-y-6">
              <section className="panel">
                <div className="panel-head">
                  <div>
                    <h2 className="panel-title">Money desk</h2>
                    <span className="text-xs text-muted-foreground">
                      Receivables and payables — no total revenue roll-up
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 px-4 sm:px-[23px] pb-5">
                  <div className="rounded-xl border border-border bg-muted/20 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Receivables
                    </p>
                    <p className="mt-1 text-2xl font-semibold tabular-nums">
                      {money(totalOutstanding)}
                    </p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {
                        dbInvoices.filter(
                          (i) => i.status !== "Paid" && (Number(i.remaining_amount) || 0) > 0,
                        ).length
                      }{" "}
                      open invoices
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-muted/20 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Payables
                    </p>
                    <p className="mt-1 text-2xl font-semibold tabular-nums">
                      {money(
                        dbPOs
                          .filter((p) => !["Rejected", "Received"].includes(p.status))
                          .reduce((s, p) => s + (Number(p.total_amount) || 0), 0),
                      )}
                    </p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {
                        dbPOs.filter((p) => !["Rejected", "Received"].includes(p.status)).length
                      }{" "}
                      open purchase orders
                    </p>
                  </div>
                </div>
              </section>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs font-semibold"
                  onClick={() => navigate({ to: "/accounts" })}
                >
                  Open invoices & collections
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs font-semibold"
                  onClick={() => navigate({ to: "/purchases" })}
                >
                  Open purchases / payables
                </Button>
              </div>
            </div>
          ) : tab === "Revenue Trends" || tab === "Overview" ? (
            <div className="space-y-6">
              <section className="panel">
                <div className="panel-head flex items-center justify-between">
                  <div>
                    <h2 className="panel-title">Revenue Trajectory & Sales Forecast</h2>
                    <span className="text-xs text-muted-foreground">
                      Monthly aggregate realized revenue
                    </span>
                  </div>
                </div>
                <RevenueChart totalRevenue={totalCollectedRevenue} />
              </section>

              {/* Bar Graph: Multi-Company Comparison */}
              <CompanyComparisonBarChart
                orders={dbOrders}
                invoices={dbInvoices}
                customers={dbCustomers}
              />

              {/* Pie Charts: Revenue Share & Order Lifecycle */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <CompanyRevenuePieChart orders={dbOrders} invoices={dbInvoices} />
                <OrderStatusPieChart orders={dbOrders} />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl border border-border bg-card">
                  <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">
                    Average Deal Size
                  </p>
                  <p className="text-xl font-bold mt-1 text-foreground">
                    {dbOrders.length > 0
                      ? money(
                          Math.round(
                            dbOrders.reduce((s, o) => s + (Number(o.total_amount) || 0), 0) /
                              dbOrders.length,
                          ),
                        )
                      : canViewAmounts
                        ? "₹0"
                        : "—"}
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">Per approved order</p>
                </div>
                <div className="p-4 rounded-xl border border-border bg-card">
                  <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">
                    Logistics Fulfillment
                  </p>
                  <p className="text-xl font-bold mt-1 text-emerald-600 dark:text-emerald-400">
                    {dbOrders.length > 0
                      ? `${Math.round((dbOrders.filter((o) => ["Delivered", "Out for delivery"].includes(o.status)).length / dbOrders.length) * 100)}%`
                      : "100%"}
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">Order fulfillment rate</p>
                </div>
                <div className="p-4 rounded-xl border border-border bg-card">
                  <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">
                    Field Visit Traction
                  </p>
                  <p className="text-xl font-bold mt-1 text-foreground">
                    {visibleFieldVisits.length}
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Total customer meetings
                  </p>
                </div>
              </div>
            </div>
          ) : isSuperAdmin && tab === "Company Comparison" ? (
            <div className="space-y-6">
              {/* Bar Graph & Visual Comparison */}
              <CompanyComparisonBarChart
                orders={dbOrders}
                invoices={dbInvoices}
                customers={dbCustomers}
              />

              {/* Pie Charts */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <CompanyRevenuePieChart orders={dbOrders} invoices={dbInvoices} />
                <OrderStatusPieChart orders={dbOrders} />
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-sm">Subsidiary Corporate Cards</h3>
                  <span className="text-xs text-muted-foreground">4 entities tracked</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {companies.map((c) => {
                    const companyOrders = dbOrders.filter((o) => o.company_id === c.id);
                    const companyRev = companyOrders.reduce(
                      (s, o) => s + (Number(o.total_amount) || 0),
                      0,
                    );
                    const companyCusts = dbCustomers.filter((cu) => cu.company_id === c.id);
                    return (
                      <div
                        key={c.id}
                        className="p-5 rounded-xl border border-border bg-card shadow-sm space-y-4"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <CompanyLogo id={c.id} />
                            <div>
                              <h4 className="font-bold text-sm text-foreground">{c.name}</h4>
                              <p className="text-xs text-muted-foreground">
                                {c.short} · GST {c.gstin}
                              </p>
                            </div>
                          </div>
                          <span className="status success">Active</span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border/60 text-center">
                          <div>
                            <p className="text-[10px] text-muted-foreground uppercase font-bold">
                              Orders
                            </p>
                            <p className="text-base font-extrabold text-foreground mt-0.5">
                              {companyOrders.length}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] text-muted-foreground uppercase font-bold">
                              Gross Sales
                            </p>
                            <p className="text-base font-extrabold text-foreground mt-0.5">
                              {money(companyRev)}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] text-muted-foreground uppercase font-bold">
                              Customers
                            </p>
                            <p className="text-base font-extrabold text-foreground mt-0.5">
                              {companyCusts.length}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : isSuperAdmin && tab === "Product Performance" ? (
            <div className="space-y-6">
              <ProductCategoryCharts products={dbProducts} />
              <div className="panel">
                <div className="panel-head flex items-center justify-between">
                  <div>
                    <h3 className="panel-title">Product Catalog & Inventory Valuation</h3>
                    <span className="text-xs text-muted-foreground">
                      {dbProducts.length} registered products
                    </span>
                  </div>
                </div>
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>PRODUCT / SKU</th>
                        <th>CATEGORY</th>
                        <th>SELLING PRICE</th>
                        <th>WHOLESALE PRICE</th>
                        <th>ON HAND STOCK</th>
                        <th>EST. INVENTORY VALUE</th>
                        <th>STOCK STATUS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dbProducts.map((p) => {
                        const value = (p.on_hand || 0) * (p.unit_price || 0);
                        return (
                          <tr key={p.code}>
                            <td>
                              <p className="font-semibold">{p.name}</p>
                              <p className="text-[10px] text-muted-foreground font-mono">
                                {p.code}
                              </p>
                            </td>
                            <td>
                              <span className="text-xs px-2 py-0.5 rounded bg-muted/60">
                                {p.category}
                              </span>
                            </td>
                            <td className="font-semibold text-xs">
                              {money(p.unit_price)} / {p.unit}
                            </td>
                            <td className="font-semibold text-xs text-muted-foreground">
                              {money(p.wholesale_price || p.unit_price)} / {p.unit}
                            </td>
                            <td className="font-mono text-xs">
                              {p.on_hand} {p.unit}
                            </td>
                            <td className="font-semibold text-xs text-foreground">
                              {money(value)}
                            </td>
                            <td>
                              <span
                                className={`status ${p.on_hand <= (p.reorder_level || 0) ? "warning" : "success"}`}
                              >
                                {p.on_hand <= (p.reorder_level || 0) ? "Low Stock" : "Healthy"}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  {dbProducts.length === 0 && (
                    <p className="p-8 text-center text-muted-foreground">
                      No products in inventory.
                    </p>
                  )}
                </div>
              </div>
            </div>
          ) : isSuperAdmin ? (
            /* Conversion Funnel — Super Admin only */
            <div className="space-y-6">
              <ConversionFunnelBarChart
                leads={dbLeads}
                visits={visibleFieldVisits}
                orders={dbOrders}
                invoices={dbInvoices}
              />
              <div className="panel p-6 space-y-6">
                <div>
                  <h3 className="panel-title">Commercial Conversion Pipeline Funnel</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    End-to-end milestone progression from prospect inquiry to settled payment
                  </p>
                </div>
                <div className="space-y-3">
                  {[
                    {
                      stage: "1. Prospect Inquiries (Leads)",
                      count: dbLeads.length,
                      color: "bg-blue-500",
                      desc: "Leads captured in CRM",
                    },
                    {
                      stage: "2. Field Visits Conducted",
                      count: visibleFieldVisits.length,
                      color: "bg-indigo-500",
                      desc: "On-site customer visits",
                    },
                    {
                      stage: "3. Sales Orders Booked",
                      count: dbOrders.length,
                      color: "bg-purple-500",
                      desc: "Commercial orders registered",
                    },
                    {
                      stage: "4. Logistics Dispatched & Delivered",
                      count: dbOrders.filter((o) =>
                        ["Ready to dispatch", "Out for delivery", "Delivered"].includes(o.status),
                      ).length,
                      color: "bg-amber-500",
                      desc: "Delivered to customer",
                    },
                    {
                      stage: "5. Invoices Settled (Paid)",
                      count: dbInvoices.filter((i) => i.status === "Paid").length,
                      color: "bg-emerald-500",
                      desc: "Payment received & reconciled",
                    },
                  ].map((f) => (
                    <div
                      key={f.stage}
                      className="p-4 rounded-xl border border-border bg-card/60 flex items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3">
                        <span className={`size-3 rounded-full ${f.color}`} />
                        <div>
                          <h4 className="text-xs font-bold text-foreground">{f.stage}</h4>
                          <p className="text-[11px] text-muted-foreground">{f.desc}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="text-xl font-black text-foreground">{f.count}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
        </>
        )
      ) : module === "administration" ? (
        !isSuperAdmin ? (
          <TeamLogins />
        ) : (
        <>
          <p className="text-xs text-muted-foreground mb-4">
            Create Sales, Warehouse Manager, or Supervisor logins under Team logins. Warehouse
            Manager releases orders with a photo (Going for delivery). Fleet is optional.
          </p>

          <div className="kpi-grid mb-6">
            <div className="kpi">
              <p className="text-xs text-muted-foreground uppercase font-semibold">COMPANIES</p>
              <p className="kpi-value">{companies.length}</p>
              <span className="trend">Fixed 4 entities</span>
            </div>
            <div className="kpi">
              <p className="text-xs text-muted-foreground uppercase font-semibold">ACTIVE USERS</p>
              <p className="kpi-value">{activeUsersCount}</p>
              <span className="trend">RBAC authenticated</span>
            </div>
            <div className="kpi">
              <p className="text-xs text-muted-foreground uppercase font-semibold">FLEET TRUCKS</p>
              <p className="kpi-value">{dbVehicles.length}</p>
              <span className="trend">Optional — warehouse uses photo release</span>
            </div>
            <div className="kpi">
              <p className="text-xs text-muted-foreground uppercase font-semibold">AUDIT ENTRIES</p>
              <p className="kpi-value">—</p>
              <span className="trend">PostgreSQL immutable</span>
            </div>
          </div>

          {tab === "Companies" || tab === "Overview" ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-sm">Companies / firms</h3>
                <span className="text-xs text-muted-foreground">{companies.length} total</span>
              </div>
              <div className="space-y-3">
                {companies.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between p-4 rounded-xl border border-border bg-card shadow-sm hover:border-primary/40 transition-colors"
                  >
                    <div className="flex items-center gap-4">
                      <CompanyLogo id={c.id} />
                      <div>
                        <h4 className="text-sm font-bold text-foreground">{c.name}</h4>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {c.short} · GST {c.gstin} · {c.invPrefix}
                        </p>
                      </div>
                    </div>
                    <span className="status success">Active</span>
                  </div>
                ))}
              </div>
            </div>
          ) : tab === "Fleet" ? (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-foreground">
                    Fleet Management & Vehicle Availability
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Real-time status tracking across company godowns. Vehicles currently Dispatched
                    / On Delivery cannot be assigned to new orders.
                  </p>
                </div>
                {hasPermission("admin.manage") && (
                  <Button
                    size="sm"
                    onClick={openAddVehicleModal}
                    className="h-9 gap-1.5 text-xs font-bold cursor-pointer"
                  >
                    <Plus className="size-4" /> Add Vehicle
                  </Button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {dbVehicles.map((truck) => {
                  const isDispatched = truck.status === "Dispatched / On Delivery";
                  const isAvailable = truck.status === "Available / At Godown";
                  const isReturned = truck.status === "Returned to Godown";
                  const isBooked = truck.status === "Assigned / Booked";

                  let badgeStyle = "bg-emerald-500/15 text-emerald-600 border-emerald-500/30";
                  if (isDispatched)
                    badgeStyle = "bg-amber-500/15 text-amber-600 border-amber-500/30";
                  else if (isReturned)
                    badgeStyle = "bg-blue-500/15 text-blue-600 border-blue-500/30";
                  else if (isBooked)
                    badgeStyle = "bg-purple-500/15 text-purple-600 border-purple-500/30";

                  return (
                    <div
                      key={truck.id}
                      className="p-4 rounded-xl border border-border bg-card shadow-xs space-y-3 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-sm font-extrabold text-foreground">
                            {truck.plate_number}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${badgeStyle}`}
                          >
                            {truck.status}
                          </span>
                        </div>
                        <h4 className="text-sm font-bold text-foreground mt-1.5">
                          {truck.make_model}
                        </h4>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Capacity: {truck.capacity || "Commercial"} · Entity:{" "}
                          {companies.find((c) => c.id === truck.company_id)?.short || "All"}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-border flex items-center justify-between gap-2 flex-wrap">
                        {(isDispatched || isBooked) && currentUser?.role === "logistics" && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-[11px] font-semibold text-primary hover:bg-primary/10 border-primary/30 cursor-pointer"
                              onClick={() => handleMarkVehicleReturned(truck.plate_number)}
                            >
                              Mark Returned / Available
                            </Button>
                          )}
                        {hasPermission("admin.manage") && (
                          <div className="flex items-center gap-1.5 ml-auto">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                              onClick={() => openEditVehicleModal(truck)}
                              title="Edit Vehicle"
                            >
                              <Pencil className="size-3 mr-1" /> Edit
                            </Button>
                            {isSuperAdmin && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 px-2 text-xs text-destructive hover:bg-destructive/10 cursor-pointer"
                                onClick={() => handleDeleteVehicle(truck)}
                                title="Delete Vehicle (Super Admin)"
                              >
                                <Trash2 className="size-3 mr-1" /> Delete
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {dbVehicles.length === 0 && (
                <div className="p-8 text-center text-muted-foreground rounded-xl border border-dashed border-border">
                  <Truck className="size-8 mx-auto text-muted-foreground/40 mb-2" />
                  <p className="font-semibold text-sm">No vehicles in fleet yet.</p>
                  <p className="text-xs mt-1">
                    Super Admin can add vehicles using the button above.
                  </p>
                </div>
              )}
            </div>
          ) : tab === "Users" ? (
            <TeamLogins />
          ) : tab === "Roles" ? (
            <TeamLogins />
          ) : (
            <AuditLogsPanel companyId={company} />
          )}
          <p className="mt-6 text-xs text-muted-foreground">
            Each login keeps a fixed job role; the feature matrix only adjusts permissions.
          </p>
        </>
        )
      ) : module === "leads" ? (
        <>
          {/* SEARCH, FILTER & ACTION CONTROLS */}
          <div className="leads-toolbar mb-4 flex flex-wrap items-center gap-2.5 p-3 rounded-2xl border border-border bg-card shadow-2xs">
            <div className="leads-toolbar-search relative flex-1 min-w-[160px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
              <input
                type="text"
                placeholder="Search leads…"
                value={leadSearchQuery}
                onChange={(e) => setLeadSearchQuery(e.target.value)}
                className="w-full text-xs font-medium pl-9 pr-8 h-9 rounded-lg border border-border bg-background focus:border-primary focus:ring-1 focus:ring-primary"
              />
              {leadSearchQuery && (
                <button
                  type="button"
                  onClick={() => setLeadSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            <div className="leads-toolbar-filters flex items-center gap-2 shrink-0">
              <select
                aria-label="Filter by priority"
                value={leadPriorityFilter}
                onChange={(e) => setLeadPriorityFilter(e.target.value)}
                className="text-xs font-medium h-9 px-2.5 rounded-lg border border-border bg-background"
              >
                <option value="All">All Priorities</option>
                <option value="High">High Priority</option>
                <option value="Medium">Medium Priority</option>
                <option value="Low">Low Priority</option>
              </select>
              <span className="text-xs text-muted-foreground font-medium whitespace-nowrap">
                {
                  dbLeads.filter((l) => {
                    const matchesSearch =
                      !leadSearchQuery ||
                      `${l.business_name} ${l.contact_person} ${l.phone} ${l.city} ${l.product_interest} ${l.requirement || ""}`
                        .toLowerCase()
                        .includes(leadSearchQuery.toLowerCase());
                    const matchesPriority =
                      leadPriorityFilter === "All" || l.priority === leadPriorityFilter;
                    return matchesSearch && matchesPriority;
                  }).length
                }{" "}
                leads
              </span>
            </div>
          </div>

          {/* SIMPLE LEADS LIST */}
          {(() => {
            const visibleLeads = dbLeads.filter((l) => {
              const matchesSearch =
                !leadSearchQuery ||
                `${l.business_name} ${l.contact_person} ${l.phone} ${l.city} ${l.product_interest} ${l.requirement || ""}`
                  .toLowerCase()
                  .includes(leadSearchQuery.toLowerCase());
              const matchesPriority =
                leadPriorityFilter === "All" || l.priority === leadPriorityFilter;
              return matchesSearch && matchesPriority;
            });

            if (!loading && visibleLeads.length === 0) {
              return (
                <div className="p-8 text-center rounded-2xl border border-dashed border-border bg-card/60 space-y-2">
                  <Users className="size-10 mx-auto text-muted-foreground opacity-50" />
                  <h3 className="font-bold text-sm text-foreground">
                    {dbLeads.length === 0 ? "No leads yet" : "No matching leads"}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {dbLeads.length === 0
                      ? "Use Add Lead above to track a new lead."
                      : "Try clearing your search or priority filter."}
                  </p>
                </div>
              );
            }

            return (
              <section className="panel">
                <div className="divide-y divide-border">
                  {visibleLeads.map((l) => (
                    <div
                      key={l.id || l.business_name}
                      onClick={() => setSelectedLeadDetails(l)}
                      className="flex items-center justify-between gap-3 px-4 sm:px-[23px] py-3.5 cursor-pointer hover:bg-muted/40 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground truncate">
                          {l.business_name}
                        </p>
                        <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                          {l.contact_person}
                          {l.city ? ` · ${l.city}` : ""}
                          {Number(l.estimated_value) > 0
                            ? ` · ${money(l.estimated_value || 0)}`
                            : ""}
                        </p>
                      </div>
                      <span
                        className={`status shrink-0 ${
                          l.stage === "Converted"
                            ? "success"
                            : l.stage === "Follow-up" || l.stage === "Qualified"
                              ? "warning"
                              : "brand"
                        }`}
                      >
                        {l.stage || "New"}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            );
          })()}
        </>
      ) : module === "logistics" ? (
        currentUser?.role === "logistics" ? (
          <WarehouseDesk
            orders={dbOrders}
            purchaseOrders={dbPOs}
            deliveries={dbDeliveries}
            actorName={currentUser?.name || "Warehouse Manager"}
            onRefresh={reloadData}
            view={warehouseView}
          />
        ) : (
        (() => {
          const canRelease =
            isSupervisor ||
            isSuperAdmin ||
            hasPermission("logistics.deliver") ||
            hasPermission("logistics.dispatch");
          const canSupervisorUpdate =
            isSupervisor || isSuperAdmin || hasPermission("orders.approve");
          const warehouseOrders = dbOrders.filter((o) =>
            [
              "Ready to dispatch",
              "Out for delivery",
              "Approved",
              "Partially Delivered",
              "Incomplete",
              "Failed Delivery",
            ].includes(o.status),
          );
          const statusLabel = (status: string) =>
            status === "Out for delivery" ? "Going for delivery" : status;

          return (
            <div className="space-y-5">
              <div className="min-w-0">
                <h2 className="text-lg font-bold text-foreground">Warehouse & fulfillment</h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Review warehouse releases. Update delivery as Delivered, Partial, Incomplete, or
                  Failed.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {warehouseOrders.map((order) => {
                  const inv = dbInvoices.find((i) => i.order_id === order.id);
                  const orderLine = parseOrderItemsSummary(order.items_summary);
                  const orderedQty = Number(orderLine?.quantity) || 0;
                  const deliveredBefore = dbDeliveries
                    .filter(
                      (delivery) =>
                        delivery.order_id === order.id &&
                        ["Delivered", "Partially Delivered"].includes(delivery.status),
                    )
                    .reduce((sum, delivery) => {
                      const deliveredQty = Number(delivery.delivered_quantity);
                      if (Number.isFinite(deliveredQty) && deliveredQty > 0) return sum + deliveredQty;
                      return delivery.status === "Delivered" ? sum + orderedQty : sum;
                    }, 0);
                  const remainingQty = Math.max(0, orderedQty - deliveredBefore);
                  const ready =
                    order.status === "Ready to dispatch" ||
                    order.status === "Approved" ||
                    (order.status === "Partially Delivered" && remainingQty > 0);
                  const activeDelivery = dbDeliveries.find(
                    (delivery) =>
                      delivery.order_id === order.id &&
                      ["Queued", "Out for delivery"].includes(delivery.status),
                  );
                  return (
                    <article
                      key={order.id}
                      className="logistics-card rounded-xl border border-border bg-card p-4 space-y-3 flex flex-col"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                            Order #{order.id} ·{" "}
                            {companies.find((c) => c.id === order.company_id)?.short || "—"}
                          </p>
                          <h3 className="mt-0.5 text-sm font-extrabold text-foreground truncate">
                            {order.customer_name}
                          </h3>
                          <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                            {order.items_summary || "Items"}
                          </p>
                        </div>
                        <span className="status brand shrink-0">{statusLabel(order.status)}</span>
                      </div>

                      <div className="text-xs space-y-1 rounded-lg border border-border/70 bg-muted/20 p-2.5">
                        <div className="flex justify-between gap-2">
                          <span className="text-muted-foreground">Amount</span>
                          <span className="font-bold">
                            {order.total_amount ? money(order.total_amount) : "—"}
                          </span>
                        </div>
                        {inv ? (
                          <div className="flex justify-between gap-2">
                            <span className="text-muted-foreground">Invoice</span>
                            <span className="font-mono font-semibold">#{inv.id}</span>
                          </div>
                        ) : null}
                        {order.delivery_address ? (
                          <p className="pt-1 border-t border-border/50 text-[11px] text-foreground leading-snug">
                            {order.delivery_address}
                          </p>
                        ) : null}
                        {orderedQty > 0 && deliveredBefore > 0 ? (
                          <p className="pt-1 border-t border-border/50 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                            Delivered {deliveredBefore} of {orderedQty} ordered · {remainingQty} remaining
                          </p>
                        ) : null}
                      </div>

                      <div className="mt-auto space-y-2 pt-1">
                        {canRelease && ready ? (
                          <Button
                            size="sm"
                            className="w-full h-9 text-xs font-bold gap-1.5"
                            onClick={() => openWarehouseRelease(order)}
                          >
                            <Camera className="size-3.5" />
                            {order.status === "Partially Delivered" && remainingQty > 0
                              ? `Release remaining qty (${remainingQty})`
                              : "Release with photo"}
                          </Button>
                        ) : null}

                        {canSupervisorUpdate &&
                        activeDelivery?.status === "Out for delivery" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="w-full h-9 text-xs font-bold"
                            onClick={() => handleOpenPodModal(activeDelivery)}
                          >
                            Record delivery receipt
                          </Button>
                        ) : null}

                        {canSupervisorUpdate && !ready ? (
                          <div className="grid grid-cols-2 gap-1.5">
                            {(
                              [
                                ["Incomplete", "Incomplete"],
                                ["Failed Delivery", "Failed"],
                              ] as const
                            ).map(([value, label]) => (
                              <Button
                                key={value}
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-8 text-[11px] font-semibold"
                                disabled={order.status === value}
                                onClick={() => void handleSupervisorFulfillment(order, value)}
                              >
                                {label}
                              </Button>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    </article>
                  );
                })}
              </div>

              {warehouseOrders.length === 0 && (
                <div className="py-12 text-center rounded-2xl border border-dashed border-border bg-card p-8">
                  <Package className="size-8 mx-auto text-muted-foreground/50 mb-3" />
                  <h3 className="text-sm font-bold text-foreground">No warehouse orders</h3>
                  <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                    Invoiced / ready orders appear here for warehouse release.
                  </p>
                </div>
              )}
            </div>
          );
        })()
        )
) : module === "field-visits" ? (
        <div
          className={
            tab === "Log a visit"
              ? "field-visit-screen"
              : currentUser?.role === "sales"
                ? "space-y-2"
                : "space-y-6"
          }
        >
          {tab === "Log a visit" ? (
            /* CLEAN LOG VISIT FORM */
            <div className="field-visit-log space-y-4">
              <div className="field-visit-log-head">
                <button
                  type="button"
                  onClick={() => {
                    setTab("Visit history");
                    setSalesVisitProofOpen(false);
                  }}
                  className="field-app-back"
                  aria-label="Back to visit history"
                >
                  <ArrowLeft className="size-4 shrink-0" />
                  <span>History</span>
                </button>
                <h2 className="field-visit-log-title">Log Visit</h2>
              </div>

              {visitSuccessNotice && (
                <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-200 text-xs font-semibold flex items-center gap-2.5">
                  <Check className="size-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>{visitSuccessNotice}</span>
                </div>
              )}

              {currentUser?.role === "sales" && (
                <p className="text-[11px] text-muted-foreground -mt-1">
                  Pick client and purpose, then Save. Proof is optional.
                </p>
              )}

              {/* 1. Company & Client */}
              <div className="space-y-3">
                <label className="text-xs font-bold text-foreground flex items-center gap-2">
                  <Building2 className="size-3.5 text-primary" />
                  <span>
                    {currentUser?.role === "sales" ? "Client" : "Company & Customer"}
                  </span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-muted-foreground block mb-1">
                      Company
                    </label>
                    <select
                      value={visitFirm}
                      onChange={(e) => {
                        setVisitFirm(e.target.value);
                        setVisitSelectedCustomer("");
                      }}
                      className="w-full text-xs font-semibold h-10 px-3 rounded-lg border border-border bg-background cursor-pointer"
                    >
                      {companies.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-muted-foreground block mb-1">
                      Customer <span className="text-destructive">*</span>
                    </label>
                    <SearchableSelect
                      required
                      value={visitSelectedCustomer}
                      placeholder="Select customer"
                      searchPlaceholder="Search customer..."
                      emptyText="No matching customers"
                      onChange={(val) => {
                        if (val === "__add_new_customer__") {
                          setVisitSelectedCustomer("");
                          navigateToAddCustomer();
                          return;
                        }
                        setVisitSelectedCustomer(val);
                      }}
                      options={[
                        {
                          value: "__add_new_customer__",
                          label: "+ Add new customer",
                          keywords: "add new customer create",
                        },
                        ...dbCustomers
                          .filter((c) => c.company_id === visitFirm)
                          .map((c) => ({
                            value: c.name,
                            label: `${c.name}${c.contact_person ? ` (${c.contact_person})` : ""}${c.city ? ` · ${c.city}` : ""}`,
                            keywords: `${c.name} ${c.contact_person || ""} ${c.city || ""}`,
                          })),
                      ]}
                    />
                    {dbCustomers.filter((c) => c.company_id === visitFirm).length === 0 && (
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        No customers for this company yet
                        {hasPermission("customers.manage")
                          ? " — use + Add new customer."
                          : "."}
                      </p>
                    )}
                  </div>
                </div>

                {/* Visit Date & Time — hidden for sales (defaults to now) */}
                {currentUser?.role !== "sales" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="text-[11px] font-semibold text-muted-foreground block mb-1 flex items-center gap-1.5">
                        <CalendarDays className="size-3 text-primary" /> Visit Date
                      </label>
                      <input
                        type="date"
                        value={visitLogDate}
                        onChange={(e) => setVisitLogDate(e.target.value)}
                        className="w-full text-xs font-semibold h-10 px-3 rounded-lg border border-border bg-background focus:ring-1 focus:ring-primary"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-muted-foreground block mb-1 flex items-center gap-1.5">
                        <Clock className="size-3 text-primary" /> Visit Time
                      </label>
                      <input
                        type="time"
                        value={visitLogTime}
                        onChange={(e) => setVisitLogTime(e.target.value)}
                        className="w-full text-xs font-semibold h-10 px-3 rounded-lg border border-border bg-background focus:ring-1 focus:ring-primary"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* 2. Purpose */}
              <div className="space-y-3 pt-2 border-t border-border/60">
                <label className="text-xs font-bold text-foreground flex items-center gap-2">
                  <CalendarDays className="size-3.5 text-primary" />
                  <span>Purpose</span>
                </label>
                <div className="flex flex-wrap gap-2">
                  {(currentUser?.role === "sales"
                    ? ["Follow-up", "Order booking", "Payment collection", "Sample delivery", "Custom"]
                    : [
                        "Follow-up",
                        "Order booking",
                        "Payment collection",
                        "Sample delivery",
                        "Complaint resolution",
                        "New client pitch",
                        "Custom",
                      ]
                  ).map((p) => {
                    const isSelected = visitPurpose === p;
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setVisitPurpose(p)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                          isSelected
                            ? "bg-primary text-primary-foreground border-primary shadow-xs"
                            : "bg-muted/40 text-muted-foreground border-border hover:bg-muted"
                        }`}
                      >
                        {p}
                      </button>
                    );
                  })}
                </div>
                {visitPurpose === "Custom" && (
                  <div className="pt-1 animate-in fade-in">
                    <input
                      type="text"
                      required
                      value={visitCustomPurpose}
                      onChange={(e) => setVisitCustomPurpose(e.target.value)}
                      placeholder="Enter purpose"
                      className="w-full text-xs font-semibold h-10 px-3 rounded-lg border border-primary bg-background focus:ring-1 focus:ring-primary"
                    />
                  </div>
                )}

                {visitPurpose === "Order booking" && currentUser?.role === "sales" && (
                  <p className="mt-2 text-[11px] text-muted-foreground leading-relaxed">
                    Use <strong className="text-foreground">Save visit &amp; create order</strong> below
                    — customer, company, and notes will be pre-filled.
                  </p>
                )}

                {visitPurpose === "Order booking" && currentUser?.role !== "sales" && (() => {
                  const firmProducts = dbProducts.filter(
                    (p): p is typeof p & { id: string } =>
                      Boolean(p.id) && (p.company_id === visitFirm || !visitFirm),
                  );
                  const orderProductOptions = firmProducts.map((p) => {
                    const avail = Math.max(0, Number(p.on_hand ?? 0) - Number(p.reserved ?? 0));
                    const u = p.unit || "kg";
                    return {
                      value: p.id,
                      label: `${p.name} — ${avail.toLocaleString("en-IN")} ${u} in stock`,
                      keywords: `${p.name} ${p.code || ""} ${p.category || ""}`,
                    };
                  });
                  const selectedProd = firmProducts.find((p) => p.id === visitOrderProductId);
                  const baseUnit = selectedProd?.unit || "kg";
                  const availStock = selectedProd
                    ? Math.max(0, Number(selectedProd.on_hand ?? 0) - Number(selectedProd.reserved ?? 0))
                    : 0;
                  const qtyNum = Number(visitOrderQty) || 0;
                  const factor = unitConversionFactor(visitOrderUnit, baseUnit);
                  const qtyInBase = qtyNum * factor;
                  const overStock = Boolean(selectedProd && qtyNum > 0 && qtyInBase > availStock);
                  const basePrice = Number(visitOrderPrice) || 0;
                  const effectiveUnitPrice = basePrice * factor;
                  const subtotal = qtyNum * effectiveUnitPrice;
                  const gstPct = Math.max(0, Number(visitOrderGstRate) || 0);
                  const taxAmt = Math.round(((subtotal * gstPct) / 100) * 100) / 100;
                  const grandTotal = subtotal + taxAmt;

                  return (
                    <div className="mt-2 p-3.5 rounded-xl border border-primary/30 bg-primary/[0.03] space-y-3 animate-in fade-in">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                          <ShoppingBag className="size-3.5 text-primary" />
                          New Order Booking
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          Customer &amp; firm pre-filled from above
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[11px] font-semibold text-muted-foreground">
                          Product *
                        </label>
                        <SearchableSelect
                          value={visitOrderProductId}
                          onChange={(val) => {
                            setVisitOrderProductId(val);
                            const prod = firmProducts.find((p) => p.id === val);
                            if (prod) {
                              setVisitOrderUnit(prod.unit || "kg");
                              setVisitOrderPrice(
                                prod.unit_price != null ? String(prod.unit_price) : "",
                              );
                            }
                          }}
                          options={orderProductOptions}
                          placeholder="Select product from inventory..."
                          searchPlaceholder="Search product or SKU..."
                          emptyText="No products found for this firm"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-muted-foreground">
                            Quantity *
                          </label>
                          <input
                            type="number"
                            min="0.001"
                            step="any"
                            value={visitOrderQty}
                            onChange={(e) => setVisitOrderQty(e.target.value)}
                            placeholder="Qty"
                            className="w-full text-xs font-semibold h-9 px-3 rounded-lg border border-border bg-background focus:border-primary focus:ring-1 focus:ring-primary"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-muted-foreground">
                            Unit
                          </label>
                          <select
                            value={visitOrderUnit}
                            onChange={(e) => setVisitOrderUnit(e.target.value)}
                            className="w-full text-xs font-semibold h-9 px-2.5 rounded-lg border border-border bg-background focus:border-primary focus:ring-1 focus:ring-primary"
                          >
                            {["kg", "g", "L", "ml", "Bags", "Boxes", "Units", "MT"].map((u) => (
                              <option key={u} value={u}>
                                {u}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-muted-foreground">
                            Unit Price (₹ / {baseUnit}) *
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={visitOrderPrice}
                            onChange={(e) => setVisitOrderPrice(e.target.value)}
                            placeholder="Price"
                            className="w-full text-xs font-semibold h-9 px-3 rounded-lg border border-border bg-background focus:border-primary focus:ring-1 focus:ring-primary"
                          />
                        </div>
                      </div>

                      {overStock && (
                        <div className="text-[11px] font-semibold text-destructive bg-destructive/10 border border-destructive/30 rounded-lg px-3 py-2">
                          Requested {qtyInBase.toLocaleString("en-IN", { maximumFractionDigits: 3 })}{" "}
                          {baseUnit} exceeds available stock (
                          {availStock.toLocaleString("en-IN")} {baseUnit}). Reduce quantity to book.
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-end">
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-muted-foreground">
                            GST Rate
                          </label>
                          <select
                            value={visitOrderGstRate}
                            onChange={(e) => setVisitOrderGstRate(e.target.value)}
                            className="w-full text-xs font-semibold h-9 px-2.5 rounded-lg border border-border bg-background focus:border-primary focus:ring-1 focus:ring-primary"
                          >
                            {[0, 5, 12, 18, 28].map((r) => (
                              <option key={r} value={String(r)}>
                                {r}% GST
                              </option>
                            ))}
                          </select>
                        </div>
                        <label className="flex items-center gap-2 h-9 px-3 rounded-lg border border-border bg-background text-xs font-medium cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={visitOrderIsInterstate}
                            onChange={(e) => setVisitOrderIsInterstate(e.target.checked)}
                            className="!w-4 !h-4 accent-primary"
                          />
                          <span>Interstate (IGST)</span>
                        </label>
                      </div>

                      {selectedProd && qtyNum > 0 && basePrice > 0 && (
                        <div className="rounded-lg border border-border/80 bg-background/80 p-2.5 text-[11px] space-y-1">
                          <div className="flex justify-between text-muted-foreground">
                            <span>Subtotal</span>
                            <span className="font-semibold text-foreground">
                              ₹{subtotal.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                            </span>
                          </div>
                          {gstPct > 0 &&
                            (visitOrderIsInterstate ? (
                              <div className="flex justify-between text-muted-foreground">
                                <span>IGST ({gstPct}%)</span>
                                <span>
                                  ₹{taxAmt.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                                </span>
                              </div>
                            ) : (
                              <>
                                <div className="flex justify-between text-muted-foreground">
                                  <span>CGST ({gstPct / 2}%)</span>
                                  <span>
                                    ₹
                                    {(taxAmt / 2).toLocaleString("en-IN", {
                                      maximumFractionDigits: 2,
                                    })}
                                  </span>
                                </div>
                                <div className="flex justify-between text-muted-foreground">
                                  <span>SGST ({gstPct / 2}%)</span>
                                  <span>
                                    ₹
                                    {(taxAmt / 2).toLocaleString("en-IN", {
                                      maximumFractionDigits: 2,
                                    })}
                                  </span>
                                </div>
                              </>
                            ))}
                          <div className="flex justify-between pt-1 border-t border-border/60 font-bold text-foreground">
                            <span>Total (incl. GST)</span>
                            <span>
                              ₹{grandTotal.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                            </span>
                          </div>
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <label className="text-[11px] font-semibold text-muted-foreground">
                          Transport
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setVisitOrderTransportMode("Logistics / Assigned Vehicle")
                            }
                            className={`h-9 px-2.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                              visitOrderTransportMode === "Logistics / Assigned Vehicle"
                                ? "bg-primary text-primary-foreground border-primary"
                                : "bg-background text-muted-foreground border-border hover:bg-muted"
                            }`}
                          >
                            1. Company Vehicle
                          </button>
                          <button
                            type="button"
                            onClick={() => setVisitOrderTransportMode("Manufacturer Vehicle")}
                            className={`h-9 px-2.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                              visitOrderTransportMode === "Manufacturer Vehicle"
                                ? "bg-primary text-primary-foreground border-primary"
                                : "bg-background text-muted-foreground border-border hover:bg-muted"
                            }`}
                          >
                            2. Other Means
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-muted-foreground">
                            Dispatch Details
                          </label>
                          <input
                            type="text"
                            value={visitOrderDispatchDetails}
                            onChange={(e) => setVisitOrderDispatchDetails(e.target.value)}
                            placeholder="Expected dispatch / delivery note"
                            className="w-full text-xs h-9 px-3 rounded-lg border border-border bg-background focus:border-primary focus:ring-1 focus:ring-primary"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-muted-foreground">
                            Terms &amp; Conditions
                          </label>
                          <input
                            type="text"
                            value={visitOrderTerms}
                            onChange={(e) => setVisitOrderTerms(e.target.value)}
                            placeholder="Payment / delivery terms"
                            className="w-full text-xs h-9 px-3 rounded-lg border border-border bg-background focus:border-primary focus:ring-1 focus:ring-primary"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* 3. Notes — optional short field for sales */}
              <div className="space-y-3 pt-2 border-t border-border/60">
                <label className="text-xs font-bold text-foreground flex items-center gap-2">
                  <FileCheck2 className="size-3.5 text-primary" />
                  <span>
                    Notes{currentUser?.role === "sales" ? " (optional)" : ""}
                  </span>
                </label>
                <textarea
                  rows={currentUser?.role === "sales" ? 2 : 3}
                  value={visitRequirement}
                  onChange={(e) => setVisitRequirement(e.target.value)}
                  placeholder={
                    currentUser?.role === "sales" ? "Quick note (optional)" : "Notes"
                  }
                  className="w-full text-xs font-medium p-3 rounded-lg border border-border bg-background resize-none focus:border-primary focus:ring-1 focus:ring-primary leading-relaxed"
                />
              </div>

              {/* 4. GPS / Voice / Photos — accordion for sales */}
              <div className="space-y-3 pt-2 border-t border-border/60">
                {currentUser?.role === "sales" ? (
                  <button
                    type="button"
                    onClick={() => setSalesVisitProofOpen((v) => !v)}
                    className="w-full flex items-center justify-between text-left cursor-pointer"
                  >
                    <span className="text-xs font-bold text-foreground flex items-center gap-2">
                      <Navigation className="size-3.5 text-primary" />
                      Add proof (optional)
                      {(gpsLocation || hasVoiceNote || proofPhotos.length > 0) && (
                        <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                          {[
                            gpsLocation ? "GPS" : null,
                            hasVoiceNote ? "Voice" : null,
                            proofPhotos.length > 0 ? `${proofPhotos.length} photo` : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      )}
                    </span>
                    <span className="text-[11px] font-semibold text-primary">
                      {salesVisitProofOpen ? "Hide" : "Show"}
                    </span>
                  </button>
                ) : (
                  <label className="text-xs font-bold text-foreground flex items-center gap-2">
                    <Navigation className="size-3.5 text-primary" />
                    <span>GPS, Voice & Photos</span>
                  </label>
                )}

                {(currentUser?.role !== "sales" || salesVisitProofOpen) && (
                  <>
                    <div className="field-visit-capture-grid">
                      {/* GPS Box */}
                      <div className="p-3.5 rounded-xl border border-border bg-card/60 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                            <MapPin className="size-3.5 text-primary" /> GPS Location
                          </span>
                          {gpsLocation && (
                            <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                              Locked
                            </span>
                          )}
                        </div>
                        {gpsLocation && (
                          <p className="text-[11px] text-muted-foreground font-mono truncate">
                            {gpsLocation.lat.toFixed(4)}, {gpsLocation.lng.toFixed(4)}
                          </p>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleRefreshGps()}
                          className="w-full py-1.5 px-2 rounded-lg text-xs font-semibold bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <MapPin className="size-3" />
                          <span>{gpsLocation ? "Refresh GPS" : "Get GPS"}</span>
                        </button>
                      </div>

                      {/* Audio Memo Box */}
                      <div className="p-3.5 rounded-xl border border-border bg-card/60 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                            <Mic className="size-3.5 text-primary" /> Voice
                          </span>
                          {hasVoiceNote && (
                            <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                              {recordingDuration}s
                            </span>
                          )}
                        </div>
                        <div className="space-y-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              if (!isRecording) {
                                startVoiceRecording();
                              } else {
                                stopVoiceRecording();
                              }
                            }}
                            className={`w-full py-1.5 px-2 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                              isRecording
                                ? "bg-red-500 text-white animate-pulse"
                                : hasVoiceNote
                                  ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                                  : "bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20"
                            }`}
                          >
                            {isRecording ? (
                              <MicOff className="size-3" />
                            ) : (
                              <Mic className="size-3" />
                            )}
                            <span>
                              {isRecording
                                ? `Stop (${recordingDuration}s)`
                                : hasVoiceNote
                                  ? "Re-record"
                                  : "Record"}
                            </span>
                          </button>

                          {hasVoiceNote && voiceAudioDataUrl && (
                            <button
                              type="button"
                              onClick={() => {
                                if (isPlayingPreview) {
                                  stopCurrentAudio();
                                } else {
                                  setIsPlayingPreview(true);
                                  playRecordedAudioUrl(
                                    voiceAudioDataUrl,
                                    recordingDuration || 8,
                                    () => setIsPlayingPreview(false),
                                  );
                                }
                              }}
                              className="w-full py-1 px-2 rounded-lg text-[11px] font-semibold bg-muted hover:bg-muted/80 text-foreground transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              {isPlayingPreview ? (
                                <Pause className="size-3 text-primary" />
                              ) : (
                                <Play className="size-3 text-primary" />
                              )}
                              <span>{isPlayingPreview ? "Pause" : "Play"}</span>
                            </button>
                          )}

                          {hasVoiceNote && !isRecording && (
                            <button
                              type="button"
                              onClick={clearVoiceMemo}
                              className="w-full py-1 px-2 rounded-lg text-[11px] font-semibold bg-destructive/10 hover:bg-destructive/15 text-destructive border border-destructive/20 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <Trash2 className="size-3" />
                              <span>Remove</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Proof Photos Box */}
                      <div className="p-3.5 rounded-xl border border-border bg-card/60 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                            <Camera className="size-3.5 text-primary" /> Photos
                          </span>
                          {proofPhotos.length > 0 && (
                            <span className="text-[10px] font-bold text-primary bg-primary/10 px-1.5 py-0.5 rounded">
                              {proofPhotos.length}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleTakeProofPhoto()}
                          className="w-full py-1.5 px-2 rounded-lg text-xs font-semibold bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Camera className="size-3" />
                          <span>Take Photo</span>
                        </button>
                      </div>
                    </div>

                    {proofPhotos.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-2">
                        {proofPhotos.map((photo, idx) => (
                          <div
                            key={idx}
                            className="relative size-16 rounded-lg overflow-hidden border border-border shadow-xs"
                          >
                            <img
                              src={photo}
                              alt={`Proof ${idx + 1}`}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                if (e.currentTarget.src !== FALLBACK_PROOF_IMAGE) {
                                  e.currentTarget.src = FALLBACK_PROOF_IMAGE;
                                }
                              }}
                            />
                            <button
                              type="button"
                              aria-label={`Remove photo ${idx + 1}`}
                              onClick={() =>
                                setProofPhotos((photos) => photos.filter((_, i) => i !== idx))
                              }
                              className="absolute top-0.5 right-0.5 size-7 rounded-full bg-black/75 text-white flex items-center justify-center shadow-sm active:bg-black"
                            >
                              <X className="size-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Action Buttons */}
              <div className="field-visit-actions">
                <Button
                  onClick={handleSaveVisit}
                  disabled={visitOrderSubmitting}
                  className="w-full h-11 font-bold text-xs cursor-pointer"
                >
                  <Check className="size-3.5 mr-1.5" />
                  {visitOrderSubmitting
                    ? "Saving..."
                    : currentUser?.role !== "sales" &&
                        visitPurpose === "Order booking" &&
                        visitOrderProductId
                      ? "Save Visit & Book Order"
                      : "Save"}
                </Button>
                {currentUser?.role === "sales" && visitPurpose === "Order booking" ? (
                  <Button
                    onClick={handleCreateOrderFromVisit}
                    disabled={visitOrderSubmitting}
                    className="w-full h-11 font-bold text-xs cursor-pointer"
                  >
                    <ShoppingBag className="size-3.5 mr-1.5" />
                    Save visit &amp; create order
                  </Button>
                ) : currentUser?.role !== "sales" ? (
                  <Button
                    onClick={handleCreateOrderFromVisit}
                    variant="outline"
                    className="w-full h-11 font-bold text-xs cursor-pointer"
                  >
                    <ShoppingBag className="size-3.5 mr-1.5" />
                    Create Order
                  </Button>
                ) : null}
                <Button
                  variant="ghost"
                  onClick={() => {
                    setTab("Visit history");
                    setSalesVisitProofOpen(false);
                  }}
                  className="w-full h-11 text-xs text-muted-foreground cursor-pointer gap-1.5"
                >
                  <ArrowLeft className="size-3.5" />
                  History
                </Button>
              </div>
            </div>
          ) : (
            /* CLEAN LOGGED VISITS HISTORY VIEW (DEFAULT) */
            <>
              {(() => {
                const isSalesVisits = currentUser?.role === "sales";
                const toLocalDayKey = (date: Date) => {
                  const y = date.getFullYear();
                  const m = String(date.getMonth() + 1).padStart(2, "0");
                  const d = String(date.getDate()).padStart(2, "0");
                  return `${y}-${m}-${d}`;
                };
                const todayKey = () => toLocalDayKey(new Date());
                const shiftDayKey = (daysBack: number) => {
                  const d = new Date();
                  d.setHours(12, 0, 0, 0);
                  d.setDate(d.getDate() - daysBack);
                  return toLocalDayKey(d);
                };
                const visitDayKey = (v: (typeof visibleFieldVisits)[number]) => {
                  const raw = v.scheduled_date || v.created_at || "";
                  return String(raw).slice(0, 10);
                };
                const dateFilteredVisits = visibleFieldVisits.filter((v) => {
                  if (visitDateRange === "all") return true;
                  const key = visitDayKey(v);
                  if (!key || key.length < 10) return false;
                  const end = todayKey();
                  if (visitDateRange === "today") return key === end;
                  if (visitDateRange === "5days") {
                    return key >= shiftDayKey(4) && key <= end;
                  }
                  if (visitDateRange === "1month") {
                    return key >= shiftDayKey(29) && key <= end;
                  }
                  if (!visitCustomFrom && !visitCustomTo) return true;
                  const from = visitCustomFrom || "0000-01-01";
                  const to = visitCustomTo || "9999-12-31";
                  return key >= from && key <= to;
                });
                const visitSearchTerm = workspaceQuery.trim().toLowerCase();
                const purposeOptions = Array.from(
                  new Set(
                    visibleFieldVisits
                      .map((v) => v.purpose)
                      .filter((p): p is string => Boolean(p && p.trim())),
                  ),
                ).sort((a, b) => a.localeCompare(b));
                const filteredVisits = dateFilteredVisits.filter((v) => {
                  if (canViewAllFieldVisits && visitSalesFilter !== "All") {
                    const fLower = visitSalesFilter.toLowerCase();
                    const matchesOfficer =
                      (v.assigned_to_name &&
                        v.assigned_to_name.toLowerCase().includes(fLower)) ||
                      (v.creator_name && v.creator_name.toLowerCase().includes(fLower));
                    if (!matchesOfficer) return false;
                  }
                  if (visitPurposeFilter !== "All" && v.purpose !== visitPurposeFilter) {
                    return false;
                  }
                  if (visitStatusFilter !== "All" && v.status !== visitStatusFilter) {
                    return false;
                  }
                  if (!visitSearchTerm) return true;
                  const companyLabel =
                    companies.find((c) => c.id === v.company_id)?.short ||
                    companies.find((c) => c.id === v.company_id)?.name ||
                    "";
                  const haystack = [
                    v.customer_name,
                    v.purpose,
                    v.status,
                    v.scheduled_date,
                    v.scheduled_time,
                    v.outcome_notes,
                    v.assigned_to_name,
                    v.creator_name,
                    companyLabel,
                  ]
                    .filter(Boolean)
                    .join(" ")
                    .toLowerCase();
                  return haystack.includes(visitSearchTerm);
                });
                const completedCount = visibleFieldVisits.filter(
                  (v) => v.status === "Completed",
                ).length;
                const gpsCount = visibleFieldVisits.filter((v) => v.gps_latitude).length;
                const voiceCount = visibleFieldVisits.filter((v) => v.voice_recording_path).length;
                const visitFiltersActive =
                  visitSalesFilter !== "All" ||
                  visitPurposeFilter !== "All" ||
                  visitStatusFilter !== "All" ||
                  visitSearchTerm.length > 0 ||
                  visitDateRange !== "all" ||
                  Boolean(visitCustomFrom || visitCustomTo);
                const resetVisitFilters = () => {
                  setVisitSalesFilter("All");
                  setVisitPurposeFilter("All");
                  setVisitStatusFilter("All");
                  setWorkspaceQuery("");
                  setVisitDateRange("all");
                  setVisitCustomFrom("");
                  setVisitCustomTo("");
                };

                return (
                  <div className={isSalesVisits ? "sales-visits-compact" : "space-y-3"}>
                    {isSalesVisits ? (
                      <div
                        className="sd-ref-kpis"
                        style={{ gridTemplateColumns: "repeat(4, minmax(0, 1fr))" }}
                      >
                        <div className="sd-ref-kpi">
                          <p className="sd-ref-kpi-value">{visibleFieldVisits.length}</p>
                          <p className="sd-ref-kpi-label">Total</p>
                        </div>
                        <div className="sd-ref-kpi">
                          <p className="sd-ref-kpi-value">{completedCount}</p>
                          <p className="sd-ref-kpi-label">Done</p>
                        </div>
                        <div className="sd-ref-kpi">
                          <p className="sd-ref-kpi-value">{gpsCount}</p>
                          <p className="sd-ref-kpi-label">GPS</p>
                        </div>
                        <div className="sd-ref-kpi">
                          <p className="sd-ref-kpi-value">{voiceCount}</p>
                          <p className="sd-ref-kpi-label">Voice</p>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="p-4 rounded-xl border border-border bg-card shadow-2xs">
                          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                            Total Visits
                          </span>
                          <p className="text-xl font-black text-foreground mt-1">
                            {visibleFieldVisits.length}
                          </p>
                        </div>
                        <div className="p-4 rounded-xl border border-border bg-card shadow-2xs">
                          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                            Completed
                          </span>
                          <p className="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                            {completedCount}
                          </p>
                        </div>
                        <div className="p-4 rounded-xl border border-border bg-card shadow-2xs">
                          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                            GPS
                          </span>
                          <p className="text-xl font-black text-primary mt-1">{gpsCount}</p>
                        </div>
                        <div className="p-4 rounded-xl border border-border bg-card shadow-2xs">
                          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                            Voice
                          </span>
                          <p className="text-xl font-black text-purple-600 dark:text-purple-400 mt-1">
                            {voiceCount}
                          </p>
                        </div>
                      </div>
                    )}

                    {isSalesVisits ? (
                      <Button
                        type="button"
                        onClick={() => setTab("Log a visit")}
                        className="btn-command-order w-full"
                      >
                        <MapPin className="size-4 shrink-0" />
                        Log Visit
                      </Button>
                    ) : (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-foreground">Visit history</h3>
                          <p className="text-[11px] text-muted-foreground mt-0.5">
                            Showing {filteredVisits.length} of {visibleFieldVisits.length}
                          </p>
                        </div>
                        {canLogFieldVisit ? (
                          <Button
                            size="sm"
                            onClick={() => setTab("Log a visit")}
                            className="h-8 text-xs font-semibold cursor-pointer self-start sm:self-auto"
                          >
                            <Plus className="size-3.5 mr-1" />
                            Log visit
                          </Button>
                        ) : null}
                      </div>
                    )}

                    {!isSalesVisits ? (
                      <div className="field-control-lane">
                        <div className="relative min-w-0 flex-1">
                          <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                          <input
                            type="search"
                            value={workspaceQuery}
                            onChange={(e) => setWorkspaceQuery(e.target.value)}
                            placeholder="Search visits…"
                            aria-label="Search visit history"
                            className="field-control field-control-search"
                          />
                        </div>
                        {visitFiltersActive ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="field-control field-control-btn text-muted-foreground"
                            onClick={resetVisitFilters}
                          >
                            <X className="size-3.5" />
                            Clear
                          </Button>
                        ) : null}
                      </div>
                    ) : visitFiltersActive ? (
                      <div className="field-control-lane">
                        <p className="text-[11px] text-muted-foreground m-0 flex-1 min-w-0">
                          Showing{" "}
                          <strong className="text-foreground">{filteredVisits.length}</strong> of{" "}
                          {visibleFieldVisits.length}
                        </p>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="field-control field-control-btn text-muted-foreground"
                          onClick={resetVisitFilters}
                        >
                          <X className="size-3.5" />
                          Clear
                        </Button>
                      </div>
                    ) : null}

                    <div
                      className="field-control-lane field-control-chips"
                      role="group"
                      aria-label="Filter by date"
                    >
                      {(
                        [
                          { id: "all" as const, label: "All" },
                          { id: "today" as const, label: "Today" },
                          { id: "5days" as const, label: "5 days" },
                          { id: "1month" as const, label: "Month" },
                          { id: "custom" as const, label: "Custom" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          className={`field-control field-chip ${
                            visitDateRange === opt.id ? "is-active" : ""
                          }`}
                          onClick={() => setVisitDateRange(opt.id)}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    {visitDateRange === "custom" ? (
                      <div className="field-control-lane">
                        <input
                          type="date"
                          aria-label="Visit date from"
                          value={visitCustomFrom}
                          onChange={(e) => setVisitCustomFrom(e.target.value)}
                          className="field-control min-w-0 flex-1 px-2.5"
                        />
                        <input
                          type="date"
                          aria-label="Visit date to"
                          value={visitCustomTo}
                          onChange={(e) => setVisitCustomTo(e.target.value)}
                          className="field-control min-w-0 flex-1 px-2.5"
                        />
                      </div>
                    ) : null}

                    <div className="field-control-lane">
                      <select
                        aria-label="Filter by status"
                        value={visitStatusFilter}
                        onChange={(e) =>
                          setVisitStatusFilter(
                            e.target.value as
                              | "All"
                              | "Completed"
                              | "Scheduled"
                              | "In Progress"
                              | "Cancelled",
                          )
                        }
                        className="field-control min-w-0 flex-1 px-2.5"
                      >
                        <option value="All">All status</option>
                        <option value="Completed">Completed</option>
                        <option value="Scheduled">Scheduled</option>
                        <option value="In Progress">In progress</option>
                        <option value="Cancelled">Cancelled</option>
                      </select>
                      <select
                        aria-label="Filter by purpose"
                        value={visitPurposeFilter}
                        onChange={(e) => setVisitPurposeFilter(e.target.value)}
                        className="field-control min-w-0 flex-1 px-2.5"
                      >
                        <option value="All">All purposes</option>
                        {purposeOptions.map((purpose) => (
                          <option key={purpose} value={purpose}>
                            {purpose}
                          </option>
                        ))}
                      </select>
                    </div>

                    {canViewAllFieldVisits ? (
                      <div className="field-control-lane">
                        <UserCheck className="size-4 text-primary shrink-0" />
                        <select
                          aria-label="Filter field visits by sales person"
                          value={visitSalesFilter}
                          onChange={(e) => setVisitSalesFilter(e.target.value)}
                          className="field-control min-w-0 flex-1 px-2.5"
                        >
                          <option value="All">All sales ({dateFilteredVisits.length})</option>
                          {Array.from(
                            new Set([
                              ...dateFilteredVisits.map((v) => v.assigned_to_name).filter(Boolean),
                              ...dateFilteredVisits.map((v) => v.creator_name).filter(Boolean),
                            ] as string[]),
                          )
                            .filter(Boolean)
                            .map((officer) => {
                              const count = dateFilteredVisits.filter((v) => {
                                const oLower = officer.toLowerCase();
                                return (
                                  (v.assigned_to_name &&
                                    v.assigned_to_name.toLowerCase().includes(oLower)) ||
                                  (v.creator_name &&
                                    v.creator_name.toLowerCase().includes(oLower))
                                );
                              }).length;
                              return (
                                <option key={officer} value={officer}>
                                  {officer} ({count})
                                </option>
                              );
                            })}
                        </select>
                      </div>
                    ) : null}

                    {isSalesVisits ? (
                      <section className="panel overflow-hidden">
                        {filteredVisits.length === 0 ? (
                          <div className="px-4 py-6 text-center text-xs text-muted-foreground space-y-2">
                            <p>
                              {visibleFieldVisits.length === 0
                                ? "No field visits logged yet."
                                : "No visits match these filters."}
                            </p>
                            {visitFiltersActive ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-8 text-xs cursor-pointer"
                                onClick={resetVisitFilters}
                              >
                                Clear filters
                              </Button>
                            ) : null}
                          </div>
                        ) : (
                          <div className="divide-y divide-border">
                            {filteredVisits.map((v) => {
                              const coords = parseMapCoords(v.gps_latitude, v.gps_longitude);
                              const companyShort =
                                companies.find((c) => c.id === v.company_id)?.short || "—";
                              return (
                                <button
                                  type="button"
                                  key={v.id || `${v.customer_name}-${v.scheduled_date}`}
                                  onClick={() => setSelectedVisitDetail(v)}
                                  className="sales-visit-row"
                                >
                                  <div className="sales-visit-row-main min-w-0">
                                    <div className="sales-visit-row-top">
                                      <p className="sales-visit-name truncate">{v.customer_name}</p>
                                      <span
                                        className={`status shrink-0 ${
                                          v.status === "Completed" ? "success" : "brand"
                                        }`}
                                      >
                                        {v.status}
                                      </span>
                                    </div>
                                    <p className="sales-visit-meta truncate">
                                      {v.purpose} · {companyShort} · {v.scheduled_date}{" "}
                                      {v.scheduled_time}
                                      {v.voice_recording_path ? " · Voice" : ""}
                                      {v.photos && v.photos.length > 0
                                        ? ` · ${v.photos.length} photo${v.photos.length === 1 ? "" : "s"}`
                                        : ""}
                                    </p>
                                    {coords ? (
                                      <span
                                        role="link"
                                        tabIndex={0}
                                        className="sales-visit-maps"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          void openMapsAt(coords.lat, coords.lng);
                                        }}
                                        onKeyDown={(e) => {
                                          if (e.key !== "Enter" && e.key !== " ") return;
                                          e.preventDefault();
                                          e.stopPropagation();
                                          void openMapsAt(coords.lat, coords.lng);
                                        }}
                                      >
                                        <MapPin className="size-3 shrink-0" />
                                        Maps
                                      </span>
                                    ) : null}
                                  </div>
                                  <span className="sales-visit-chevron" aria-hidden>
                                    →
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </section>
                    ) : (
                        <>
                          <div className="field-visit-rail flex flex-col items-stretch gap-2.5">
                            {filteredVisits.map((v) => (
                              <button
                                type="button"
                                className="field-visit-rail-card w-full"
                                key={v.id || v.customer_name}
                                onClick={() => setSelectedVisitDetail(v)}
                                title="Open full visit details"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-muted-foreground uppercase tracking-wider bg-muted/60 px-2 py-0.5 rounded-md">
                                    <Building2 className="size-3 text-primary" />
                                    {companies.find((c) => c.id === v.company_id)?.short || "Firm"}
                                  </span>
                                  <span
                                    className={`status ${
                                      v.status === "Completed" ? "success" : "brand"
                                    }`}
                                  >
                                    {v.status}
                                  </span>
                                </div>
                                <div className="min-w-0 text-left">
                                  <h4 className="text-sm font-extrabold text-foreground tracking-tight truncate">
                                    {v.customer_name}
                                  </h4>
                                  <p className="mt-0.5 text-[11px] text-muted-foreground font-mono">
                                    {v.scheduled_date} · {v.scheduled_time}
                                  </p>
                                </div>
                                <span className="inline-flex self-start text-[11px] font-semibold px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
                                  {v.purpose}
                                </span>
                                <p className="text-xs text-muted-foreground line-clamp-2 text-left min-h-[2.5rem]">
                                  {v.outcome_notes || "No outcome notes yet."}
                                </p>
                                <div className="flex flex-row flex-wrap items-center gap-1.5">
                                  {(() => {
                                    const coords = parseMapCoords(v.gps_latitude, v.gps_longitude);
                                    if (!coords) return null;
                                    return (
                                      <span
                                        role="link"
                                        tabIndex={0}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          void openMapsAt(coords.lat, coords.lng);
                                        }}
                                        onKeyDown={(e) => {
                                          if (e.key !== "Enter" && e.key !== " ") return;
                                          e.preventDefault();
                                          e.stopPropagation();
                                          void openMapsAt(coords.lat, coords.lng);
                                        }}
                                        className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20 hover:bg-emerald-500/20 cursor-pointer"
                                        title={`${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)} — Open Maps`}
                                      >
                                        <MapPin className="size-3" />
                                        {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
                                      </span>
                                    );
                                  })()}
                                  {v.voice_recording_path ? (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-purple-700 dark:text-purple-300 bg-purple-500/10 px-2 py-0.5 rounded-md border border-purple-500/20">
                                      <Volume2 className="size-3" />
                                      Voice
                                    </span>
                                  ) : null}
                                  {v.photos && v.photos.length > 0 ? (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-sky-700 dark:text-sky-300 bg-sky-500/10 px-2 py-0.5 rounded-md border border-sky-500/20">
                                      <Camera className="size-3" />
                                      {v.photos.length}
                                    </span>
                                  ) : null}
                                </div>
                                <div className="mt-auto flex flex-row items-center justify-between gap-2 pt-2 border-t border-border/70 text-[11px]">
                                  <span className="text-muted-foreground truncate">
                                    {v.assigned_to_name || v.creator_name || "—"}
                                  </span>
                                  <span className="font-semibold text-primary shrink-0">Open →</span>
                                </div>
                              </button>
                            ))}
                          </div>

                          {visibleFieldVisits.length > 0 && filteredVisits.length === 0 && (
                            <div className="p-8 text-center rounded-2xl border border-dashed border-border text-muted-foreground text-xs space-y-3">
                              <p>
                                No field visits match the current{" "}
                                {visitSalesFilter !== "All" ? (
                                  <>
                                    sales filter{" "}
                                    <strong className="text-foreground">
                                      &quot;{visitSalesFilter}&quot;
                                    </strong>
                                  </>
                                ) : (
                                  "date filter"
                                )}
                                .
                              </p>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={resetVisitFilters}
                                className="cursor-pointer"
                              >
                                Clear filters
                              </Button>
                            </div>
                          )}

                          {visibleFieldVisits.length === 0 && (
                            <div className="p-8 text-center rounded-2xl border border-dashed border-border text-muted-foreground text-xs space-y-3">
                              <p>No field visits logged yet.</p>
                            </div>
                          )}
                        </>
                      )}
                  </div>
                );
              })()}
            </>
          )}
        </div>
      ) : module === "purchases" ? (
        <section className="panel">
          <div className="panel-head border-b border-border">
            <div>
              <h2 className="panel-title">Procurement overview</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Create PO → mark sent → receive stock here or via Documents purchase-invoice upload.
                Store PDFs in Documents. Record supplier payments on Accounts → Payables.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                className="h-8 gap-1.5 text-xs font-semibold"
                onClick={() => void navigate({ to: "/documents" })}
              >
                <FileText className="size-3.5" />
                Upload in Documents
              </Button>
              {hasPermission("purchases.create") && (
                <Button
                  size="sm"
                  className="h-8 gap-1.5 text-xs font-semibold"
                  onClick={() => setPoModal(true)}
                >
                  <Plus className="size-3.5" />
                  Create purchase order
                </Button>
              )}
            </div>
          </div>
          {dbPOs.map((p) => {
            const uploaded = getPurchaseOrderDocument(p.id);
            const meta = parsePoNotes(p.notes);
            const remaining = poRemainingQuantity(p);
            const received = Number(p.received_quantity) || 0;
            const paidAmt = Number(p.paid_amount) || 0;
            const payRem = poPaymentRemaining(p);
            const payStatus = poPaymentStatus(p);
            const partial = isPoPartiallyReceived(p);
            const statusClass =
              p.status === "Received"
                ? "success"
                : p.status === "In transit"
                  ? "warning"
                  : "brand";
            const statusLabel = partial
              ? "Partially received"
              : p.status === "In transit"
                ? "In transit"
                : p.status;
            const canPaySupplier =
              received > 0 &&
              payRem > 0 &&
              (hasPermission("purchases.receive") ||
                hasPermission("payments.record") ||
                isSuperAdmin);
            return (
              <div
                className="flex flex-wrap items-center justify-between gap-4 border-t border-border px-6 py-5"
                key={`${p.id}-${poDocTick}`}
              >
                <button
                  type="button"
                  className="flex min-w-0 flex-1 items-center gap-4 rounded-md text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={`View full details for purchase order ${p.id}`}
                  onClick={() => setViewPurchaseOrder(p)}
                >
                  <Package className="text-primary shrink-0" size={20} />
                  <div className="min-w-0">
                    <p className="text-xs font-bold">{p.product_name}</p>
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      #{p.id} · Ordered {p.quantity} {p.unit}
                      {p.status !== "Requested"
                        ? ` · Received ${received} · Remaining ${remaining} ${p.unit}`
                        : ""}
                      {received > 0
                        ? ` · Paid ₹${paidAmt.toLocaleString("en-IN")} · Payable left ₹${payRem.toLocaleString("en-IN")}`
                        : ""}{" "}
                      · {companies.find((c) => c.id === p.company_id)?.short} · Supplier:{" "}
                      {p.supplier_name}
                      {p.product_id ? "" : " · No catalog product linked"}
                    </p>
                    {(() => {
                      const invoiceNo =
                        uploaded?.invoiceNumber ||
                        meta.invoiceNumber ||
                        invoiceNumberFromFileName(uploaded?.name || meta.documentName);
                      const ewayNo = uploaded?.ewayBillNumber || meta.ewayBillNumber;
                      const batchNo = uploaded?.batchNumber || meta.batchNumber || invoiceNo;
                      const invDate = uploaded?.invoiceDate || meta.invoiceDate;
                      const invAmt =
                        uploaded?.invoiceAmount ??
                        meta.invoiceAmount ??
                        (received > 0 ? Number(p.total_amount) || undefined : undefined);
                      const hasInvoiceBits =
                        uploaded ||
                        meta.documentName ||
                        invoiceNo ||
                        ewayNo ||
                        batchNo ||
                        invDate;
                      if (!hasInvoiceBits) return null;
                      return (
                        <div className="mt-1.5 space-y-0.5 text-[10px]">
                          {(uploaded || meta.documentName) && (
                            <p className="font-semibold text-muted-foreground">
                              Receive note: {uploaded?.name || meta.documentName}
                              {" · "}
                              Store PDFs in Documents
                            </p>
                          )}
                          <p className="text-muted-foreground font-medium leading-relaxed">
                            {invoiceNo ? (
                              <>
                                Invoice No.{" "}
                                <span className="text-foreground font-bold">{invoiceNo}</span>
                              </>
                            ) : null}
                            {ewayNo ? (
                              <>
                                {invoiceNo ? " · " : ""}
                                e-Way{" "}
                                <span className="text-foreground font-bold">{ewayNo}</span>
                              </>
                            ) : null}
                            {batchNo ? (
                              <>
                                {invoiceNo || ewayNo ? " · " : ""}
                                Batch{" "}
                                <span className="text-foreground font-bold">{batchNo}</span>
                              </>
                            ) : null}
                            {invDate ? (
                              <>
                                {" · "}
                                Date <span className="text-foreground font-bold">{invDate}</span>
                              </>
                            ) : null}
                            {invAmt !== undefined && Number(invAmt) > 0 ? (
                              <>
                                {" · "}
                                Amount{" "}
                                <span className="text-foreground font-bold">
                                  ₹{Number(invAmt).toLocaleString("en-IN")}
                                </span>
                              </>
                            ) : null}
                          </p>
                        </div>
                      );
                    })()}
                  </div>
                </button>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`status ${statusClass}`}>{statusLabel}</span>
                  {received > 0 && (
                    <span
                      className={`status ${
                        payStatus === "Fully paid"
                          ? "success"
                          : payStatus === "Partially paid"
                            ? "warning"
                            : "brand"
                      }`}
                    >
                      {payStatus}
                    </span>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs font-semibold gap-1.5"
                    onClick={() => handleViewPurchaseOrder(p)}
                  >
                    <Eye className="size-3.5" />
                    {uploaded ? "Download / Print PDF" : "Download / Print PO"}
                  </Button>
                  {p.status === "Requested" &&
                    (hasPermission("purchases.create") || isSuperAdmin) && (
                      <Button
                        size="sm"
                        className="h-7 text-xs font-semibold"
                        onClick={() => void handleMarkPoSent(p)}
                      >
                        Mark sent to supplier
                      </Button>
                    )}
                  {p.status === "In transit" &&
                    remaining > 0 &&
                    hasPermission("purchases.receive") && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs font-semibold"
                      onClick={() => openReceiveGoods(p)}
                    >
                      Receive stock
                    </Button>
                  )}
                  {canPaySupplier && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs font-semibold"
                      onClick={() => setSupplierPayPo(p)}
                    >
                      Supplier payment
                    </Button>
                  )}
                  {canEditPurchaseOrder(p) && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 gap-1.5 px-2 text-xs font-semibold"
                      title="Edit Purchase Order"
                      onClick={() => openEditPo(p)}
                    >
                      <Pencil className="size-3.5" />
                      Edit
                    </Button>
                  )}
                  {hasPermission("purchases.create") && (
                    <Button
                      size="icon"
                      variant="ghost"
                      className="size-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                      title={
                        Number(p.received_quantity || 0) > 0 || p.status === "Received"
                          ? "Cannot delete after stock is received"
                          : Number(p.paid_amount || 0) > 0
                            ? "Cannot delete after a payment is recorded"
                            : "Delete purchase order"
                      }
                      aria-label={`Delete purchase order ${p.id}`}
                      disabled={Number(p.received_quantity || 0) > 0 || p.status === "Received" || Number(p.paid_amount || 0) > 0}
                      onClick={() => {
                        setDeleteTarget({
                          type: "Purchase Order",
                          id: p.id,
                          name: `#${p.id} · ${p.product_name} (${p.supplier_name})`,
                          onDelete: async () => {
                            await deletePurchaseOrder(p.id, currentUser?.name);
                            setDbPOs((prev) => prev.filter((x) => x.id !== p.id));
                          },
                        });
                      }}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
          {dbPOs.length === 0 && (
            <p className="p-8 text-center text-muted-foreground">
              No purchase orders yet. Create a PO linked to a catalog product, download/print the
              PDF for the supplier, then mark it sent. Upload PO and invoice files in Documents.
            </p>
          )}
        </section>
      ) : (
        <div className="module-grid">
          {rows.map((o) => (
            <article className="module-item" key={o.id}>
              <span className="avatar size-10 text-xs">
                {o.customer_name.substring(0, 2).toUpperCase()}
              </span>
              <h2 className="mt-4 font-bold">{o.customer_name}</h2>
              <p className="mt-2 text-xs text-muted-foreground">
                {companies.find((c) => c.id === o.company_id)?.short}
              </p>
              <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
                <div>
                  <p className="text-xs font-semibold text-muted-foreground">Order total</p>
                  <p className="mt-1 text-sm font-bold">{money(o.total_amount)}</p>
                </div>
                <span className="status brand">{o.status}</span>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* LEAD DETAILS & INTERACTIVE STAGE SHEET */}
      <Sheet
        open={!!selectedLeadDetails}
        onOpenChange={(open) => !open && setSelectedLeadDetails(null)}
      >
        <SheetContent className="overflow-y-auto max-h-screen">
          <SheetHeader>
            <SheetTitle>{selectedLeadDetails?.business_name || "Lead Details"}</SheetTitle>
            <SheetDescription>Inquiry profile, requirements and stage progression</SheetDescription>
          </SheetHeader>
          {selectedLeadDetails && (
            <div className="mt-6 space-y-6">
              {/* STAGE SELECTOR BAR */}
              <div>
                <p className="text-xs font-bold text-muted-foreground uppercase mb-2">
                  Stage Progression
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {(["New", "Qualified", "Follow-up", "Converted"] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => handleUpdateLeadStage(selectedLeadDetails.id!, st)}
                      className={`py-2 px-2.5 rounded-lg text-xs font-bold text-center border transition-all ${
                        selectedLeadDetails.stage === st
                          ? "bg-primary text-primary-foreground border-primary shadow-xs"
                          : "bg-muted/50 border-border text-muted-foreground hover:bg-muted hover:text-foreground"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {/* CONTACT & COMPANY INFO */}
              <div className="p-4 rounded-xl border border-border bg-card space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Company Entity</span>
                  <span className="text-xs font-bold">
                    {companies.find((c) => c.id === selectedLeadDetails.company_id)?.name ||
                      "All Companies"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Contact Person</span>
                  <span className="text-xs font-bold">{selectedLeadDetails.contact_person}</span>
                </div>
                {selectedLeadDetails.phone && (
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">Phone</span>
                    <div className="flex items-center gap-2">
                      <a
                        href={`tel:${selectedLeadDetails.phone}`}
                        className="text-xs font-mono text-primary hover:underline"
                      >
                        {selectedLeadDetails.phone}
                      </a>
                      <a
                        href={`https://wa.me/${selectedLeadDetails.phone.replace(/[^0-9]/g, "")}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-emerald-600 hover:text-emerald-700"
                        title="WhatsApp"
                      >
                        <MessageSquare className="size-3.5" />
                      </a>
                    </div>
                  </div>
                )}
                {selectedLeadDetails.email && (
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">Email</span>
                    <a
                      href={`mailto:${selectedLeadDetails.email}`}
                      className="text-xs text-primary hover:underline"
                    >
                      {selectedLeadDetails.email}
                    </a>
                  </div>
                )}
                {selectedLeadDetails.city && (
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">City</span>
                    <span className="text-xs font-medium">{selectedLeadDetails.city}</span>
                  </div>
                )}
                {selectedLeadDetails.gstin && (
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">GSTIN</span>
                    <span className="text-xs font-mono">{selectedLeadDetails.gstin}</span>
                  </div>
                )}
              </div>

              {/* COMMERCIAL DETAILS */}
              <div className="p-4 rounded-xl border border-border bg-card space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Deal Value</span>
                  <span className="text-sm font-extrabold text-foreground">
                    {money(selectedLeadDetails.estimated_value || 0)}
                  </span>
                </div>
                {selectedLeadDetails.product_interest && (
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">Product Interest</span>
                    <span className="text-xs font-bold text-foreground">
                      {selectedLeadDetails.product_interest}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Source</span>
                  <span className="text-xs font-medium">
                    {selectedLeadDetails.source === "Referral" && selectedLeadDetails.referred_by
                      ? `Referral · ${selectedLeadDetails.referred_by}`
                      : selectedLeadDetails.source || "Direct"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Priority</span>
                  <span className="text-xs font-bold">
                    {selectedLeadDetails.priority || "Medium"}
                  </span>
                </div>
              </div>

              {/* REQUIREMENTS */}
              {selectedLeadDetails.requirement && (
                <div className="p-4 rounded-xl border border-border bg-muted/30">
                  <p className="text-[11px] font-bold text-muted-foreground uppercase mb-1">
                    Requirement Notes
                  </p>
                  <p className="text-xs text-foreground italic leading-relaxed">
                    {selectedLeadDetails.requirement}
                  </p>
                </div>
              )}

              {/* ACTIONS */}
              <div className="pt-2 space-y-3">
                {selectedLeadDetails.stage === "Converted" ? (
                  <div className="space-y-2">
                    <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between">
                      <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
                        <Check className="size-4" />
                        <span className="text-xs font-bold">Converted to Active Customer</span>
                      </div>
                    </div>
                    <Button
                      type="button"
                      className="w-full h-10 font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                      onClick={() => {
                        setSelectedLeadDetails(null);
                        navigate({ to: "/customers" });
                      }}
                    >
                      <Users className="size-4 mr-2" />
                      View in Customers Workspace →
                    </Button>
                  </div>
                ) : hasPermission("leads.convert") ? (
                  <Button
                    type="button"
                    className="w-full h-10 font-bold cursor-pointer"
                    onClick={() => {
                      handleConvertLead(selectedLeadDetails);
                    }}
                  >
                    <UserCheck className="size-4 mr-2" />
                    Convert to Active Customer
                  </Button>
                ) : null}
                {canEditLead(currentUser?.role, {
                  sales: selectedLeadDetails.sales_edits || 0,
                  supervisor: selectedLeadDetails.supervisor_edits || 0,
                }) && (
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full h-9 font-bold text-xs gap-1.5 cursor-pointer"
                    onClick={() => openEditLead(selectedLeadDetails)}
                  >
                    <Pencil className="size-3.5" />
                    {currentUser?.role === "super_admin"
                      ? "Edit lead"
                      : `Edit lead (${2 - (currentUser?.role === "sales" ? selectedLeadDetails.sales_edits || 0 : selectedLeadDetails.supervisor_edits || 0)} left)`}
                  </Button>
                )}
                {(currentUser?.role === "sales" || currentUser?.role === "supervisor") &&
                  !canEditLead(currentUser.role, {
                    sales: selectedLeadDetails.sales_edits || 0,
                    supervisor: selectedLeadDetails.supervisor_edits || 0,
                  }) && (
                    <p className="text-[11px] text-muted-foreground text-center">
                      Edit limit reached (2/2)
                    </p>
                  )}
                {isSuperAdmin && (
                  <Button
                    type="button"
                    variant="destructive"
                    className="w-full h-9 font-bold text-xs gap-1.5 cursor-pointer"
                    onClick={() => {
                      const lead = selectedLeadDetails;
                      if (!lead) return;
                      setDeleteTarget({
                        type: "Lead",
                        id: lead.id || lead.business_name,
                        name: `${lead.business_name} (${lead.contact_person})`,
                        onDelete: async () => {
                          if (lead.id) await deleteLead(lead.id, currentUser?.name);
                          setDbLeads((prev) => prev.filter((x) => x.id !== lead.id));
                          setSelectedLeadDetails(null);
                        },
                      });
                    }}
                  >
                    <Trash2 className="size-3.5" />
                    Delete Lead (Super Admin)
                  </Button>
                )}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* LEAD CREATION SHEET */}
      <Sheet
        open={leadModal}
        onOpenChange={(open) => {
          setLeadModal(open);
          if (!open) {
            resetLeadForm();
            setSalesLeadMore(false);
          }
        }}
      >
        <SheetContent className="overflow-y-auto max-h-screen">
          <SheetHeader>
            <SheetTitle>{editingLeadId ? "Edit lead" : "Add lead"}</SheetTitle>
            <SheetDescription>
              {currentUser?.role === "sales"
                ? "Just business name and phone — extras are optional."
                : editingLeadId
                  ? "Update this inquiry. Sales and supervisor can each save twice."
                  : "Log a new prospective customer inquiry"}
            </SheetDescription>
          </SheetHeader>
          <form onSubmit={handleCreateLead} className="mt-6 space-y-4">
            {currentUser?.role !== "sales" && (
              <label className="drawer-field">
                Company
                <select
                  required
                  value={leadCompany}
                  onChange={(e) => setLeadCompany(e.target.value)}
                >
                  <option value="all">All Companies</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="drawer-field">
              Business name <span className="text-destructive">*</span>
              <input
                required
                value={leadName}
                onChange={(e) => setLeadName(e.target.value)}
                placeholder="Business or lead name"
              />
            </label>
            <label className="drawer-field">
              Phone number <span className="text-destructive">*</span>
              <input
                type="tel"
                required
                value={leadPhone}
                onChange={(e) => setLeadPhone(e.target.value)}
                placeholder="+91 98..."
              />
            </label>
            {currentUser?.role !== "sales" && (
              <label className="drawer-field">
                Contact person <span className="text-destructive">*</span>
                <input
                  required
                  value={leadContact}
                  onChange={(e) => setLeadContact(e.target.value)}
                  placeholder="Contact person name"
                />
              </label>
            )}
            {(currentUser?.role !== "sales" || salesLeadMore) && (
              <>
                {currentUser?.role === "sales" && (
                  <label className="drawer-field">
                    Contact person
                    <input
                      value={leadContact}
                      onChange={(e) => setLeadContact(e.target.value)}
                      placeholder="Defaults to business name"
                    />
                  </label>
                )}
                <label className="drawer-field">
                  GSTIN
                  <input
                    value={leadGstin}
                    onChange={(e) => setLeadGstin(e.target.value)}
                    placeholder="29AAAAA0000A1Z5"
                  />
                </label>
                <div className="grid grid-cols-[1fr_90px_86px] gap-2.5">
                  <div className="drawer-field min-w-0">
                    <span>Product interest</span>
                    <SearchableSelect
                      value={leadProductInterest}
                      placeholder="Select product"
                      searchPlaceholder="Search inventory..."
                      emptyText="No matching products"
                      onChange={(val) => {
                        setLeadProductInterest(val);
                        const prod = dbProducts.find((p) => p.name === val);
                        if (prod?.unit) setLeadRequiredUnit(prod.unit);
                      }}
                      options={dbProducts.map((p) => ({
                        value: p.name,
                        label: p.name,
                        sublabel: [p.code, p.category].filter(Boolean).join(" \u00b7 ") || undefined,
                        keywords: `${p.name} ${p.code || ""} ${p.category || ""}`,
                      }))}
                    />
                  </div>
                  <label className="drawer-field min-w-0">
                    Req. qty
                    <input
                      type="number"
                      min={1}
                      value={leadRequiredQty}
                      onChange={(e) => setLeadRequiredQty(e.target.value)}
                      placeholder="50"
                    />
                  </label>
                  <label className="drawer-field min-w-0">
                    Unit
                    <select
                      value={leadRequiredUnit}
                      onChange={(e) => setLeadRequiredUnit(e.target.value)}
                    >
                      <option value="kg">kg</option>
                      <option value="L">L</option>
                      <option value="pcs">pcs</option>
                      <option value="box">box</option>
                      <option value="bag">bag</option>
                      <option value="MT">MT</option>
                      <option value="pack">pack</option>
                    </select>
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <label className="drawer-field min-w-0">
                    City
                    <input
                      value={leadCity}
                      onChange={(e) => setLeadCity(e.target.value)}
                      placeholder="Bengaluru"
                    />
                  </label>
                  <label className="drawer-field min-w-0">
                    Estimated value (₹)
                    <input
                      type="number"
                      value={leadEstimatedValue}
                      onChange={(e) => setLeadEstimatedValue(e.target.value)}
                      placeholder="50000"
                    />
                  </label>
                </div>
                <label className="drawer-field">
                  Notes
                  <textarea
                    rows={3}
                    value={leadNotes}
                    onChange={(e) => setLeadNotes(e.target.value)}
                    placeholder="Additional notes or conversation summary..."
                  />
                </label>
              </>
            )}
            {currentUser?.role === "sales" && (
              <button
                type="button"
                onClick={() => setSalesLeadMore((v) => !v)}
                className="text-xs font-semibold text-primary hover:underline cursor-pointer text-left"
              >
                {salesLeadMore ? "Hide extra details" : "More details (optional)"}
              </button>
            )}
            <div className="flex items-center gap-3 pt-3">
              <Button type="submit" className="flex-1">
                {editingLeadId ? "Save changes" : "Save"}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => {
                  setLeadModal(false);
                  resetLeadForm();
                  setSalesLeadMore(false);
                }}
              >
                Cancel
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      {/* CUSTOMER CREATION SHEET */}
      <Sheet
        open={custModal}
        onOpenChange={(open) => {
          setCustModal(open);
          if (!open) setSalesCustMore(false);
        }}
      >
        <SheetContent className="overflow-y-auto max-h-screen">
          <SheetHeader>
            <SheetTitle>Add customer</SheetTitle>
            <SheetDescription>
              {currentUser?.role === "sales"
                ? "Only name and phone needed. Tap Save when done."
                : "Create customer profile directly"}
            </SheetDescription>
          </SheetHeader>
          <form onSubmit={handleCreateCustomer} className="mt-6 space-y-4">
            {currentUser?.role !== "sales" && (
              <label className="drawer-field">
                Company
                <select
                  value={custCompany}
                  onChange={(e) => setCustCompany(e.target.value)}
                >
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="drawer-field">
              {currentUser?.role === "sales" ? "Customer name" : "Legal name"}{" "}
              <span className="text-destructive">*</span>
              <input
                required
                value={custLegalName}
                onChange={(e) => setCustLegalName(e.target.value)}
                placeholder={
                  currentUser?.role === "sales"
                    ? "Shop or customer name"
                    : "Registered business legal name"
                }
              />
            </label>
            <label className="drawer-field">
              Phone number <span className="text-destructive">*</span>
              <input
                type="tel"
                required
                value={custPhone}
                onChange={(e) => setCustPhone(e.target.value)}
                placeholder="10-digit mobile number"
              />
            </label>
            {currentUser?.role !== "sales" && (
              <label className="drawer-field">
                Contact person <span className="text-destructive">*</span>
                <input
                  required
                  value={custContact}
                  onChange={(e) => setCustContact(e.target.value)}
                  placeholder="Primary contact name"
                />
              </label>
            )}
            {(currentUser?.role !== "sales" || salesCustMore) && (
              <>
                {currentUser?.role === "sales" && (
                  <label className="drawer-field">
                    Contact person
                    <input
                      value={custContact}
                      onChange={(e) => setCustContact(e.target.value)}
                      placeholder="Defaults to legal name"
                    />
                  </label>
                )}
                <label className="drawer-field">
                  Trade name
                  <input
                    value={custTradeName}
                    onChange={(e) => setCustTradeName(e.target.value)}
                    placeholder="Doing business as name"
                  />
                </label>
                <label className="drawer-field">
                  Email
                  <input
                    type="email"
                    value={custEmail}
                    onChange={(e) => setCustEmail(e.target.value)}
                    placeholder="accounts@business.com"
                  />
                </label>
                <label className="drawer-field">
                  GSTIN
                  <input
                    value={custGstin}
                    onChange={(e) => setCustGstin(e.target.value)}
                    placeholder="29AAAAA0000A1Z5"
                  />
                </label>
                <label className="drawer-field">
                  Billing address
                  <textarea
                    rows={2}
                    value={custBillingAddress}
                    onChange={(e) => setCustBillingAddress(e.target.value)}
                    placeholder="Registered billing address"
                  />
                </label>
                <label className="drawer-field">
                  Shipping address
                  <textarea
                    rows={2}
                    value={custShippingAddress}
                    onChange={(e) => setCustShippingAddress(e.target.value)}
                    placeholder="Warehouse / delivery address"
                  />
                </label>
                <label className="drawer-field">
                  Customer type
                  <select value={custType} onChange={(e) => setCustType(e.target.value)}>
                    <option value="Wholesale">Wholesale</option>
                    <option value="Retailer">Retailer</option>
                    <option value="Distributor">Distributor</option>
                    <option value="Corporate">Corporate</option>
                    <option value="Institutional">Institutional</option>
                  </select>
                </label>
                {currentUser?.role !== "sales" && (
                  <>
                    <label className="drawer-field">
                      Credit limit (₹)
                      <input
                        type="number"
                        value={custCreditLimit}
                        onChange={(e) => setCustCreditLimit(e.target.value)}
                        placeholder="0"
                      />
                    </label>
                    <label className="drawer-field" htmlFor="cust-credit-days">
                      Credit days
                      <input
                        id="cust-credit-days"
                        name="creditDays"
                        type="number"
                        min={1}
                        value={custCreditDays}
                        onChange={(e) => setCustCreditDays(e.target.value)}
                        placeholder="30"
                      />
                    </label>
                  </>
                )}
              </>
            )}
            {currentUser?.role === "sales" && (
              <button
                type="button"
                onClick={() => setSalesCustMore((v) => !v)}
                className="text-sm font-semibold text-primary hover:underline cursor-pointer text-left min-h-11"
              >
                {salesCustMore ? "Hide extra details" : "+ Address / GST (optional)"}
              </button>
            )}
            <div className="flex items-center gap-3 pt-3">
              <Button type="submit" className="flex-1 min-h-12 text-base font-bold">
                Save customer
              </Button>
              <Button
                type="button"
                variant="outline"
                className="flex-1 min-h-12"
                onClick={() => {
                  setCustModal(false);
                  setSalesCustMore(false);
                }}
              >
                Cancel
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      {/* EDIT CUSTOMER SHEET */}
      <Sheet open={editCustModal} onOpenChange={setEditCustModal}>
        <SheetContent className="overflow-y-auto max-h-screen">
          <SheetHeader>
            <SheetTitle>Edit Customer Profile</SheetTitle>
            <SheetDescription>
              Update phone number, email, address, and contact details for {editCustName}
            </SheetDescription>
          </SheetHeader>
          <form onSubmit={handleUpdateCustomer} className="mt-6 space-y-4">
            <label className="drawer-field">
              Customer / Business Name <span className="text-destructive">*</span>
              <input
                required
                value={editCustName}
                onChange={(e) => setEditCustName(e.target.value)}
                placeholder="Business legal name"
              />
            </label>
            <label className="drawer-field">
              Contact Person
              <input
                value={editCustContact}
                onChange={(e) => setEditCustContact(e.target.value)}
                placeholder="Owner / Procurement Manager"
              />
            </label>
            <label className="drawer-field">
              Phone Number <span className="text-destructive">*</span>
              <input
                type="tel"
                required
                value={editCustPhone}
                onChange={(e) => setEditCustPhone(e.target.value)}
                placeholder="+91 98765 43210"
              />
            </label>
            <label className="drawer-field">
              Email Address
              <input
                type="email"
                value={editCustEmail}
                onChange={(e) => setEditCustEmail(e.target.value)}
                placeholder="contact@business.com"
              />
            </label>
            <label className="drawer-field">
              Full Physical / Billing Address
              <textarea
                rows={3}
                value={editCustAddress}
                onChange={(e) => setEditCustAddress(e.target.value)}
                placeholder="Street address, Area, City, State, PIN code"
              />
            </label>
            <label className="drawer-field">
              Commercial Notes & Terms
              <textarea
                rows={2}
                value={editCustNotes}
                onChange={(e) => setEditCustNotes(e.target.value)}
                placeholder="GSTIN, payment terms, delivery instructions..."
              />
            </label>
            <label className="drawer-field" htmlFor="edit-cust-credit-days">
              Credit days
              <input
                id="edit-cust-credit-days"
                name="creditDays"
                type="number"
                min={1}
                value={editCustCreditDays}
                onChange={(e) => setEditCustCreditDays(e.target.value)}
              />
            </label>
            <label className="drawer-field">
              Account Status
              <select
                value={editCustStatus}
                onChange={(e) => setEditCustStatus(e.target.value as "Active" | "Inactive")}
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </label>
            <div className="flex items-center gap-3 pt-3">
              <Button type="submit" className="flex-1 cursor-pointer">
                Save Changes
              </Button>
              <Button
                type="button"
                variant="outline"
                className="flex-1 cursor-pointer"
                onClick={() => setEditCustModal(false)}
              >
                Cancel
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      {/* INVENTORY PRODUCT DETAIL SHEET */}
      <Sheet
        open={!!selectedInventoryProduct}
        onOpenChange={(open) => !open && setSelectedInventoryProduct(null)}
      >
        <SheetContent className="overflow-y-auto max-h-[100dvh] w-full sm:max-w-xl pb-16">
          <SheetHeader>
            <SheetTitle className="pr-6">
              {selectedInventoryProduct?.name || "Product details"}
            </SheetTitle>
            <SheetDescription>
              Full product profile, stock analysis, batches and COA reports
            </SheetDescription>
          </SheetHeader>
          {selectedInventoryProduct &&
            (() => {
              const p = selectedInventoryProduct;
              const totalStock = p.on_hand;
              const outbound = outboundOrderedQuantity(dbOrders, p);
              const available = availableFromStock(totalStock, outbound);
              const low = available < p.reorder_level;
              const nameKey = p.name.trim().toLowerCase();
              const codeKey = p.code.trim().toLowerCase();
              const relatedOrders = dbOrders
                .filter((o) => {
                  if (
                    p.company_id !== "all" &&
                    o.company_id !== "all" &&
                    o.company_id !== p.company_id
                  ) {
                    return false;
                  }
                  const line = parseOrderItemsSummary(o.items_summary);
                  if (!line) return false;
                  const lineName = line.productName.toLowerCase();
                  return lineName === nameKey || lineName === codeKey;
                })
                .slice(0, 8);
              const cleanCategory =
                String(p.category || "")
                  .replace(/\s*#ws:.*$/i, "")
                  .trim() || "Uncategorized";
              const companyName =
                p.company_id === "all"
                  ? "All companies"
                  : companies.find((c) => c.id === p.company_id)?.name || p.company_id;

              return (
                <div className="mt-5 space-y-5 pb-10">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`status ${low ? "warning" : "success"}`}>
                      {low ? "Low stock" : "Healthy"}
                    </span>
                    <span className="text-[11px] font-mono text-muted-foreground">{p.code}</span>
                    <span className="text-[11px] text-muted-foreground">· {cleanCategory}</span>
                  </div>

                  <section className="rounded-xl border border-border bg-card p-4 space-y-3">
                    <h3 className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                      Product details
                    </h3>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3 text-xs">
                      <div>
                        <dt className="text-muted-foreground">SKU / Code</dt>
                        <dd className="mt-0.5 font-semibold font-mono text-foreground">{p.code}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Category</dt>
                        <dd className="mt-0.5 font-semibold text-foreground">{cleanCategory}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Company</dt>
                        <dd className="mt-0.5 font-semibold text-foreground">{companyName}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Unit</dt>
                        <dd className="mt-0.5 font-semibold text-foreground">{p.unit}</dd>
                      </div>
                      {canViewAmounts && (
                        <>
                          <div>
                            <dt className="text-muted-foreground">Selling price</dt>
                            <dd className="mt-0.5 font-semibold text-foreground">
                              ₹{p.unit_price}/{p.unit}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-muted-foreground">Wholesale price</dt>
                            <dd className="mt-0.5 font-semibold text-foreground">
                              ₹{p.wholesale_price || p.unit_price}/{p.unit}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-muted-foreground">Est. inventory value</dt>
                            <dd className="mt-0.5 font-semibold text-foreground">
                              {money((Number(p.on_hand) || 0) * (Number(p.unit_price) || 0))}
                            </dd>
                          </div>
                        </>
                      )}
                      <div>
                        <dt className="text-muted-foreground">Reserved</dt>
                        <dd className="mt-0.5 font-semibold text-foreground">
                          {p.reserved} {p.unit}
                        </dd>
                      </div>
                    </dl>
                  </section>

                  <section className="rounded-xl border border-border bg-card p-4 space-y-3">
                    <h3 className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                      Stock analysis
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {[
                        { label: "Total", value: totalStock },
                        { label: "Outbound", value: outbound },
                        { label: "Available", value: available, warn: low },
                        { label: "Min reorder", value: p.reorder_level },
                      ].map((m) => (
                        <div
                          key={m.label}
                          className="rounded-lg border border-border/70 bg-muted/20 px-3 py-2"
                        >
                          <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                            {m.label}
                          </p>
                          <p
                            className={`mt-1 text-sm font-bold ${
                              m.warn ? "text-amber-600 dark:text-amber-400" : "text-foreground"
                            }`}
                          >
                            {m.value}
                            <span className="ml-1 text-[10px] font-medium text-muted-foreground">
                              {p.unit}
                            </span>
                          </p>
                        </div>
                      ))}
                    </div>
                    <progress
                      className="stock-track w-full"
                      max={Math.max(totalStock, 1)}
                      value={Math.max(available, 0)}
                      aria-label={`${p.name} available stock`}
                    />
                    <p className="text-[11px] text-muted-foreground">
                      {low
                        ? `Available stock is below the reorder level of ${p.reorder_level} ${p.unit}.`
                        : `Available stock is at or above the reorder level of ${p.reorder_level} ${p.unit}.`}
                    </p>
                  </section>

                  <section className="rounded-xl border border-border bg-card p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                        Demand · recent orders
                      </h3>
                      <span className="text-[11px] text-muted-foreground">
                        {relatedOrders.length} shown
                      </span>
                    </div>
                    {relatedOrders.length === 0 ? (
                      <p className="text-[11px] text-muted-foreground">
                        No matching orders found for this product yet.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {relatedOrders.map((o) => {
                          const line = parseOrderItemsSummary(o.items_summary);
                          return (
                            <li
                              key={o.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/70 bg-muted/15 px-3 py-2 text-[11px]"
                            >
                              <div className="min-w-0">
                                <p className="font-semibold text-foreground truncate">
                                  {o.id} · {o.customer_name}
                                </p>
                                <p className="text-muted-foreground mt-0.5">
                                  {line
                                    ? `${line.quantity} ${p.unit}`
                                    : o.items_summary || "—"}{" "}
                                  · {o.status}
                                </p>
                              </div>
                              {canViewAmounts && (
                                <span className="font-semibold text-foreground shrink-0">
                                  {money(Number(o.total_amount) || 0)}
                                </span>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </section>

                  <section className="rounded-xl border border-border bg-card p-4 space-y-3">
                    <div>
                      <h3 className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                        Stock by batch · analysis report
                      </h3>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        Each inbound qty (e.g. 300 {p.unit}) is tagged to its own batch ID with dates
                        and COA. Different arrival dates stay as separate batch lines.
                      </p>
                    </div>
                    {p.id ? (
                      <ProductBatchesPanel
                        productId={p.id}
                        productName={p.name}
                        tone="inventory"
                        embedded
                        productOnHand={Number(p.on_hand) || 0}
                        productUnit={p.unit}
                        actorRole={currentUser?.role}
                        actorName={currentUser?.name}
                      />
                    ) : (
                      <p className="text-[11px] text-muted-foreground">
                        This product has no catalog id yet, so batch / COA records cannot be loaded.
                      </p>
                    )}
                  </section>
                </div>
              );
            })()}
        </SheetContent>
      </Sheet>

      {/* PRODUCT CREATION SHEET */}
      <Sheet open={prodModal} onOpenChange={setProdModal}>
        <SheetContent className="overflow-y-auto max-h-[100dvh] w-full sm:max-w-lg pb-16">
          <SheetHeader>
            <SheetTitle>Add Product</SheetTitle>
            <SheetDescription>Register a new product in the company catalog</SheetDescription>
          </SheetHeader>
          <form onSubmit={handleCreateProduct} className="mt-6 space-y-4 pb-12">
            <label className="drawer-field">
              Company
              <select value={prodCompany} onChange={(e) => setProdCompany(e.target.value)}>
                <option value="all">All Companies</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="drawer-field">
              Product Code (SKU) <span className="text-destructive">*</span>
              <input
                required
                value={prodCode}
                onChange={(e) => setProdCode(e.target.value)}
                placeholder="e.g. SMP-001"
              />
            </label>
            <label className="drawer-field">
              Product Name <span className="text-destructive">*</span>
              <input
                required
                value={prodName}
                onChange={(e) => setProdName(e.target.value)}
                placeholder="e.g. Skimmed milk powder"
              />
            </label>
            <label className="drawer-field">
              Category <span className="text-destructive">*</span>
              <input
                required
                value={prodCategory}
                onChange={(e) => setProdCategory(e.target.value)}
                placeholder="e.g. Dairy"
              />
            </label>
            <label className="drawer-field">
              Unit <span className="text-destructive">*</span>
              <select
                value={isCustomProdUnit ? "custom" : prodUnit}
                onChange={(e) => {
                  if (e.target.value === "custom") {
                    setIsCustomProdUnit(true);
                    setCustomProdUnit("");
                  } else {
                    setIsCustomProdUnit(false);
                    setProdUnit(e.target.value);
                  }
                }}
              >
                {PRESET_UNITS.map((u) => (
                  <option key={u.value} value={u.value}>
                    {u.label}
                  </option>
                ))}
                <option value="custom">+ Custom Unit...</option>
              </select>
              {isCustomProdUnit && (
                <div className="mt-1 flex items-center gap-1.5 animate-in fade-in">
                  <input
                    type="text"
                    required
                    value={customProdUnit}
                    onChange={(e) => {
                      setCustomProdUnit(e.target.value);
                      setProdUnit(e.target.value);
                    }}
                    placeholder="e.g. rolls, bundles"
                    className="w-full text-xs font-semibold h-8 px-2.5 rounded border border-primary bg-background focus:ring-1 focus:ring-primary"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setIsCustomProdUnit(false);
                      setProdUnit("kg");
                    }}
                    className="text-[10px] font-bold text-muted-foreground hover:text-foreground px-1.5 py-1 rounded border border-border bg-muted/40 cursor-pointer shrink-0"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="drawer-field">
                Selling Price (₹) <span className="text-destructive">*</span>
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  required
                  placeholder="e.g. 350"
                  value={prodPrice}
                  onChange={(e) => setProdPrice(e.target.value)}
                />
                <span className="text-[10px] text-muted-foreground mt-0.5">
                  Retail / catalog rate
                </span>
              </label>
              <label className="drawer-field">
                Wholesale Price (₹) <span className="text-destructive">*</span>
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  required
                  placeholder="e.g. 300"
                  value={prodWholesalePrice}
                  onChange={(e) => setProdWholesalePrice(e.target.value)}
                />
                <span className="text-[10px] text-muted-foreground mt-0.5">Bulk / dealer rate</span>
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="drawer-field">
                Initial Stock
                <input
                  type="number"
                  required
                  value={prodOnHand}
                  onChange={(e) => setProdOnHand(e.target.value)}
                />
              </label>
              <label className="drawer-field">
                Min Reorder Level
                <input
                  type="number"
                  required
                  placeholder="e.g. 50"
                  value={prodReorder}
                  onChange={(e) => setProdReorder(e.target.value)}
                />
              </label>
            </div>
            <Button type="submit" className="w-full mt-6">
              Save Product
            </Button>
          </form>
        </SheetContent>
      </Sheet>

      {/* INBOUND STOCK ADJUSTMENT SHEET */}
      <Sheet open={inboundModal} onOpenChange={setInboundModal}>
        <SheetContent className="overflow-y-auto max-h-[100dvh] w-full sm:max-w-lg pb-16">
          <SheetHeader>
            <SheetTitle>Inbound Stock Receipt</SheetTitle>
            <SheetDescription>
              Record received inventory and update minimum reorder threshold
            </SheetDescription>
          </SheetHeader>
          <form onSubmit={handleInboundStock} className="mt-6 space-y-4 pb-12">
            <div className="drawer-field">
              <span>
                Select Product <span className="text-destructive">*</span>
              </span>
              <SearchableSelect
                required
                value={inboundProductId}
                placeholder="-- Choose Product --"
                searchPlaceholder="Search product by name or code..."
                emptyText="No matching products"
                onChange={(val) => {
                  setInboundProductId(val);
                  const p = dbProducts.find((x) => x.id === val);
                  if (p) setInboundReorder(String(p.reorder_level || 20));
                }}
                options={dbProducts.map((p) => ({
                  value: p.id || "",
                  label: `${p.name} (${p.code}) · Current On-Hand: ${p.on_hand} ${p.unit}`,
                  keywords: `${p.name} ${p.code} ${p.category} ${p.unit}`,
                }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="drawer-field">
                Inbound Quantity Received <span className="text-destructive">*</span>
                <input
                  type="number"
                  required
                  min="1"
                  value={inboundQty}
                  onChange={(e) => setInboundQty(e.target.value)}
                  placeholder="50"
                />
              </label>
              <label className="drawer-field">
                Min Reorder Level
                <input
                  type="number"
                  required
                  value={inboundReorder}
                  onChange={(e) => setInboundReorder(e.target.value)}
                  placeholder="20"
                />
              </label>
            </div>
            <label className="drawer-field">
              Inbound Notes / Supplier Reference
              <textarea
                rows={2}
                value={inboundNotes}
                onChange={(e) => setInboundNotes(e.target.value)}
                placeholder="e.g. GRN-9912 received from factory shipment"
              />
            </label>
            <Button type="submit" className="w-full mt-4 font-bold text-xs">
              Confirm Inbound Stock
            </Button>
          </form>
        </SheetContent>
      </Sheet>

      {/* EDIT EXISTING STOCK ADJUSTMENT SHEET */}
      <Sheet open={editStockModal} onOpenChange={setEditStockModal}>
        <SheetContent className="overflow-y-auto max-h-[100dvh] w-full sm:max-w-lg pb-16">
          <SheetHeader>
            <SheetTitle>Edit Existing Stock & Reorder</SheetTitle>
            <SheetDescription>
              Directly edit the on-hand quantity, minimum reorder threshold, and unit price for this
              product
            </SheetDescription>
          </SheetHeader>

          {editStockProduct && (
            <form onSubmit={handleUpdateStock} className="mt-6 space-y-4 pb-12">
              {/* Product Info Banner */}
              <div className="p-3 rounded-xl bg-muted/40 border border-border space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-foreground text-sm">{editStockProduct.name}</span>
                  <span className="eyebrow !text-[9px]">{editStockProduct.code}</span>
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    {companies.find((c) => c.id === editStockProduct.company_id)?.name ||
                      "All Companies"}
                  </span>
                  <span>Category: {editStockProduct.category}</span>
                </div>
                {(() => {
                  const outbound = outboundOrderedQuantity(dbOrders, editStockProduct);
                  if (outbound <= 0) return null;
                  return (
                    <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium pt-1 border-t border-border/50">
                      ⚠️ {outbound} {editStockProduct.unit} outbound on active orders
                    </p>
                  );
                })()}
              </div>

              {/* Product Selector to switch products inside the drawer */}
              <label className="drawer-field">
                Select Product to Edit
                <select
                  value={editStockProduct.id}
                  onChange={(e) => {
                    const selected = dbProducts.find((p) => p.id === e.target.value);
                    if (selected) openEditStock(selected);
                  }}
                >
                  {dbProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.code}) · Current: {p.on_hand} {p.unit}
                    </option>
                  ))}
                </select>
              </label>

              {/* On-Hand Stock Input with live delta */}
              <div className="space-y-1.5">
                <label className="drawer-field">
                  Physical On-Hand Stock Quantity ({editStockUnit}){" "}
                  <span className="text-destructive">*</span>
                  <input
                    type="number"
                    step="any"
                    required
                    min="0"
                    value={editStockOnHand}
                    onChange={(e) => setEditStockOnHand(e.target.value)}
                    placeholder="e.g. 150"
                  />
                </label>
                {(() => {
                  const current = Number(editStockProduct.on_hand) || 0;
                  const entered = parseFloat(editStockOnHand);
                  if (isNaN(entered)) return null;
                  const delta = entered - current;
                  const outbound = outboundOrderedQuantity(dbOrders, editStockProduct);
                  const resultingAvail = Math.max(0, availableFromStock(entered, outbound));
                  return (
                    <div className="p-2.5 rounded-lg bg-card border border-border/70 flex items-center justify-between text-xs">
                      <div>
                        <span className="text-muted-foreground block text-[10px]">
                          Previous on-hand: {current} {editStockUnit}
                        </span>
                        <span className="text-muted-foreground block text-[10px]">
                          Resulting available:{" "}
                          <strong className="text-foreground">
                            {resultingAvail} {editStockUnit}
                          </strong>
                        </span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-bold font-mono ${
                          delta > 0
                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                            : delta < 0
                              ? "bg-destructive/10 text-destructive"
                              : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {delta > 0 ? `+${delta}` : delta} {editStockUnit}
                      </span>
                    </div>
                  );
                })()}
              </div>

              {/* Selling Price & Wholesale Price */}
              <div className="grid grid-cols-2 gap-3">
                <label className="drawer-field">
                  Selling Price (₹) <span className="text-destructive">*</span>
                  <input
                    type="number"
                    step="any"
                    min="0.01"
                    required
                    value={editStockUnitPrice}
                    onChange={(e) => setEditStockUnitPrice(e.target.value)}
                    placeholder="e.g. 350"
                  />
                  <span className="text-[10px] text-muted-foreground mt-0.5">
                    Retail / catalog rate
                  </span>
                </label>
                <label className="drawer-field">
                  Wholesale Price (₹) <span className="text-destructive">*</span>
                  <input
                    type="number"
                    step="any"
                    min="0.01"
                    required
                    value={editStockWholesalePrice}
                    onChange={(e) => setEditStockWholesalePrice(e.target.value)}
                    placeholder="e.g. 300"
                  />
                  <span className="text-[10px] text-muted-foreground mt-0.5">
                    Bulk / dealer rate
                  </span>
                </label>
              </div>

              {/* Min Reorder Level */}
              <label className="drawer-field">
                Min Reorder Level
                <input
                  type="number"
                  step="any"
                  required
                  min="0"
                  value={editStockReorder}
                  onChange={(e) => setEditStockReorder(e.target.value)}
                  placeholder="20"
                />
              </label>

              {/* Unit of measure */}
              <label className="drawer-field">
                Unit of Measure
                <select
                  value={isCustomEditStockUnit ? "custom" : editStockUnit}
                  onChange={(e) => {
                    if (e.target.value === "custom") {
                      setIsCustomEditStockUnit(true);
                      setCustomEditStockUnit("");
                    } else {
                      setIsCustomEditStockUnit(false);
                      setEditStockUnit(e.target.value);
                    }
                  }}
                >
                  {PRESET_UNITS.map((u) => (
                    <option key={u.value} value={u.value}>
                      {u.label}
                    </option>
                  ))}
                  <option value="custom">+ Custom Unit...</option>
                </select>
                {isCustomEditStockUnit && (
                  <div className="mt-1 flex items-center gap-1.5 animate-in fade-in">
                    <input
                      type="text"
                      required
                      value={customEditStockUnit}
                      onChange={(e) => {
                        setCustomEditStockUnit(e.target.value);
                        setEditStockUnit(e.target.value);
                      }}
                      placeholder="e.g. rolls, bundles"
                      className="w-full text-xs font-semibold h-8 px-2.5 rounded border border-primary bg-background focus:ring-1 focus:ring-primary"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomEditStockUnit(false);
                        setEditStockUnit("kg");
                      }}
                      className="text-[10px] font-bold text-muted-foreground hover:text-foreground px-1.5 py-1 rounded border border-border bg-muted/40 cursor-pointer shrink-0"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </label>

              {/* Adjustment Reason */}
              <label className="drawer-field">
                Reason for Stock Edit
                <select
                  value={editStockReason}
                  onChange={(e) => setEditStockReason(e.target.value)}
                >
                  <option value="Physical inventory recount / audit">
                    Physical inventory recount / audit
                  </option>
                  <option value="Correction of initial entry mistake">
                    Correction of initial entry mistake
                  </option>
                  <option value="Damaged / expired goods written off">
                    Damaged / expired goods written off
                  </option>
                  <option value="Discrepancy found during warehouse check">
                    Discrepancy found during warehouse check
                  </option>
                  <option value="Customer return restocked">Customer return restocked</option>
                  <option value="Supplier goods reconciliation">
                    Supplier goods reconciliation
                  </option>
                  <option value="Other / Custom reason">Other / Custom reason</option>
                </select>
              </label>

              {/* Specific Notes */}
              <label className="drawer-field">
                Audit Notes / Remarks
                <textarea
                  rows={2}
                  value={editStockNotes}
                  onChange={(e) => setEditStockNotes(e.target.value)}
                  placeholder="Optional details, e.g. Recounted by store manager, batch discrepancy corrected"
                />
              </label>

              <div className="flex items-center gap-3 pt-3">
                <Button type="submit" className="flex-1 cursor-pointer font-bold text-xs">
                  Save Stock Updates
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1 cursor-pointer text-xs"
                  onClick={() => setEditStockModal(false)}
                >
                  Cancel
                </Button>
              </div>
            </form>
          )}
        </SheetContent>
      </Sheet>

      {/* CUSTOMER DETAILS DOSSIER PAGE */}
      {module === "customers" && customerId && selectedCustomerDetails && (
        <section className="customer-dossier-page mt-5">
          <div className="customer-dossier-identity mb-5 flex items-center gap-3.5 min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-xs">
            <span className="avatar customer-dossier-avatar size-14 text-sm font-bold shrink-0 bg-primary/10 text-primary border border-primary/20">
              {selectedCustomerDetails.initials}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="status success text-xs font-semibold py-0.5 px-2.5">
                  {selectedCustomerDetails.status}
                </span>
                <span className="text-xs font-semibold text-muted-foreground truncate">
                  {companies.find((c) => c.id === selectedCustomerDetails.company_id)?.short ||
                    companies.find((c) => c.id === selectedCustomerDetails.company_id)?.name ||
                    "Avighna Group"}
                </span>
              </div>
              <p
                className="customer-dossier-meta text-xs text-muted-foreground mt-1.5 font-mono"
                title={selectedCustomerDetails.id || undefined}
              >
                {selectedCustomerDetails.id
                  ? `ID ${selectedCustomerDetails.id.slice(0, 8)}…`
                  : "ID —"}
              </p>
            </div>
          </div>

          <div className="customer-dossier-body">
              {/* Primary Action Bar */}
              <div className="customer-dossier-actions flex items-center gap-3 flex-wrap pb-3 border-b border-border/40">
                <Button
                  size="sm"
                  className="h-9 px-3.5 text-xs font-semibold cursor-pointer shadow-xs gap-1.5"
                  onClick={() => {
                    const cust = selectedCustomerDetails;
                    if (!cust) return;
                    navigateToCreateOrder({
                      customerName: cust.name,
                      companyId: cust.company_id,
                      notes: `Direct order created for ${cust.name}`,
                    });
                  }}
                >
                  <Plus className="size-3.5" />
                  New Order
                </Button>

                <Button
                  size="sm"
                  variant="outline"
                  className="h-9 px-3.5 text-xs font-semibold hover:border-primary cursor-pointer shadow-xs gap-1.5 bg-background text-foreground"
                  onClick={() => {
                    if (selectedCustomerDetails) openEditCustomer(selectedCustomerDetails);
                  }}
                >
                  <Pencil className="size-3.5 text-primary" />
                  Edit Profile
                </Button>

                {currentUser?.role === "sales" && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-9 px-3.5 text-xs font-semibold hover:border-primary cursor-pointer shadow-xs gap-1.5 bg-background text-foreground"
                    onClick={() => {
                      const cust = selectedCustomerDetails;
                      navigate({
                        to: "/field-visits",
                        search: {
                          customer: cust.name,
                          company: cust.company_id,
                          log: "1",
                        } as unknown as Record<string, string>,
                      });
                    }}
                  >
                    <MapPin className="size-3.5 text-muted-foreground" />
                    Log Visit
                  </Button>
                )}

                {isSuperAdmin && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-9 px-3 text-xs font-semibold text-destructive hover:bg-destructive/10 cursor-pointer ml-auto gap-1.5"
                    onClick={() => {
                      const cust = selectedCustomerDetails;
                      if (!cust) return;
                      setDeleteTarget({
                        type: "Customer Account",
                        id: cust.id || cust.name,
                        name: cust.name,
                        onDelete: async () => {
                          await deleteCustomer(cust.id || cust.name, currentUser?.name);
                          setDbCustomers((prev) =>
                            prev.filter((x) => (x.id || x.name) !== (cust.id || cust.name)),
                          );
                          navigate({ to: "/customers" });
                        },
                      });
                    }}
                  >
                    <Trash2 className="size-3.5" />
                    Delete
                  </Button>
                )}
              </div>

              {/* Contact Information & Profile Card */}
              {(() => {
                const dossierLead = dbLeads.find(
                  (l) =>
                    l.converted_customer_id === selectedCustomerDetails.id ||
                    (l.business_name &&
                      l.business_name.toLowerCase() ===
                        selectedCustomerDetails.name.toLowerCase()) ||
                    (l.contact_person &&
                      selectedCustomerDetails.contact_person &&
                      l.contact_person.toLowerCase() ===
                        selectedCustomerDetails.contact_person.toLowerCase()),
                );
                const dispPhone = selectedCustomerDetails.phone || dossierLead?.phone || "";
                const dispEmail = selectedCustomerDetails.email || dossierLead?.email || "";
                const dispAddress = selectedCustomerDetails.address || dossierLead?.city || "";
                const dispContact =
                  selectedCustomerDetails.contact_person || dossierLead?.contact_person || "";
                const dispNotes =
                  selectedCustomerDetails.notes ||
                  (dossierLead
                    ? [
                        dossierLead.requirement ? `Requirement: ${dossierLead.requirement}` : "",
                        dossierLead.source ? `Source: ${dossierLead.source}` : "",
                        dossierLead.gstin ? `GSTIN: ${dossierLead.gstin}` : "",
                        dossierLead.notes ? `Lead notes: ${dossierLead.notes}` : "",
                      ]
                        .filter(Boolean)
                        .join(" · ")
                    : "");

                return (
                  <div className="p-4 sm:p-5 rounded-2xl border border-border bg-card space-y-4 shadow-xs">
                    <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <Building2 className="size-3.5 text-primary" /> Contact & Company Details
                      </h4>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2.5 text-xs font-semibold text-primary hover:bg-primary/10 cursor-pointer"
                        onClick={() => openEditCustomer(selectedCustomerDetails)}
                      >
                        <Pencil className="size-3 mr-1" /> Edit
                      </Button>
                    </div>

                    <div className="customer-dossier-facts grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                      {/* Contact Person */}
                      <div className="p-3 rounded-xl bg-muted/30 border border-border/50 min-w-0">
                        <span className="text-muted-foreground block text-[11px] font-medium flex items-center gap-1.5 mb-1">
                          <Users className="size-3.5 text-primary" /> Contact Person
                        </span>
                        {dispContact ? (
                          <span className="font-bold text-foreground text-sm">{dispContact}</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openEditCustomer(selectedCustomerDetails)}
                            className="text-xs text-amber-600 dark:text-amber-400 font-semibold hover:underline cursor-pointer"
                          >
                            + Add Contact Person
                          </button>
                        )}
                      </div>

                      {/* Phone Number */}
                      <div className="p-3 rounded-xl bg-muted/30 border border-border/50">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-muted-foreground text-[11px] font-medium flex items-center gap-1.5">
                            <Phone className="size-3.5 text-primary" /> Phone Number
                          </span>
                          {dispPhone && (
                            <button
                              type="button"
                              onClick={() => handleCopy(dispPhone, "phone")}
                              className="text-[10px] text-muted-foreground hover:text-foreground flex items-center gap-1 cursor-pointer"
                              title="Copy phone"
                            >
                              <Copy className="size-2.5" />
                              {copiedField === "phone" ? "Copied" : "Copy"}
                            </button>
                          )}
                        </div>
                        {dispPhone ? (
                          <div className="flex items-center gap-2 flex-wrap">
                            <a
                              href={`tel:${dispPhone}`}
                              className="font-bold text-foreground hover:text-primary text-sm font-mono whitespace-nowrap"
                            >
                              {dispPhone}
                            </a>
                            <a
                              href={`https://wa.me/${dispPhone.replace(/[^0-9]/g, "")}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[10px] px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold hover:bg-emerald-500/20 whitespace-nowrap"
                            >
                              WhatsApp
                            </a>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openEditCustomer(selectedCustomerDetails)}
                            className="text-xs text-amber-600 dark:text-amber-400 font-semibold hover:underline cursor-pointer"
                          >
                            + Add Phone Number
                          </button>
                        )}
                      </div>

                      {/* Email Address */}
                      <div className="p-3 rounded-xl bg-muted/30 border border-border/50">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-muted-foreground text-[11px] font-medium flex items-center gap-1.5">
                            <Mail className="size-3.5 text-primary" /> Email Address
                          </span>
                          {dispEmail && (
                            <button
                              type="button"
                              onClick={() => handleCopy(dispEmail, "email")}
                              className="text-[10px] text-muted-foreground hover:text-foreground flex items-center gap-1 cursor-pointer"
                              title="Copy email"
                            >
                              <Copy className="size-2.5" />
                              {copiedField === "email" ? "Copied" : "Copy"}
                            </button>
                          )}
                        </div>
                        {dispEmail ? (
                          <a
                            href={`mailto:${dispEmail}`}
                            className="font-semibold text-foreground hover:text-primary text-xs truncate block"
                            title={dispEmail}
                          >
                            {dispEmail}
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openEditCustomer(selectedCustomerDetails)}
                            className="text-xs text-amber-600 dark:text-amber-400 font-semibold hover:underline cursor-pointer"
                          >
                            + Add Email Address
                          </button>
                        )}
                      </div>

                      {/* Company / Entity */}
                      <div className="p-3 rounded-xl bg-muted/30 border border-border/50">
                        <span className="text-muted-foreground block text-[11px] font-medium flex items-center gap-1.5 mb-1">
                          <Building2 className="size-3.5 text-primary" /> Operating Company
                        </span>
                        <span className="font-semibold text-foreground text-xs block">
                          {companies.find((c) => c.id === selectedCustomerDetails.company_id)
                            ?.name || "Avighna Group"}
                        </span>
                      </div>
                    </div>

                    {/* Full Address */}
                    <div className="p-3 rounded-xl bg-muted/30 border border-border/50">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-muted-foreground text-[11px] font-medium flex items-center gap-1.5">
                          <MapPin className="size-3.5 text-primary" /> Billing / Delivery Address
                        </span>
                        {dispAddress && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleCopy(dispAddress, "address")}
                              className="text-[10px] text-muted-foreground hover:text-foreground flex items-center gap-1 cursor-pointer"
                              title="Copy address"
                            >
                              <Copy className="size-2.5" />
                              {copiedField === "address" ? "Copied" : "Copy"}
                            </button>
                            <a
                              href={`https://maps.google.com/?q=${encodeURIComponent(dispAddress)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[10px] text-primary hover:underline flex items-center gap-0.5 font-semibold"
                            >
                              <ExternalLink className="size-2.5" /> Maps
                            </a>
                          </div>
                        )}
                      </div>
                      {dispAddress ? (
                        <p className="font-medium text-foreground text-xs whitespace-pre-line leading-relaxed">
                          {dispAddress}
                        </p>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openEditCustomer(selectedCustomerDetails)}
                          className="text-xs text-amber-600 dark:text-amber-400 font-semibold hover:underline cursor-pointer"
                        >
                          + Add Address
                        </button>
                      )}
                    </div>

                    {/* Notes & Commercial Terms - Distinct Separate Cards */}
                    {(() => {
                      const commercialItems: { label: string; value: string }[] = [];
                      const knownKeys = new Set<string>();

                      // Parse pieces from dispNotes separated by · or \n
                      if (dispNotes) {
                        const rawParts = dispNotes.split(/\s*[·\n]\s*/).filter(Boolean);
                        rawParts.forEach((part) => {
                          let clean = part.trim();
                          if (!clean) return;

                          // Handle "Requirement: Product Interest: Skimmed Milk Powder."
                          if (clean.toLowerCase().startsWith("requirement: product interest:")) {
                            clean = clean.replace(
                              /^requirement:\s*product interest:\s*/i,
                              "Product Interest: ",
                            );
                          } else if (clean.toLowerCase().startsWith("requirement:")) {
                            clean = clean.replace(/^requirement:\s*/i, "");
                          }

                          const match = clean.match(/^([A-Za-z0-9\s()&/-]+?):\s*(.+)$/);
                          if (match && match[1] && match[2]) {
                            let key = match[1].trim();
                            const val = match[2].trim().replace(/\.$/, "");

                            // Normalize key names
                            const keyLower = key.toLowerCase();
                            if (keyLower === "est") key = "Estimated Value";
                            else if (keyLower === "notes" || keyLower === "lead notes")
                              key = "Notes & Specs";
                            else if (keyLower === "city") key = "City / Region";
                            else if (keyLower === "type") key = "Customer Type";
                            else if (keyLower === "expected") key = "Expected Volume";
                            else if (keyLower === "priority") key = "Priority Level";
                            else if (keyLower === "source") key = "Lead Source";

                            if (!knownKeys.has(key.toLowerCase())) {
                              knownKeys.add(key.toLowerCase());
                              commercialItems.push({ label: key, value: val });
                            }
                          } else {
                            commercialItems.push({ label: "Special Requirement", value: clean });
                          }
                        });
                      }

                      // Supplement from dossierLead if not yet added
                      if (dossierLead) {
                        if (dossierLead.product_interest && !knownKeys.has("product interest")) {
                          commercialItems.unshift({
                            label: "Product Interest",
                            value: dossierLead.product_interest,
                          });
                          knownKeys.add("product interest");
                        }
                        if (
                          canViewAmounts &&
                          dossierLead.estimated_value &&
                          !knownKeys.has("estimated value")
                        ) {
                          commercialItems.push({
                            label: "Estimated Value",
                            value: money(Number(dossierLead.estimated_value)),
                          });
                          knownKeys.add("estimated value");
                        }
                        if (
                          dossierLead.priority &&
                          !knownKeys.has("priority level") &&
                          !knownKeys.has("priority")
                        ) {
                          commercialItems.push({
                            label: "Priority Level",
                            value: dossierLead.priority,
                          });
                          knownKeys.add("priority level");
                        }
                        if (
                          dossierLead.source &&
                          !knownKeys.has("lead source") &&
                          !knownKeys.has("source")
                        ) {
                          commercialItems.push({
                            label: "Lead Source",
                            value: dossierLead.source,
                          });
                          knownKeys.add("lead source");
                        }
                        if (
                          dossierLead.expected_quantity &&
                          !knownKeys.has("expected volume") &&
                          !knownKeys.has("expected")
                        ) {
                          commercialItems.push({
                            label: "Expected Volume",
                            value: dossierLead.expected_quantity,
                          });
                          knownKeys.add("expected volume");
                        }
                        if (dossierLead.gstin && !knownKeys.has("gstin")) {
                          commercialItems.push({ label: "GSTIN", value: dossierLead.gstin });
                          knownKeys.add("gstin");
                        }
                      }

                      return (
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="text-muted-foreground block text-[11px] font-bold uppercase tracking-wider">
                              Commercial Notes & Requirements
                            </span>
                            <button
                              type="button"
                              onClick={() => openEditCustomer(selectedCustomerDetails)}
                              className="text-[11px] text-primary font-semibold hover:underline cursor-pointer"
                            >
                              {commercialItems.length > 0 ? "Edit Details" : "+ Add Details"}
                            </button>
                          </div>

                          {commercialItems.length > 0 ? (
                            <div className="customer-dossier-facts grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              {commercialItems.map((item, idx) => {
                                const isEst = item.label.toLowerCase().includes("est");
                                const isProduct = item.label.toLowerCase().includes("product");
                                const isLong = item.value.length > 35;
                                return (
                                  <div
                                    key={idx}
                                    className={`p-3 rounded-xl border transition-colors ${
                                      isLong ? "sm:col-span-2" : ""
                                    } ${
                                      isProduct
                                        ? "bg-primary/5 border-primary/25 shadow-2xs"
                                        : isEst
                                          ? "bg-emerald-500/5 border-emerald-500/25 shadow-2xs"
                                          : "bg-muted/30 border-border/60"
                                    }`}
                                  >
                                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">
                                      {item.label}
                                    </span>
                                    <p
                                      className={`font-bold text-xs ${
                                        isEst
                                          ? "text-emerald-600 dark:text-emerald-400 font-mono text-sm"
                                          : isProduct
                                            ? "text-primary text-sm"
                                            : "text-foreground"
                                      }`}
                                    >
                                      {item.value}
                                    </p>
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <div className="p-3 rounded-xl bg-muted/20 border border-dashed border-border/60 text-xs flex items-center justify-between">
                              <span className="text-muted-foreground text-[11px]">
                                No commercial notes or special requirements recorded.
                              </span>
                              <button
                                type="button"
                                onClick={() => openEditCustomer(selectedCustomerDetails)}
                                className="text-xs text-primary font-semibold hover:underline cursor-pointer"
                              >
                                + Add Notes
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                );
              })()}

              {(() => {
                const cust = selectedCustomerDetails;
                const same = (rec: { customer_id?: string | null; customer_name?: string }) =>
                  Boolean(
                    (cust.id && rec.customer_id === cust.id) ||
                      rec.customer_name?.trim().toLowerCase() === cust.name.trim().toLowerCase(),
                  );
                const invoices = dbInvoices.filter(same);
                const invoiceIds = new Set(invoices.map((i) => i.id));
                const payments = dbPayments.filter(
                  (p) => (cust.id && p.customer_id === cust.id) || invoiceIds.has(p.invoice_id),
                );
                const outstanding = invoices.reduce(
                  (sum, inv) => sum + (Number(inv.remaining_amount) || 0),
                  0,
                );
                const billed = invoices.reduce((sum, inv) => sum + (Number(inv.amount) || 0), 0);
                const paid = payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
                return (
                  <div className="p-4 sm:p-5 rounded-2xl border border-border bg-card space-y-3 shadow-xs">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                      <CreditCard className="size-3.5 text-primary" /> Account & credit
                    </h4>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="p-3 rounded-xl bg-muted/30 border border-border/50">
                        <span className="text-[11px] text-muted-foreground block">Outstanding</span>
                        <span className="font-bold">{money(outstanding)}</span>
                      </div>
                      <div className="p-3 rounded-xl bg-muted/30 border border-border/50">
                        <span className="text-[11px] text-muted-foreground block">Credit days</span>
                        <span className="font-bold">{Number(cust.credit_days) || 30}</span>
                      </div>
                      <div className="p-3 rounded-xl bg-muted/30 border border-border/50">
                        <span className="text-[11px] text-muted-foreground block">Billed</span>
                        <span className="font-bold">{money(billed)}</span>
                      </div>
                      <div className="p-3 rounded-xl bg-muted/30 border border-border/50">
                        <span className="text-[11px] text-muted-foreground block">Paid</span>
                        <span className="font-bold">{money(paid)}</span>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                        Invoices ({invoices.length})
                      </p>
                      {invoices.map((inv) => (
                        <div
                          key={inv.id}
                          className="p-3 rounded-xl border border-border/80 bg-background text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold">{inv.id}</span>
                            <span className="status brand text-[11px]">{inv.status}</span>
                          </div>
                          <p className="mt-1 text-[11px] text-muted-foreground">
                            {inv.created_at?.split("T")[0] || "—"} · {money(Number(inv.amount) || 0)}{" "}
                            · due {inv.due_date || "—"} · outstanding{" "}
                            {money(Number(inv.remaining_amount) || 0)}
                          </p>
                        </div>
                      ))}
                      {invoices.length === 0 && (
                        <p className="text-[11px] text-muted-foreground">None yet.</p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                        Payments ({payments.length})
                      </p>
                      {payments.map((p) => (
                        <div
                          key={p.id || `${p.invoice_id}-${p.amount}`}
                          className="p-3 rounded-xl border border-border/80 bg-background text-xs"
                        >
                          <span className="font-bold">{money(Number(p.amount) || 0)}</span>
                          <p className="mt-1 text-[11px] text-muted-foreground">
                            {p.created_at?.split("T")[0] || "—"} · {p.payment_method} · {p.invoice_id}
                          </p>
                        </div>
                      ))}
                      {payments.length === 0 && (
                        <p className="text-[11px] text-muted-foreground">None recorded.</p>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Order History */}
              <div className="p-4 sm:p-5 rounded-2xl border border-border bg-card space-y-3 shadow-xs">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                    <ShoppingBag className="size-3.5 text-primary" />
                    Sales Orders (
                    {
                      dbOrders.filter(
                        (o) =>
                          (selectedCustomerDetails.id &&
                            o.customer_id === selectedCustomerDetails.id) ||
                          o.customer_name.trim().toLowerCase() ===
                            selectedCustomerDetails.name.trim().toLowerCase(),
                      ).length
                    }
                    )
                  </h4>
                </div>
                <div className="space-y-2">
                  {dbOrders
                    .filter(
                      (o) =>
                        (selectedCustomerDetails.id &&
                          o.customer_id === selectedCustomerDetails.id) ||
                        o.customer_name.trim().toLowerCase() ===
                          selectedCustomerDetails.name.trim().toLowerCase(),
                    )
                    .map((o) => (
                      <div
                        key={o.id}
                        className="p-3 rounded-xl border border-border/80 bg-background flex items-center justify-between text-xs hover:border-primary/40 transition-colors"
                      >
                        <div>
                          <p className="font-bold text-foreground">Order #{o.id}</p>
                          <p className="text-[11px] text-muted-foreground mt-0.5">
                            {o.created_at?.split("T")[0]} · {money(o.total_amount)}
                          </p>
                        </div>
                        <span className="status brand text-[11px] font-semibold">{o.status}</span>
                      </div>
                    ))}
                  {dbOrders.filter(
                    (o) =>
                      (selectedCustomerDetails.id && o.customer_id === selectedCustomerDetails.id) ||
                      o.customer_name.trim().toLowerCase() ===
                        selectedCustomerDetails.name.trim().toLowerCase(),
                  ).length === 0 && (
                    <p className="text-[11px] text-muted-foreground">No orders yet.</p>
                  )}
                </div>
              </div>

              {/* Field Visits History */}
              <div className="p-4 sm:p-5 rounded-2xl border border-border bg-card space-y-3 shadow-xs">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                  <MapPin className="size-3.5 text-primary" />
                  Field Visits (
                  {
                    visibleFieldVisits.filter(
                      (v) => v.customer_name === selectedCustomerDetails.name,
                    ).length
                  }
                  )
                </h4>
                <div className="field-visit-rail flex flex-col items-stretch gap-2.5">
                  {visibleFieldVisits
                    .filter((v) => v.customer_name === selectedCustomerDetails.name)
                    .map((v) => (
                      <button
                        type="button"
                        key={v.id || v.customer_name}
                        className="field-visit-rail-card w-full"
                        onClick={() => setSelectedVisitDetail(v)}
                        title="Open full visit details"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-foreground text-xs">{v.purpose}</span>
                          <span className="text-[11px] text-muted-foreground shrink-0">
                            {v.scheduled_date}
                          </span>
                        </div>
                        <p className="text-[11px] text-muted-foreground line-clamp-2 text-left">
                          {v.outcome_notes || "No outcome notes yet."}
                        </p>
                        <span className="mt-auto text-[11px] font-semibold text-primary self-end">
                          Open →
                        </span>
                      </button>
                    ))}
                </div>
                {visibleFieldVisits.filter(
                  (v) => v.customer_name === selectedCustomerDetails.name,
                ).length === 0 && (
                  <p className="text-[11px] text-muted-foreground">No visits on record.</p>
                )}
              </div>
          </div>
        </section>
      )}

      {/* FIELD VISIT FULL DETAIL — centered popup (not side drawer) */}
      <Sheet
        open={!!selectedVisitDetail}
        onOpenChange={(open) => {
          if (!open) setSelectedVisitDetail(null);
        }}
      >
        <SheetContent
          side="center"
          dismissOnOutside
          className="visit-detail-popup overflow-y-auto p-4 sm:p-5"
        >
          <SheetHeader className="text-left pr-8">
            <SheetTitle className="text-base leading-snug">
              {selectedVisitDetail?.customer_name || "Field visit"}
            </SheetTitle>
            <SheetDescription>
              Full visit record
              {selectedVisitDetail
                ? ` · ${selectedVisitDetail.scheduled_date} · ${selectedVisitDetail.scheduled_time}`
                : ""}
            </SheetDescription>
          </SheetHeader>
          {selectedVisitDetail && (
            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider bg-muted/60 px-2 py-0.5 rounded-md text-muted-foreground">
                  <Building2 className="size-3 text-primary" />
                  {companies.find((c) => c.id === selectedVisitDetail.company_id)?.short || "Firm"}
                </span>
                <span
                  className={`status ${
                    selectedVisitDetail.status === "Completed" ? "success" : "brand"
                  }`}
                >
                  {selectedVisitDetail.status}
                </span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
                  {selectedVisitDetail.purpose}
                </span>
              </div>

              <div className="rounded-xl border border-border bg-card p-4 space-y-2 text-xs">
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">Assigned</span>
                  <strong className="text-foreground text-right">
                    {selectedVisitDetail.assigned_to_name || "—"}
                  </strong>
                </div>
                {selectedVisitDetail.creator_name && (
                  <div className="flex justify-between gap-3">
                    <span className="text-muted-foreground">Logged by</span>
                    <strong className="text-foreground text-right">
                      {selectedVisitDetail.creator_name}
                    </strong>
                  </div>
                )}
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">When</span>
                  <strong className="text-foreground text-right font-mono">
                    {selectedVisitDetail.scheduled_date} · {selectedVisitDetail.scheduled_time}
                  </strong>
                </div>
              </div>

              {selectedVisitDetail.outcome_notes && (
                <div className="rounded-xl border border-border bg-muted/30 p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1.5">
                    Outcome notes
                  </p>
                  <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">
                    {selectedVisitDetail.outcome_notes}
                  </p>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {(() => {
                  const coords = parseMapCoords(
                    selectedVisitDetail.gps_latitude,
                    selectedVisitDetail.gps_longitude,
                  );
                  if (!coords) return null;
                  return (
                    <button
                      type="button"
                      onClick={() => void openMapsAt(coords.lat, coords.lng)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 px-2.5 py-1.5 rounded-lg border border-emerald-500/20 cursor-pointer"
                    >
                      <MapPin className="size-3.5" />
                      GPS {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)} · Open Maps
                    </button>
                  );
                })()}
                {selectedVisitDetail.voice_recording_path ? (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs"
                    onClick={() => playAudioMemo(selectedVisitDetail)}
                  >
                    <Play className="size-3 mr-1" />
                    Play voice memo
                  </Button>
                ) : null}
              </div>

              {selectedVisitDetail.photos && selectedVisitDetail.photos.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Photos ({selectedVisitDetail.photos.length})
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {selectedVisitDetail.photos.map((photoUrl, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setSelectedVisitPhoto(photoUrl)}
                        className="size-16 rounded-xl overflow-hidden border border-border hover:border-primary cursor-pointer"
                      >
                        <img
                          src={photoUrl}
                          alt={`Proof ${idx + 1}`}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            if (e.currentTarget.src !== FALLBACK_PROOF_IMAGE) {
                              e.currentTarget.src = FALLBACK_PROOF_IMAGE;
                            }
                          }}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-2 border-t border-border">
                {(() => {
                  const v = selectedVisitDetail;
                  const isEdited =
                    v.outcome_notes?.includes("[Edited once") ||
                    v.outcome_notes?.includes("[Edited on");
                  const isSalesUser = currentUser?.role === "sales";
                  if (isSalesUser && !isEdited) {
                    return (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs"
                        onClick={() => {
                          openEditVisit(v);
                          setSelectedVisitDetail(null);
                        }}
                      >
                        <Pencil className="size-3 mr-1" />
                        Edit Log (1 time)
                      </Button>
                    );
                  }
                  if (isSuperAdmin) {
                    return (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs"
                        onClick={() => {
                          openEditVisit(v);
                          setSelectedVisitDetail(null);
                        }}
                      >
                        <Pencil className="size-3 mr-1" />
                        Edit Visit
                      </Button>
                    );
                  }
                  return null;
                })()}
                {isSuperAdmin && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-8 text-xs text-destructive hover:bg-destructive/10"
                    onClick={() => {
                      const v = selectedVisitDetail;
                      setDeleteTarget({
                        type: "Field Visit",
                        id: v.id || v.customer_name,
                        name: `${v.customer_name} (${v.purpose})`,
                        onDelete: async () => {
                          if (v.id) await deleteFieldVisit(v.id, currentUser?.name);
                          setDbVisits((prev) => prev.filter((x) => x.id !== v.id));
                          setSelectedVisitDetail(null);
                        },
                      });
                    }}
                  >
                    <Trash2 className="size-3.5 mr-1" />
                    Delete
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 text-xs"
                  onClick={() => {
                    const v = selectedVisitDetail;
                    navigateToCreateOrder({
                      customerName: v.customer_name,
                      companyId: v.company_id,
                      notes: v.outcome_notes || `Converted from field visit (${v.purpose})`,
                    });
                    setSelectedVisitDetail(null);
                  }}
                >
                  Create order
                </Button>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* VOICE MEMO AUDIO PLAYER DIALOG */}
      <Sheet
        open={!!selectedVisitAudio}
        onOpenChange={(open) => {
          if (!open) {
            stopCurrentAudio();
            revokeAudioObjectUrl();
            setPlayableVisitAudioSrc(null);
            setSelectedVisitAudio(null);
          }
        }}
      >
        <SheetContent>
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <Volume2 className="size-5 text-primary" />
              <span>Voice Memo Briefing</span>
            </SheetTitle>
            <SheetDescription>
              {selectedVisitAudio?.customer_name} · Recorded by{" "}
              {selectedVisitAudio?.assigned_to_name}
            </SheetDescription>
          </SheetHeader>

          {selectedVisitAudio && (
            <div className="mt-6 space-y-6">
              {/* Playback Cockpit */}
              <div className="p-6 rounded-2xl bg-card border border-border shadow-xs text-center space-y-4">
                <div className="size-16 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto shadow-inner">
                  {isPlayingAudio ? (
                    <Volume2 className="size-8 animate-pulse text-primary" />
                  ) : (
                    <Volume2 className="size-8 text-muted-foreground" />
                  )}
                </div>

                <div>
                  <h4 className="text-sm font-black text-foreground">
                    {selectedVisitAudio.purpose}
                  </h4>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {selectedVisitAudio.scheduled_date} · {selectedVisitAudio.scheduled_time}
                  </p>
                </div>

                {/* Animated Waveform Visualization */}
                <div className="flex items-center justify-center gap-1.5 h-12 py-2">
                  {[35, 75, 45, 90, 60, 80, 50, 95, 40, 70, 85, 55, 65, 90, 40].map((h, i) => (
                    <span
                      key={i}
                      className={`w-1 rounded-full transition-all duration-300 ${
                        isPlayingAudio ? "bg-primary animate-pulse" : "bg-muted-foreground/30"
                      }`}
                      style={{
                        height: isPlayingAudio
                          ? `${Math.max(20, (h * ((audioTimer % 4) + 1)) / 3.5)}%`
                          : `${h * 0.35}%`,
                      }}
                    />
                  ))}
                </div>

                <div className="text-xs font-mono font-bold text-muted-foreground">
                  00:{audioTimer < 10 ? `0${audioTimer}` : audioTimer} / 00:
                  {audioTotalDuration < 10 ? `0${audioTotalDuration}` : audioTotalDuration}
                </div>

                <div className="space-y-2 pt-1">
                  <Button
                    onClick={() => {
                      if (isPlayingAudio) {
                        stopCurrentAudio();
                      } else {
                        playAudioMemo(selectedVisitAudio);
                      }
                    }}
                    className="w-full h-11 font-bold text-xs cursor-pointer"
                  >
                    {isPlayingAudio ? (
                      <>
                        <Pause className="size-4 mr-2" /> Pause Audio
                      </>
                    ) : (
                      <>
                        <Play className="size-4 mr-2" /> Play Voice Memo
                      </>
                    )}
                  </Button>

                  {/* Native Audio Controls for direct browser playback & seeking */}
                  {playableVisitAudioSrc && (
                    <div className="pt-2">
                      <audio
                        key={playableVisitAudioSrc}
                        controls
                        src={playableVisitAudioSrc}
                        className="w-full h-9 rounded-lg"
                        onLoadedMetadata={(e) => {
                          const duration = e.currentTarget.duration;
                          if (!isNaN(duration) && isFinite(duration) && duration > 0) {
                            setAudioTotalDuration(Math.round(duration));
                          }
                        }}
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Briefing Summary */}
              {selectedVisitAudio.outcome_notes && (
                <div className="p-4 rounded-xl border border-border bg-muted/30 space-y-1.5 text-xs">
                  <span className="font-bold text-foreground block">
                    Discussion Transcript / Summary:
                  </span>
                  <p className="text-muted-foreground leading-relaxed">
                    {selectedVisitAudio.outcome_notes}
                  </p>
                </div>
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* PHOTO LIGHTBOX MODAL */}
      {selectedVisitPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in"
          onClick={() => setSelectedVisitPhoto(null)}
        >
          <div
            className="relative max-w-4xl max-h-[90vh] bg-background rounded-2xl overflow-hidden shadow-2xl border border-border"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-3 border-b border-border bg-card">
              <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Camera className="size-4 text-primary" /> On-site Field Verification Photo
              </span>
              <button
                type="button"
                onClick={() => setSelectedVisitPhoto(null)}
                className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="p-2 max-h-[80vh] overflow-auto flex items-center justify-center">
              <img
                src={selectedVisitPhoto}
                alt="Enlarged Proof"
                className="max-h-[75vh] w-auto rounded-lg object-contain"
                onError={(e) => {
                  if (e.currentTarget.src !== FALLBACK_PROOF_IMAGE) {
                    e.currentTarget.src = FALLBACK_PROOF_IMAGE;
                  }
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* PO CREATION SHEET */}
      <Sheet
        open={poModal}
        onOpenChange={(open) => {
          setPoModal(open);
          if (open) {
            setPoRemark("");
            setPoOtherReferences("");
            setPoPaymentTerms("");
            setPoDeliveryTerms("");
          }
        }}
      >
        <SheetContent className="overflow-y-auto max-h-[100dvh] w-full sm:max-w-lg pb-16">
          <SheetHeader>
            <SheetTitle>Create purchase order</SheetTitle>
            <SheetDescription>
              Add one or more products for the same supplier. Each line becomes a PO line for
              receive / stock. Download/print PDF, mark sent, then supervisor receives by invoice.
            </SheetDescription>
          </SheetHeader>
          <form onSubmit={(e) => void handleCreatePO(e)} className="mt-6 space-y-4 pb-12">
            <label className="drawer-field">
              Company (Invoice To)
              <select
                value={poCompany}
                onChange={(e) => {
                  setPoCompany(e.target.value);
                  setPoLines((current) => current.map((line) => ({
                    ...line,
                    productId: "",
                    productName: "",
                  })));
                  setPoProductPdfs([]);
                  setPoPdfPreviewLineKey(null);
                }}
              >
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="drawer-field">
              Supplier (Bill from) <span className="text-destructive">*</span>
              {dbSuppliers.filter((s) => s.status === "Active").length > 0 ? (
                <>
                  <select
                    value={
                      dbSuppliers.some((s) => s.name === poSupplier) ? poSupplier : "__custom__"
                    }
                    onChange={(e) => {
                      if (e.target.value === "__custom__") {
                        setPoSupplier("");
                        return;
                      }
                      setPoSupplier(e.target.value);
                    }}
                  >
                    <option value="">Select supplier profile…</option>
                    {dbSuppliers
                      .filter((s) => s.status === "Active")
                      .filter((s) => poCompany === "all" || s.company_id === poCompany)
                      .map((s) => (
                        <option key={s.id || s.name} value={s.name}>
                          {s.name}
                        </option>
                      ))}
                    <option value="__custom__">Other / type manually…</option>
                  </select>
                  {!dbSuppliers.some((s) => s.name === poSupplier) && (
                    <input
                      required
                      className="mt-2"
                      value={poSupplier}
                      onChange={(e) => setPoSupplier(e.target.value)}
                      placeholder="Type supplier name"
                    />
                  )}
                </>
              ) : (
                <input
                  required
                  value={poSupplier}
                  onChange={(e) => setPoSupplier(e.target.value)}
                  placeholder="e.g. Gujarat Ambuja Exports Ltd"
                />
              )}
              {hasPermission("suppliers.manage") && (
                <button
                  type="button"
                  className="mt-1.5 text-[11px] font-semibold text-primary hover:underline text-left"
                  onClick={() => navigate({ to: "/suppliers" })}
                >
                  Manage supplier profiles →
                </button>
              )}
            </label>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                  Items ({poLines.length})
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 gap-1.5 text-xs font-semibold"
                  onClick={() => setPoLines((prev) => [...prev, newPoLine()])}
                >
                  <Plus className="size-3.5" />
                  Add item
                </Button>
              </div>

              {poLines.map((line, index) => {
                const lineTotal =
                  (Number(line.quantity) || 0) * (Number(line.price) || 0);
                return (
                  <div
                    key={line.key}
                    className="rounded-xl border border-border bg-muted/15 p-3 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[12px] font-bold text-foreground">Item {index + 1}</p>
                      {poLines.length > 1 && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs text-destructive hover:text-destructive"
                          onClick={() =>
                            setPoLines((prev) => prev.filter((l) => l.key !== line.key))
                          }
                        >
                          <Trash2 className="size-3.5 mr-1" />
                          Remove
                        </Button>
                      )}
                    </div>

                    <div className="drawer-field">
                      <span>
                        Product / Description of Goods <span className="text-destructive">*</span>
                      </span>
                      <SearchableSelect
                        required
                        disabled={poCatalogLoading}
                        value={line.productId}
                        placeholder={poCatalogLoading ? "Loading company products…" : "Select product description…"}
                        searchPlaceholder="Search product name or code…"
                        emptyText={poCatalogProducts.length === 0 ? "No catalog products for this company" : "No matching catalog products"}
                        onChange={(nextId) => {
                          const matched = poCatalogProducts.find((p) => p.id === nextId);
                          setPoPdfPreviewLineKey(line.key);
                          updatePoLine(line.key, {
                            productId: nextId,
                            productName: matched?.name || "",
                            unit: matched?.unit || line.unit || "kg",
                            isCustomUnit: false,
                            customUnit: "",
                            price:
                              matched && matched.unit_price > 0
                                ? String(matched.unit_price)
                                : line.price,
                          });
                          if (!matched) setPoProductPdfs([]);
                        }}
                        options={poSupplierSortedProducts
                          .filter((p) => Boolean(p.id))
                          .map((p) => ({
                            value: p.id || "",
                            label: `${p.name} · ${p.code}`,
                            keywords: `${p.name} ${p.code} ${p.category || ""}`,
                          }))}
                      />
                      {poSupplier.trim() && poSupplierHistoryCount > 0 && (
                        <span className="mt-1 block text-[11px] text-muted-foreground">
                          Products previously purchased from {poSupplier} for {companies.find((companyOption) => companyOption.id === poCompany)?.short || poCompany} are listed first.
                        </span>
                      )}
                    </div>

                    {line.productId &&
                      (poPdfPreviewLineKey === line.key ||
                        (!poPdfPreviewLineKey && index === 0)) && (
                        <div className="rounded-lg border border-border bg-background/80 px-3 py-2 space-y-2">
                          <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                            Product PDFs
                          </p>
                          {poProductPdfsLoading ? (
                            <p className="text-[11px] text-muted-foreground">Loading PDFs…</p>
                          ) : poProductPdfs.length === 0 ? (
                            <p className="text-[11px] text-muted-foreground">
                              No analysis / COA PDF linked to this product yet.
                            </p>
                          ) : (
                            <ul className="space-y-1.5">
                              {poProductPdfs.map((pdf) => (
                                <li
                                  key={pdf.id}
                                  className="flex flex-wrap items-center justify-between gap-2 text-[11px]"
                                >
                                  <span className="min-w-0 truncate font-semibold text-foreground">
                                    {pdf.coa_file_name || `COA · ${pdf.batch_number}`}
                                    <span className="ml-1 font-normal text-muted-foreground">
                                      · batch {pdf.batch_number}
                                    </span>
                                  </span>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="h-7 gap-1 px-2 text-[10px] shrink-0"
                                    disabled={poPdfBusyId === pdf.id}
                                    onClick={() => void openPoProductPdf(pdf.id)}
                                  >
                                    <Eye className="size-3" />
                                    Open PDF
                                  </Button>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}

                    <div className="grid grid-cols-3 gap-3">
                      <label className="drawer-field">
                        Quantity <span className="text-destructive">*</span>
                        <input
                          type="number"
                          required
                          min="0.001"
                          step="any"
                          value={line.quantity}
                          onChange={(e) => updatePoLine(line.key, { quantity: e.target.value })}
                        />
                      </label>
                      <label className="drawer-field">
                        Unit <span className="text-destructive">*</span>
                        <select
                          value={line.isCustomUnit ? "custom" : line.unit}
                          onChange={(e) => {
                            if (e.target.value === "custom") {
                              updatePoLine(line.key, { isCustomUnit: true, customUnit: "" });
                            } else {
                              updatePoLine(line.key, {
                                isCustomUnit: false,
                                unit: e.target.value,
                              });
                            }
                          }}
                        >
                          {PRESET_UNITS.map((u) => (
                            <option key={u.value} value={u.value}>
                              {u.label}
                            </option>
                          ))}
                          <option value="custom">+ Custom Unit...</option>
                        </select>
                        {line.isCustomUnit && (
                          <input
                            type="text"
                            required
                            value={line.customUnit}
                            onChange={(e) =>
                              updatePoLine(line.key, {
                                customUnit: e.target.value,
                                unit: e.target.value,
                              })
                            }
                            placeholder="e.g. rolls"
                            className="mt-1 w-full text-xs font-semibold h-8 px-2.5 rounded border border-primary bg-background"
                          />
                        )}
                      </label>
                      <label className="drawer-field">
                        Rate / Unit Price <span className="text-destructive">*</span>
                        <input
                          type="number"
                          required
                          min="0.01"
                          step="any"
                          value={line.price}
                          onChange={(e) => updatePoLine(line.key, { price: e.target.value })}
                        />
                      </label>
                    </div>
                    {lineTotal > 0 && (
                      <p className="text-[11px] font-semibold text-muted-foreground text-right">
                        Line total ₹{lineTotal.toLocaleString("en-IN")}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="drawer-field">
                Mode / Terms of Payment
                <input
                  value={poPaymentTerms}
                  onChange={(e) => setPoPaymentTerms(e.target.value)}
                  placeholder="Enter if applicable"
                />
              </label>
              <label className="drawer-field">
                Terms of Delivery
                <input
                  value={poDeliveryTerms}
                  onChange={(e) => setPoDeliveryTerms(e.target.value)}
                  placeholder="Enter if applicable"
                />
              </label>
            </div>
            <label className="drawer-field">
              Other References
              <input
                value={poOtherReferences}
                onChange={(e) => setPoOtherReferences(e.target.value)}
                placeholder="Enter if applicable"
              />
            </label>
            <label className="drawer-field">
              Remarks
              <input
                value={poRemark}
                onChange={(e) => setPoRemark(e.target.value)}
                placeholder="Enter if applicable"
              />
            </label>
            {poLines.length > 0 && (
              <p className="text-xs font-semibold text-foreground text-right">
                Order total ₹
                {poLines
                  .reduce(
                    (sum, line) =>
                      sum + (Number(line.quantity) || 0) * (Number(line.price) || 0),
                    0,
                  )
                  .toLocaleString("en-IN")}
              </p>
            )}
            <Button type="submit" className="w-full mt-2">
              {poLines.length > 1
                ? `Create purchase order (${poLines.length} items)`
                : "Create purchase order"}
            </Button>
          </form>
        </SheetContent>
      </Sheet>

      <Sheet
        open={!!viewPurchaseOrder}
        onOpenChange={(open) => {
          if (!open) setViewPurchaseOrder(null);
        }}
      >
        <SheetContent className="w-full overflow-y-auto px-4 py-6 pb-10 sm:!max-w-none sm:px-8 lg:px-10">
          {viewPurchaseOrder && (() => {
            const po = viewPurchaseOrder;
            const meta = parsePoNotes(po.notes);
            const uploaded = getPurchaseOrderDocument(po.id);
            const received = Number(po.received_quantity) || 0;
            const remaining = poRemainingQuantity(po);
            const paid = Number(po.paid_amount) || 0;
            const payable = poPaymentRemaining(po);
            const linkedProduct = dbProducts.find((product) => product.id === po.product_id);
            const invoiceNumber = uploaded?.invoiceNumber || meta.invoiceNumber;
            const invoiceDate = uploaded?.invoiceDate || meta.invoiceDate;
            const invoiceAmount = uploaded?.invoiceAmount ?? meta.invoiceAmount;
            const statusClass =
              isPoPartiallyReceived(po) ? "warning" : po.status === "Received" ? "success" : po.status === "In transit" ? "warning" : "brand";
            const Detail = ({ label, children }: { label: string; children: ReactNode }) => (
              <div className="min-w-0 rounded-xl border border-border bg-card p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
                <div className="mt-1.5 break-words text-sm font-semibold text-foreground">{children || "—"}</div>
              </div>
            );
            return (
              <div className="mx-auto w-full max-w-5xl space-y-6">
                <SheetHeader className="pr-12">
                  <SheetTitle className="text-2xl">Purchase order #{po.id}</SheetTitle>
                  <SheetDescription>
                    Full order details · Created {po.created_at ? new Date(po.created_at).toLocaleDateString() : "date unavailable"}
                  </SheetDescription>
                </SheetHeader>

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-muted/30 p-5">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-muted-foreground">Supplier</p>
                    <h2 className="mt-1 text-lg font-bold">{po.supplier_name}</h2>
                    <p className="mt-1 text-xs text-muted-foreground">Invoice to {companies.find((company) => company.id === po.company_id)?.name || po.company_id}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`status ${statusClass}`}>{isPoPartiallyReceived(po) ? "Partially received" : po.status}</span>
                    <Button size="sm" variant="outline" onClick={() => handleViewPurchaseOrder(po)}>
                      <Eye className="mr-1.5 size-4" />
                      {uploaded ? "Open PO document" : "Print purchase order"}
                    </Button>
                  </div>
                </div>

                <section className="space-y-3">
                  <h3 className="text-sm font-bold">Product and order value</h3>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <Detail label="Product">{po.product_name}</Detail>
                    <Detail label="Product code">{linkedProduct?.code}</Detail>
                    <Detail label="Ordered">{`${po.quantity} ${po.unit}`}</Detail>
                    <Detail label="Unit price">{money(Number(po.unit_price) || 0)}</Detail>
                    <Detail label="Order total">{money(Number(po.total_amount) || 0)}</Detail>
                    <Detail label="Quantity received">{`${received} ${po.unit}`}</Detail>
                    <Detail label="Quantity remaining">{`${remaining} ${po.unit}`}</Detail>
                    <Detail label="Expected delivery">{po.eta}</Detail>
                  </div>
                </section>

                <section className="space-y-3">
                  <h3 className="text-sm font-bold">Receiving and payment</h3>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <Detail label="Payment status">{poPaymentStatus(po)}</Detail>
                    <Detail label="Paid to supplier">{money(paid)}</Detail>
                    <Detail label="Payable remaining">{money(payable)}</Detail>
                    <Detail label="Warehouse">{po.warehouse}</Detail>
                  </div>
                </section>

                <section className="space-y-3">
                  <h3 className="text-sm font-bold">Terms and references</h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Detail label="Mode / terms of payment">{meta.paymentTerms}</Detail>
                    <Detail label="Terms of delivery">{meta.deliveryTerms}</Detail>
                    <Detail label="Other references">{meta.otherReferences}</Detail>
                    <Detail label="Remarks">{meta.remark || meta.text}</Detail>
                  </div>
                </section>

                {(uploaded || meta.documentName || invoiceNumber || invoiceDate || invoiceAmount !== undefined) && (
                  <section className="space-y-3">
                    <h3 className="text-sm font-bold">Supplier invoice</h3>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <Detail label="File">{uploaded?.name || meta.documentName}</Detail>
                      <Detail label="Invoice number">{invoiceNumber}</Detail>
                      <Detail label="Invoice date">{invoiceDate}</Detail>
                      <Detail label="Invoice amount">{invoiceAmount !== undefined ? money(Number(invoiceAmount)) : undefined}</Detail>
                    </div>
                  </section>
                )}

                <div className="flex flex-wrap gap-2 border-t border-border pt-4">
                  {po.status === "Requested" && (hasPermission("purchases.create") || isSuperAdmin) && (
                    <Button onClick={() => { setViewPurchaseOrder(null); void handleMarkPoSent(po); }}>Mark sent to supplier</Button>
                  )}
                  {po.status === "In transit" && remaining > 0 && hasPermission("purchases.receive") && (
                    <Button variant="outline" onClick={() => { setViewPurchaseOrder(null); openReceiveGoods(po); }}>Receive stock</Button>
                  )}
                  {received > 0 && payable > 0 && (hasPermission("purchases.receive") || hasPermission("payments.record") || isSuperAdmin) && (
                    <Button variant="outline" onClick={() => { setViewPurchaseOrder(null); setSupplierPayPo(po); }}>Supplier payment</Button>
                  )}
                  {canEditPurchaseOrder(po) && (
                    <Button variant="outline" onClick={() => { setViewPurchaseOrder(null); openEditPo(po); }}><Pencil className="mr-1.5 size-4" />Edit order</Button>
                  )}
                </div>
              </div>
            );
          })()}
        </SheetContent>
      </Sheet>

      <PoInvoiceReceiveSheet
        po={receivePo}
        open={!!receivePo}
        onOpenChange={(open) => {
          if (!open) setReceivePo(null);
        }}
        actorRole={currentUser?.role}
        actorName={currentUser?.name || "Supervisor"}
        allowAnyStatus={isSuperAdmin}
        onReceived={() => {
          setPoDocTick((n) => n + 1);
          reloadData();
        }}
      />

      <SupplierPaymentSheet
        po={supplierPayPo}
        open={!!supplierPayPo}
        onOpenChange={(open) => {
          if (!open) setSupplierPayPo(null);
        }}
        actorName={currentUser?.name || "Supervisor"}
        onSaved={() => {
          setSupplierPayPo(null);
          reloadData();
        }}
      />

      {/* EDIT PURCHASE ORDER SHEET (Super Admin & Supervisor) */}
      <Sheet open={editPoModal} onOpenChange={setEditPoModal}>
        <SheetContent className="overflow-y-auto max-h-[100dvh] w-full sm:max-w-lg pb-16">
          <SheetHeader>
            <SheetTitle>Edit Purchase Order</SheetTitle>
            <SheetDescription>Modify procurement details for PO #{editingPo?.id}</SheetDescription>
          </SheetHeader>
          <form onSubmit={handleUpdatePO} className="mt-6 space-y-4 pb-12">
            {isSuperAdmin && (
              <label className="drawer-field">
                Company
                <select value={editPoCompany} onChange={(e) => setEditPoCompany(e.target.value)}>
                  <option value="all">All Companies</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="drawer-field">
              Supplier Name <span className="text-destructive">*</span>
              <input
                required
                value={editPoSupplier}
                onChange={(e) => setEditPoSupplier(e.target.value)}
                placeholder="e.g. Apex Dairy Suppliers Ltd"
              />
            </label>
            <label className="drawer-field">
              Product Name <span className="text-destructive">*</span>
              <input
                required
                value={editPoProduct}
                onChange={(e) => setEditPoProduct(e.target.value)}
                placeholder="Product name"
              />
            </label>
            <div className="grid grid-cols-3 gap-3">
              <label className="drawer-field">
                Quantity <span className="text-destructive">*</span>
                <input
                  type="number"
                  required
                  value={editPoQuantity}
                  onChange={(e) => setEditPoQuantity(e.target.value)}
                />
              </label>
              <label className="drawer-field">
                Unit
                <select
                  value={isCustomEditPoUnit ? "custom" : editPoUnit}
                  onChange={(e) => {
                    if (e.target.value === "custom") {
                      setIsCustomEditPoUnit(true);
                      setCustomEditPoUnit(editPoUnit);
                    } else {
                      setIsCustomEditPoUnit(false);
                      setEditPoUnit(e.target.value);
                    }
                  }}
                >
                  {PRESET_UNITS.map((u) => (
                    <option key={u.value} value={u.value}>
                      {u.label}
                    </option>
                  ))}
                  {!isCustomEditPoUnit &&
                    editPoUnit &&
                    !PRESET_UNITS.some((u) => u.value === editPoUnit) && (
                      <option value={editPoUnit}>{editPoUnit} (current unit)</option>
                    )}
                  <option value="custom">+ Custom Unit...</option>
                </select>
                {isCustomEditPoUnit && (
                  <div className="mt-1 flex items-center gap-1.5 animate-in fade-in">
                    <input
                      type="text"
                      required
                      value={customEditPoUnit}
                      onChange={(e) => {
                        setCustomEditPoUnit(e.target.value);
                        setEditPoUnit(e.target.value);
                      }}
                      placeholder="e.g. rolls, bundles"
                      className="w-full text-xs font-semibold h-8 px-2.5 rounded border border-primary bg-background focus:ring-1 focus:ring-primary"
                    />
                    {presetPoUnitValue(editingPo?.unit || "") && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsCustomEditPoUnit(false);
                          setCustomEditPoUnit("");
                          setEditPoUnit(editingPo?.unit || "");
                        }}
                        className="text-[10px] font-bold text-muted-foreground hover:text-foreground px-1.5 py-1 rounded border border-border bg-muted/40 cursor-pointer shrink-0"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                )}
              </label>
              <label className="drawer-field">
                Unit Price <span className="text-destructive">*</span>
                <input
                  type="number"
                  required
                  value={editPoPrice}
                  onChange={(e) => setEditPoPrice(e.target.value)}
                />
              </label>
            </div>
            {isSuperAdmin && (
              <label className="drawer-field">
                Status
                <select
                  value={editPoStatus}
                  onChange={(e) => setEditPoStatus(e.target.value as DBPurchaseOrder["status"])}
                >
                  {(["Requested", "Approval", "In transit", "Received", "Rejected"] as const).map(
                    (status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ),
                  )}
                </select>
              </label>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="drawer-field">
                Mode / Terms of Payment
                <input
                  value={editPoPaymentTerms}
                  onChange={(e) => setEditPoPaymentTerms(e.target.value)}
                  placeholder="Enter if applicable"
                />
              </label>
              <label className="drawer-field">
                Terms of Delivery
                <input
                  value={editPoDeliveryTerms}
                  onChange={(e) => setEditPoDeliveryTerms(e.target.value)}
                  placeholder="Enter if applicable"
                />
              </label>
            </div>
            <label className="drawer-field">
              Other References
              <input
                value={editPoOtherReferences}
                onChange={(e) => setEditPoOtherReferences(e.target.value)}
                placeholder="Enter if applicable"
              />
            </label>
            <label className="drawer-field">
              Remarks
              <input
                value={editPoRemark}
                onChange={(e) => setEditPoRemark(e.target.value)}
                placeholder="Enter if applicable"
              />
            </label>
            <Button type="submit" className="w-full mt-6">
              Save Changes
            </Button>
          </form>
        </SheetContent>
      </Sheet>

      {/* EDIT FIELD VISIT SHEET (1-Time Sales Edit or Admin/Supervisor Edit) */}
      <Sheet open={editVisitModal} onOpenChange={setEditVisitModal}>
        <SheetContent className="overflow-y-auto max-h-[100dvh] w-full sm:max-w-lg pb-16">
          <SheetHeader>
            <SheetTitle>Edit Field Visit Log</SheetTitle>
            <SheetDescription>
              {editingVisit?.customer_name} ·{" "}
              {currentUser?.role === "sales"
                ? "Sales team members are permitted to modify this visit log once."
                : "Update logged outcome, visit date and time."}
            </SheetDescription>
          </SheetHeader>
          <form onSubmit={handleUpdateVisit} className="mt-6 space-y-4 pb-12">
            <div className="grid grid-cols-2 gap-3">
              <label className="drawer-field">
                Visit Date <span className="text-destructive">*</span>
                <input
                  type="date"
                  required
                  value={editVisitDate}
                  onChange={(e) => setEditVisitDate(e.target.value)}
                />
              </label>
              <label className="drawer-field">
                Visit Time <span className="text-destructive">*</span>
                <input
                  type="time"
                  required
                  value={editVisitTime}
                  onChange={(e) => setEditVisitTime(e.target.value)}
                />
              </label>
            </div>
            <label className="drawer-field">
              Mission / Purpose
              <select
                value={editVisitPurpose}
                onChange={(e) => setEditVisitPurpose(e.target.value)}
              >
                {[
                  "Follow-up",
                  "Order booking",
                  "Payment collection",
                  "Sample delivery",
                  "Complaint resolution",
                  "New client pitch",
                ].map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>
            <label className="drawer-field">
              Discussion Notes & Outcome
              <textarea
                rows={4}
                required
                value={editVisitNotes}
                onChange={(e) => setEditVisitNotes(e.target.value)}
                placeholder="Update discussion outcome, requirements, customer feedback..."
                className="w-full text-xs font-medium p-3 rounded-lg border border-border bg-background resize-none focus:border-primary focus:ring-1 focus:ring-primary leading-relaxed"
              />
            </label>
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-700 dark:text-amber-300">
              <p className="font-semibold flex items-center gap-1.5">
                <Lock className="size-3.5 shrink-0" />
                <span>Notice on One-Time Edit Policy</span>
              </p>
              <p className="mt-1 text-[11px] leading-relaxed">
                {currentUser?.role === "sales"
                  ? "Saving changes will record your final 1-time modification. Subsequent edits will be locked for security and audit integrity."
                  : "Changes will update the field visit record and log an audit timestamp."}
              </p>
            </div>
            <Button type="submit" className="w-full mt-4">
              Save Visit Changes
            </Button>
          </form>
        </SheetContent>
      </Sheet>

      {/* FIELD VISIT SHEET */}
      <Sheet open={visitModal} onOpenChange={setVisitModal}>
        <SheetContent className="overflow-y-auto max-h-[100dvh] w-full sm:max-w-lg pb-16">
          <SheetHeader>
            <SheetTitle>Schedule Field Visit</SheetTitle>
            <SheetDescription>Assign on-site client visit to representative</SheetDescription>
          </SheetHeader>
          <form onSubmit={handleScheduleVisit} className="mt-6 space-y-4 pb-12">
            <label className="drawer-field">
              Company
              <select value={visitFirm} onChange={(e) => setVisitFirm(e.target.value)}>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="drawer-field">
              Customer Name <span className="text-destructive">*</span>
              <input
                required
                value={visitCustomer}
                onChange={(e) => setVisitCustomer(e.target.value)}
                placeholder="Customer to visit"
              />
            </label>
            <label className="drawer-field">
              Purpose
              <select value={visitPurpose} onChange={(e) => setVisitPurpose(e.target.value)}>
                <option>Follow-up</option>
                <option>Collection</option>
                <option>New order</option>
                <option>Sample demo</option>
              </select>
            </label>
            <label className="drawer-field">
              Date <span className="text-destructive">*</span>
              <input
                type="date"
                required
                value={visitDate}
                onChange={(e) => setVisitDate(e.target.value)}
              />
            </label>
            <label className="drawer-field">
              Time <span className="text-destructive">*</span>
              <input
                required
                value={visitTime}
                onChange={(e) => setVisitTime(e.target.value)}
                placeholder="10:00 AM"
              />
            </label>
            <Button type="submit" className="w-full mt-6">
              Schedule Visit
            </Button>
          </form>
        </SheetContent>
      </Sheet>

      {/* ORDER DESK: VEHICLE & DRIVER ASSIGNMENT SHEET */}
      <Sheet open={dispatchModal} onOpenChange={setDispatchModal}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Order Desk: Assign Vehicle & Driver</SheetTitle>
            <SheetDescription>
              Assign logistics transport for Order #{selectedOrderForDispatch?.id} (
              {selectedOrderForDispatch?.customer_name})
            </SheetDescription>
          </SheetHeader>
          <form onSubmit={handleDispatchOrder} className="mt-6 space-y-4">
            <div className="rounded-xl border border-border bg-muted/30 p-3 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Customer:</span>
                <span className="font-bold text-foreground">
                  {selectedOrderForDispatch?.customer_name}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Items:</span>
                <span className="font-semibold text-foreground">
                  {selectedOrderForDispatch?.items_summary}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Attached Invoice:</span>
                <span className="font-mono font-bold text-primary">
                  {dbInvoices.find((i) => i.order_id === selectedOrderForDispatch?.id)?.id ||
                    `INV-${selectedOrderForDispatch?.id?.replace("ORD-", "")}`}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Transport Path:</span>
                <span className="font-semibold text-foreground">
                  {selectedOrderForDispatch?.transport_mode || "Logistics / Assigned Vehicle"}
                </span>
              </div>
              <div className="flex justify-between pt-1 border-t border-border/50">
                <span className="text-muted-foreground">Destination:</span>
                <span className="font-medium text-foreground text-right">
                  {selectedOrderForDispatch?.delivery_address || "Client Warehouse"}
                </span>
              </div>
            </div>

            {selectedOrderForDispatch?.transport_mode === "Manufacturer Vehicle" ? (
              <div className="p-3.5 rounded-xl border border-blue-500/30 bg-blue-500/10 space-y-2 text-xs">
                <p className="font-bold text-blue-700 dark:text-blue-300 flex items-center gap-1.5">
                  <Check className="size-4" />
                  Path 1: Manufacturer Vehicle Collection
                </p>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  The manufacturer has its own vehicle and directly collects this order. No company
                  logistics vehicle is required.
                </p>
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <label className="drawer-field">
                    Manufacturer Driver / Rep Name
                    <input
                      value={driverName}
                      onChange={(e) => setDriverName(e.target.value)}
                      placeholder="e.g. Ramesh (Driver)"
                    />
                  </label>
                  <label className="drawer-field">
                    Driver / Rep Phone
                    <input
                      value={driverPhone}
                      onChange={(e) => setDriverPhone(e.target.value)}
                      placeholder="e.g. 9876543210"
                    />
                  </label>
                </div>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <label className="drawer-field">
                    Scheduled Delivery Date <span className="text-destructive">*</span>
                    <input
                      type="date"
                      required
                      value={dispatchDate}
                      onChange={(e) => setDispatchDate(e.target.value)}
                    />
                  </label>

                  <label className="drawer-field">
                    Delivery Time Window
                    <select
                      value={dispatchTimeWindow}
                      onChange={(e) => setDispatchTimeWindow(e.target.value)}
                    >
                      <option value="Morning (09:00 - 13:00)">Morning (09:00 - 13:00)</option>
                      <option value="Afternoon (13:00 - 17:00)">Afternoon (13:00 - 17:00)</option>
                      <option value="Evening (17:00 - 21:00)">Evening (17:00 - 21:00)</option>
                      <option value="Express Same-Day">Express Same-Day</option>
                    </select>
                  </label>
                </div>

                <div className="space-y-1.5">
                  <label className="drawer-field">
                    Select Company Fleet Vehicle <span className="text-destructive">*</span>
                    <select
                      value={vehicleNo}
                      onChange={(e) => setVehicleNo(e.target.value)}
                      className="text-xs"
                      required
                    >
                      <option value="">-- Choose Available Vehicle --</option>
                      {dbVehicles.map((v) => {
                        const unavailable =
                          v.status === "Dispatched / On Delivery" ||
                          v.status === "Assigned / Booked";
                        return (
                          <option key={v.id} value={v.plate_number} disabled={unavailable}>
                            {v.plate_number} ({v.make_model}) — [{v.status}]
                            {unavailable ? " ⚠️ UNAVAILABLE" : ""}
                          </option>
                        );
                      })}
                    </select>
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      Vehicles that are <strong>Assigned / Booked</strong> or{" "}
                      <strong>Dispatched / On Delivery</strong> cannot be allotted.
                    </p>
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="drawer-field">
                    Logistics / Driver login <span className="text-destructive">*</span>
                    <select
                      required
                      value={driverName}
                      onChange={(e) => {
                        const value = e.target.value;
                        setDriverName(value);
                        const match = driverChoices.find((driver) => driver.name === value);
                        setDriverPhone(match?.phone || "");
                      }}
                    >
                      <option value="">-- Select driver --</option>
                      {driverChoices.length === 0 ? (
                        <option value="" disabled>
                          No Active Logistics / Driver logins — create one in Team logins
                        </option>
                      ) : (
                        driverChoices.map((driver) => (
                          <option key={driver.name} value={driver.name}>
                            {driver.name}
                            {driver.phone ? ` · ${driver.phone}` : ""}
                          </option>
                        ))
                      )}
                    </select>
                    <span className="text-[11px] text-muted-foreground">
                      Choose an Active Logistics / Driver account (e.g. HARSHITH). That trip shows
                      on their Overview and Logistics desk.
                    </span>
                  </label>
                  <label className="drawer-field">
                    Driver Phone Number
                    <input
                      value={driverPhone}
                      onChange={(e) => setDriverPhone(e.target.value)}
                      placeholder="Filled from the driver login"
                      readOnly={Boolean(driverChoices.find((d) => d.name === driverName))}
                    />
                  </label>
                </div>
              </>
            )}

            <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-[11px] text-muted-foreground">
              <p className="font-semibold text-foreground">Logistics Protocol Notice:</p>
              <p className="mt-0.5">
                {selectedOrderForDispatch?.transport_mode === "Manufacturer Vehicle"
                  ? "Tracked as manufacturer-arranged transport. Ready for direct warehouse collection."
                  : `Trip queues for ${driverName || "the assigned driver"}. They mark Order Dispatched when leaving the godown, then submit POD at the customer.`}
              </p>
            </div>

            <Button type="submit" className="w-full mt-4 h-10 font-bold">
              <Truck className="size-4 mr-1.5" />
              {selectedOrderForDispatch?.transport_mode === "Manufacturer Vehicle"
                ? "Confirm & Release for Manufacturer Collection"
                : "Assign to Driver (Queued)"}
            </Button>
          </form>
        </SheetContent>
      </Sheet>

      {/* Sales invoice viewer — accounts-created copy shown on driver orders */}
      <Sheet open={invoiceViewModal} onOpenChange={setInvoiceViewModal}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <FileCheck2 className="size-5 text-primary" />
              Sales Invoice {viewingInvoice?.id || ""}
            </SheetTitle>
            <SheetDescription>
              Raised by Accounts · travels with Order #{viewingOrder?.id} for the warehouse supervisor
            </SheetDescription>
          </SheetHeader>

          <div className="mt-6 space-y-5">
            {!viewingInvoice ? (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-200">
                No sales invoice yet. Accounts must raise the tax invoice before the driver copy
                is available on this order.
              </div>
            ) : (
              <>
                <div className="rounded-xl border border-border bg-card p-4 space-y-3">
                  <div className="flex justify-between items-start pb-3 border-b border-border">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
                        Buyer (Bill to)
                      </span>
                      <h4 className="text-base font-extrabold text-foreground mt-0.5">
                        {viewingInvoice.customer_name}
                      </h4>
                      <p className="text-xs text-muted-foreground mt-1 max-w-xs">
                        {viewingOrder?.delivery_address || "Destination as per order"}
                      </p>
                    </div>
                    <span className="status success">{viewingInvoice.status}</span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs pt-1">
                    <div>
                      <span className="text-muted-foreground block">Invoice No.</span>
                      <span className="font-mono font-bold text-foreground mt-0.5 block">
                        {viewingInvoice.id}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block">Company</span>
                      <span className="font-semibold text-foreground mt-0.5 block">
                        {companies.find((c) => c.id === viewingInvoice.company_id)?.short || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block">Issue Date</span>
                      <span className="font-semibold text-foreground mt-0.5 block">
                        {viewingInvoice.created_at?.split("T")[0] || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block">Payment Terms / Due</span>
                      <span className="font-semibold text-foreground mt-0.5 block">
                        {viewingInvoice.due_date || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block">Customer PO Number</span>
                      <span className="font-semibold text-foreground mt-0.5 block">
                        {viewingInvoice.customer_po_number || viewingOrder?.customer_po_number || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block">PO Created Date</span>
                      <span className="font-semibold text-foreground mt-0.5 block">
                        {viewingInvoice.customer_po_date || viewingOrder?.customer_po_date || "—"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-3">
                  <span className="text-xs font-bold text-foreground block">
                    Goods on this sales invoice
                  </span>
                  <div className="rounded-lg border border-border bg-card p-3 text-xs space-y-2">
                    <div className="flex justify-between items-center gap-3">
                      <span className="font-semibold text-foreground">
                        {viewingOrder?.items_summary || "Order goods"}
                      </span>
                      <span className="font-bold text-foreground shrink-0">
                        {money(viewingInvoice.amount)}
                      </span>
                    </div>
                    <div className="flex justify-between text-[11px] text-muted-foreground pt-2 border-t border-border/50">
                      <span>Sales tax invoice · CGST / SGST</span>
                      <span>Driver delivery copy</span>
                    </div>
                  </div>
                </div>

                <Button
                  className="w-full text-xs font-bold flex items-center justify-center gap-2 bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer"
                  onClick={() => handleDownloadInvoice(viewingInvoice, viewingOrder)}
                >
                  <Download className="size-4" />
                  Open Sales Invoice (Print / PDF)
                </Button>
              </>
            )}
            <Button
              variant="outline"
              className="w-full text-xs font-bold cursor-pointer"
              onClick={() => setInvoiceViewModal(false)}
            >
              Close
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* ENTER BILL DETAILS & RAISE INVOICE SHEET */}
      <Sheet open={raiseInvoiceModal} onOpenChange={setRaiseInvoiceModal}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <FileCheck2 className="size-5 text-primary" />
              Enter Bill Details
            </SheetTitle>
            <SheetDescription>
              Raise commercial tax invoice for Order #{selectedOrderForInvoice?.id}. Capture e-Way
              Bill details like Tally (scan or type) before confirming.
            </SheetDescription>
          </SheetHeader>

          <form onSubmit={handleConfirmRaiseInvoice} className="mt-6 space-y-4">
            <div className="p-4 rounded-xl bg-muted/20 border border-border space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Order ID:</span>
                <span className="font-mono font-bold text-foreground">
                  #{selectedOrderForInvoice?.id}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Customer:</span>
                <span className="font-bold text-foreground">
                  {selectedOrderForInvoice?.customer_name}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Deliverable:</span>
                <span className="text-foreground">
                  {selectedOrderForInvoice?.items_summary || "Commercial Goods"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Customer PO Number:</span>
                <span className="font-semibold text-foreground">
                  {selectedOrderForInvoice?.customer_po_number || "—"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">PO Created Date:</span>
                <span className="font-semibold text-foreground">
                  {selectedOrderForInvoice?.customer_po_date || "—"}
                </span>
              </div>
              <div className="flex justify-between pt-1 border-t border-border/60">
                <span className="text-muted-foreground font-semibold">Billable Total:</span>
                <span className="font-extrabold text-foreground text-sm">
                  {money(selectedOrderForInvoice?.total_amount || 0)}
                </span>
              </div>
            </div>

            <label className="drawer-field">
              Sales Invoice Number
              <input
                required
                value={customInvoiceNumber}
                onChange={(e) => setCustomInvoiceNumber(e.target.value)}
                placeholder="e.g. GI/S235/26-27"
              />
            </label>

            <label className="drawer-field">
              Place of supply
              <select
                value={raisePlaceOfSupply}
                onChange={(e) =>
                  setRaisePlaceOfSupply(e.target.value as "Intra-state" | "Inter-state")
                }
              >
                <option value="Intra-state">Intra-state (CGST + SGST)</option>
                <option value="Inter-state">Inter-state (IGST)</option>
              </select>
            </label>

            {raiseBatchOptions.length > 0 && (
              <label className="drawer-field">
                Batch to dispatch from <span className="text-destructive">*</span>
                <select value={raiseBatchId} onChange={(e) => setRaiseBatchId(e.target.value)}>
                  <option value="">Select batch…</option>
                  {raiseBatchOptions.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.batch_number} · {Number(b.quantity)} {b.unit}
                      {b.expiry_date ? ` · exp ${b.expiry_date}` : ""}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {(() => {
              const orderLine = parseOrderItemsSummary(selectedOrderForInvoice?.items_summary);
              const product = orderLine
                ? dbProducts.find(
                    (item) => item.name.trim().toLowerCase() === orderLine.productName.toLowerCase(),
                  )
                : undefined;
              const available = product
                ? Math.max(0, Number(product.on_hand) - Number(product.reserved || 0))
                : 0;
              if (!orderLine || !product || available >= orderLine.quantity || raiseBatchOptions.length > 0) {
                return null;
              }
              return (
                <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
                  <p className="font-semibold">This order can be delivered in parts</p>
                  <p className="mt-0.5">
                    {available} {product.unit} are available for an order of {orderLine.quantity}{" "}
                    {product.unit}. Raise the invoice, record the quantity delivered, then release the balance when stock arrives.
                  </p>
                </div>
              );
            })()}

            {(() => {
              const total = Number(selectedOrderForInvoice?.total_amount) || 0;
              const gst = Number(selectedOrderForInvoice?.tax) || 0;
              const half = Math.round((gst / 2) * 100) / 100;
              return (
                <div className="rounded-lg border border-border bg-muted/20 p-3 text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Taxable value</span>
                    <span>{money(total - gst)}</span>
                  </div>
                  {raisePlaceOfSupply === "Intra-state" ? (
                    <>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">CGST</span>
                        <span>{money(half)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">SGST</span>
                        <span>{money(gst - half)}</span>
                      </div>
                    </>
                  ) : (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">IGST</span>
                      <span>{money(gst)}</span>
                    </div>
                  )}
                </div>
              );
            })()}

            <EwayBillCapture
              value={raiseEwayDetails}
              onChange={setRaiseEwayDetails}
              orderTotal={Number(selectedOrderForInvoice?.total_amount) || 0}
              defaultGstin={
                companies.find((c) => c.id === selectedOrderForInvoice?.company_id)?.gstin || ""
              }
              invoiceId={customInvoiceNumber}
              invoiceDate={new Date().toISOString().slice(0, 10)}
              orderId={selectedOrderForInvoice?.id || ""}
              companyId={selectedOrderForInvoice?.company_id || ""}
              placeOfSupply={raisePlaceOfSupply}
              taxableValue={Math.max(
                0,
                (Number(selectedOrderForInvoice?.total_amount) || 0) -
                  (Number(selectedOrderForInvoice?.tax) || 0),
              )}
              cgst={
                raisePlaceOfSupply === "Intra-state"
                  ? Math.round(((Number(selectedOrderForInvoice?.tax) || 0) / 2) * 100) / 100
                  : 0
              }
              sgst={
                raisePlaceOfSupply === "Intra-state"
                  ? Math.round(
                      ((Number(selectedOrderForInvoice?.tax) || 0) -
                        Math.round(((Number(selectedOrderForInvoice?.tax) || 0) / 2) * 100) / 100) *
                        100,
                    ) / 100
                  : 0
              }
              igst={
                raisePlaceOfSupply === "Inter-state"
                  ? Number(selectedOrderForInvoice?.tax) || 0
                  : 0
              }
            />

            <label className="drawer-field">
              Payment Due Date
              <input
                type="date"
                required
                value={customDueDate}
                onChange={(e) => setCustomDueDate(e.target.value)}
              />
            </label>

            <label className="drawer-field">
              Billing Notes & Terms
              <textarea
                rows={3}
                value={customBillNotes}
                onChange={(e) => setCustomBillNotes(e.target.value)}
                placeholder="e.g. 15 days credit terms. Vehicle and driver booking enabled once invoice is generated."
                className="w-full text-xs p-2.5 rounded-lg border border-border bg-background focus:ring-1 focus:ring-primary"
              />
            </label>

            <div className="pt-2 space-y-2">
              <Button
                type="submit"
                disabled={raisingInvoice}
                className="w-full font-bold gap-2 cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
              >
                <FileCheck2 className="size-4" />
                {raisingInvoice ? "Raising sales invoice..." : "Confirm & Raise Sales Invoice"}
              </Button>
              <p className="text-[11px] text-muted-foreground text-center">
                This sales invoice is attached to the order and shown to the warehouse supervisor after
                Order Desk assigns the trip.
              </p>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      {/* EDIT CUSTOMER CREDIT TERMS SHEET */}
      <Sheet open={editCreditModal} onOpenChange={setEditCreditModal}>
        <SheetContent className="w-full sm:max-w-md overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <Scale className="size-5 text-primary" />
              Edit Credit Terms
            </SheetTitle>
            <SheetDescription>
              Update credit limit and credit days payment terms for {selectedCreditCustomer?.name}
            </SheetDescription>
          </SheetHeader>

          <form onSubmit={handleSaveCreditLimit} className="mt-6 space-y-4">
            <div className="p-4 rounded-xl bg-muted/20 border border-border space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Customer:</span>
                <span className="font-bold text-foreground">{selectedCreditCustomer?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Operating Company:</span>
                <span className="font-semibold text-foreground">
                  {companies.find((c) => c.id === selectedCreditCustomer?.company_id)?.name ||
                    "All Companies"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Account Status:</span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  {selectedCreditCustomer?.status || "Active"}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground">Credit Limit (₹)</label>
              <input
                type="number"
                step="1000"
                value={editCreditLimit}
                onChange={(e) => setEditCreditLimit(e.target.value)}
                required
                className="w-full h-10 px-3 text-xs rounded-lg border border-border bg-card font-semibold focus:outline-none focus:ring-1 focus:ring-primary"
                placeholder="e.g. 500000"
              />
              <p className="text-[11px] text-muted-foreground">
                Maximum permissible outstanding exposure before warning alerts trigger.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground">
                Credit Days (Payment Terms)
              </label>
              <input
                type="number"
                min="0"
                max="180"
                value={editCreditDays}
                onChange={(e) => setEditCreditDays(e.target.value)}
                required
                className="w-full h-10 px-3 text-xs rounded-lg border border-border bg-card font-semibold focus:outline-none focus:ring-1 focus:ring-primary"
                placeholder="e.g. 30"
              />
              <p className="text-[11px] text-muted-foreground">
                Permitted payment settlement window in days from invoice generation.
              </p>
            </div>

            <div className="pt-4 flex gap-3">
              <Button
                type="button"
                variant="outline"
                className="flex-1 text-xs"
                onClick={() => setEditCreditModal(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={savingCreditLimit}
                className="flex-1 text-xs font-bold bg-primary text-primary-foreground hover:bg-primary/90"
              >
                {savingCreditLimit ? "Saving..." : "Save Credit Terms"}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      {/* WAREHOUSE RELEASE — photo → Going for delivery */}
      <Sheet
        open={!!warehouseOrder}
        onOpenChange={(open) => {
          if (!open) {
            setWarehouseOrder(null);
            setWarehousePhoto(null);
            setWarehousePhotoError("");
          }
        }}
      >
        <SheetContent className="w-full sm:max-w-md overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <Camera className="size-5 text-primary" />
              Warehouse release
            </SheetTitle>
            <SheetDescription>
              Order #{warehouseOrder?.id} · {warehouseOrder?.customer_name}. Upload a photo to mark
              Going for delivery.
            </SheetDescription>
          </SheetHeader>
          <form onSubmit={handleWarehouseRelease} className="mt-6 space-y-4">
            <div className="rounded-xl border border-border bg-muted/20 p-3 text-xs space-y-1">
              <p className="font-semibold text-foreground">{warehouseOrder?.items_summary || "Items"}</p>
              {warehouseOrder?.delivery_address ? (
                <p className="text-muted-foreground">{warehouseOrder.delivery_address}</p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Button
                type="button"
                variant="outline"
                className="w-full h-10 text-xs font-semibold gap-1.5"
                onClick={() => void captureWarehousePhoto()}
              >
                <Camera className="size-3.5" />
                {warehousePhoto ? "Retake photo" : "Take warehouse photo"}
              </Button>
              {warehousePhotoError ? (
                <p className="text-[11px] text-destructive">{warehousePhotoError}</p>
              ) : null}
              {warehousePhoto ? (
                <img
                  src={warehousePhoto}
                  alt="Warehouse release"
                  className="w-full rounded-xl border border-border object-cover max-h-56"
                />
              ) : null}
            </div>

            <label className="drawer-field">
              Notes (optional)
              <textarea
                rows={2}
                value={warehouseNotes}
                onChange={(e) => setWarehouseNotes(e.target.value)}
                placeholder="Batch, bay, packing note…"
              />
            </label>

            <Button
              type="submit"
              className="w-full h-10 font-bold"
              disabled={warehouseSaving || !warehousePhoto}
            >
              {warehouseSaving ? "Releasing..." : "Mark Going for delivery"}
            </Button>
          </form>
        </SheetContent>
      </Sheet>

      {/* DRIVER PROOF OF DELIVERY (POD) SHEET */}
      <Sheet open={podModal} onOpenChange={setPodModal}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <Truck className="size-5 text-primary" />
              Proof of Delivery (POD)
            </SheetTitle>
            <SheetDescription>
              Record delivery verification for Order #{selectedDeliveryForPod?.order_id}
            </SheetDescription>
          </SheetHeader>

          <form onSubmit={handleSubmittingPod} className="mt-6 space-y-5">
            {/* Outcome Selection: Complete / Partial / Failed */}
            <div>
              <label className="text-xs font-bold text-foreground block mb-2">
                Delivery Outcome Verification *
              </label>
              <div className="grid grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setPodOutcome("Delivered");
                    setPodDeliveredQty(String(podOrderPendingQty));
                    setPodRemainingQty("0");
                  }}
                  className={`p-2.5 rounded-xl border text-xs font-bold flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                    podOutcome === "Delivered"
                      ? "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 ring-2 ring-emerald-500/30"
                      : "border-border bg-card text-muted-foreground hover:bg-muted/50"
                  }`}
                >
                  <Check className="size-4" />
                  <span>Complete</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPodOutcome("Partially Delivered");
                    const half = Math.max(1, Math.floor(podOrderPendingQty / 2));
                    setPodDeliveredQty(String(half));
                    setPodRemainingQty(String(Math.max(0, podOrderPendingQty - half)));
                  }}
                  className={`p-2.5 rounded-xl border text-xs font-bold flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                    podOutcome === "Partially Delivered"
                      ? "border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-400 ring-2 ring-amber-500/30"
                      : "border-border bg-card text-muted-foreground hover:bg-muted/50"
                  }`}
                >
                  <Package className="size-4" />
                  <span>Partial</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPodOutcome("Failed");
                    setPodDeliveredQty("0");
                    setPodRemainingQty(String(podOrderPendingQty));
                  }}
                  className={`p-2.5 rounded-xl border text-xs font-bold flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                    podOutcome === "Failed"
                      ? "border-red-500 bg-red-500/15 text-red-700 dark:text-red-400 ring-2 ring-red-500/30"
                      : "border-border bg-card text-muted-foreground hover:bg-muted/50"
                  }`}
                >
                  <X className="size-4" />
                  <span>Failed</span>
                </button>
              </div>
            </div>

            {/* RECEIVER DETAILS (Mandatory for Complete & Partial) */}
            {podOutcome !== "Failed" && (
              <div className="space-y-3 p-3.5 rounded-xl border border-border bg-muted/20">
                <p className="text-xs font-bold text-foreground">Receiver Sign-off Details</p>
                <div className="grid grid-cols-2 gap-3">
                  <label className="drawer-field">
                    Received By Name <span className="text-destructive">*</span>
                    <input
                      required
                      value={podReceiverName}
                      onChange={(e) => setPodReceiverName(e.target.value)}
                      placeholder="Receiver person name"
                    />
                  </label>
                  <label className="drawer-field">
                    Receiver Phone Number
                    <input
                      value={podReceiverPhone}
                      onChange={(e) => setPodReceiverPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                    />
                  </label>
                </div>
              </div>
            )}

            {/* PARTIAL QUANTITY VALIDATION */}
            {podOutcome === "Partially Delivered" && (
              <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 space-y-3">
                <p className="text-xs font-bold text-amber-800 dark:text-amber-300">
                  Partial Delivery Quantity
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <label className="drawer-field">
                    Delivered Quantity *
                    <input
                      type="number"
                      required
                      min="1"
                      max={podOrderPendingQty}
                      value={podDeliveredQty}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value) || 0;
                        setPodDeliveredQty(e.target.value);
                        setPodRemainingQty(String(Math.max(0, podOrderPendingQty - val)));
                      }}
                    />
                  </label>
                  <label className="drawer-field">
                    Pending for next delivery
                    <input
                      type="number"
                      readOnly
                      value={podRemainingQty}
                      className="bg-muted text-muted-foreground font-bold cursor-not-allowed"
                    />
                  </label>
                </div>
                <label className="drawer-field">
                  Partial delivery notes *
                  <input
                    required
                    value={podReturnNotes}
                    onChange={(e) => setPodReturnNotes(e.target.value)}
                    placeholder="e.g. 5 Pouch pending until stock is replenished"
                  />
                </label>
              </div>
            )}

            {/* FAILURE REASONS */}
            {podOutcome === "Failed" && (
              <div className="p-3.5 rounded-xl border border-red-500/30 bg-red-500/10 space-y-3">
                <p className="text-xs font-bold text-red-800 dark:text-red-300">
                  Delivery Attempt Failure Details
                </p>
                <label className="drawer-field">
                  Reason for Failure *
                  <select
                    value={podFailureReason}
                    onChange={(e) => setPodFailureReason(e.target.value)}
                  >
                    <option value="Customer unavailable / door locked">
                      Customer unavailable / door locked
                    </option>
                    <option value="Address not found / road inaccessible">
                      Address not found / road inaccessible
                    </option>
                    <option value="Customer rejected order">Customer rejected order</option>
                    <option value="Damaged in transit / quality dispute">
                      Damaged in transit / quality dispute
                    </option>
                    <option value="Payment not settled upon delivery">
                      Payment not settled upon delivery
                    </option>
                    <option value="Vehicle breakdown / emergency">
                      Vehicle breakdown / emergency
                    </option>
                  </select>
                </label>
                <label className="drawer-field">
                  Return-Goods Handling & Disposition
                  <input
                    required
                    value={podReturnNotes}
                    onChange={(e) => setPodReturnNotes(e.target.value)}
                    placeholder="e.g. Entire consignment returned to origin warehouse"
                  />
                </label>
              </div>
            )}

            <div className="space-y-2 p-3.5 rounded-xl border border-border bg-card">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <MapPin className="size-4 text-primary" /> Delivery location *
                </span>
                {podGps && (
                  <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                    Locked
                  </span>
                )}
              </div>
              {podGps && (
                <p className="text-[11px] text-muted-foreground font-mono truncate">
                  {podGps.lat.toFixed(4)}, {podGps.lng.toFixed(4)} · {podGps.time}
                </p>
              )}
              <button
                type="button"
                onClick={() => void capturePodLocation()}
                className="w-full py-1.5 px-2 rounded-lg text-xs font-semibold bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <MapPin className="size-3" />
                <span>{podGps ? "Refresh GPS" : "Get GPS"}</span>
              </button>
              {podGpsError && <p className="text-[11px] text-destructive">{podGpsError}</p>}
            </div>

            <div className="space-y-2 p-3.5 rounded-xl border border-border bg-card">
              <label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Camera className="size-4 text-primary" />
                Delivery Photo *
              </label>
              <button
                type="button"
                onClick={() => void handleTakePodPhoto()}
                className="w-full py-1.5 px-2 rounded-lg text-xs font-semibold bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Camera className="size-3" />
                <span>{podPhotoPreview ? "Retake Photo" : "Take Photo"}</span>
              </button>
              {podPhotoError && <p className="text-[11px] text-destructive">{podPhotoError}</p>}
              {podPhotoPreview && (
                <div className="mt-2 relative rounded-lg overflow-hidden border border-border max-h-40">
                  <img
                    src={podPhotoPreview}
                    alt="POD Capture Preview"
                    className="w-full h-40 object-cover"
                  />
                  <button
                    type="button"
                    aria-label="Remove delivery photo"
                    onClick={() => {
                      setPodPhotoPreview(null);
                      setPodPhotoUrls([]);
                      setPodPhotoError("");
                    }}
                    className="absolute top-1.5 right-1.5 size-8 rounded-full bg-black/75 text-white flex items-center justify-center shadow-sm active:bg-black"
                  >
                    <X className="size-4" />
                  </button>
                </div>
              )}
            </div>

            <label className="drawer-field">
              Remarks
              <input
                value={podRemarks}
                onChange={(e) => setPodRemarks(e.target.value)}
                placeholder="Optional"
              />
            </label>

            <Button
              type="submit"
              disabled={!deliveryProofReady(podGps, podPhotoUrls)}
              className={`w-full h-11 text-xs font-extrabold shadow-sm ${
                podOutcome === "Delivered"
                  ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                  : podOutcome === "Partially Delivered"
                    ? "bg-amber-600 hover:bg-amber-700 text-white"
                    : "bg-red-600 hover:bg-red-700 text-white"
              }`}
            >
              <Check className="size-4 mr-1.5" />
              Submit ({podOutcome})
            </Button>
          </form>
        </SheetContent>
      </Sheet>

      {/* RECORD PAYMENT SHEET */}
      <Sheet open={paymentModal} onOpenChange={setPaymentModal}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Add / Verify Payment — {selectedInvoiceForPayment?.id}</SheetTitle>
            <SheetDescription>
              Customer: {selectedInvoiceForPayment?.customer_name}
            </SheetDescription>
          </SheetHeader>
          <form onSubmit={handleRecordPaymentSubmit} className="mt-6 space-y-4">
            <div className="rounded border border-border p-3 text-xs bg-muted/20">
              <p>
                Invoice Total:{" "}
                <b className="font-semibold">{money(selectedInvoiceForPayment?.amount || 0)}</b>
              </p>
              <p className="mt-1">
                Remaining:{" "}
                <b className="font-semibold text-warning">
                  {money(selectedInvoiceForPayment?.remaining_amount || 0)}
                </b>
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: "full" as const, label: "Full payment" },
                  { id: "partial" as const, label: "Partial payment" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setPaySettlement(opt.id);
                    const rem = Number(selectedInvoiceForPayment?.remaining_amount || 0);
                    if (opt.id === "full" && rem > 0) setPayAmount(String(rem));
                  }}
                  className={`rounded-lg border px-3 py-2 text-xs font-bold ${
                    paySettlement === opt.id
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-background hover:bg-muted/40"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <label className="drawer-field">
              Amount to Record (₹) <span className="text-destructive">*</span>
              <input
                type="number"
                required
                min="0.01"
                step="any"
                max={Number(selectedInvoiceForPayment?.remaining_amount || 0) || undefined}
                value={payAmount}
                readOnly={paySettlement === "full"}
                onChange={(e) => {
                  setPayAmount(e.target.value);
                  if (paySettlement === "full") setPaySettlement("partial");
                }}
              />
            </label>
            <label className="drawer-field">
              Mode of Payment
              <select
                value={payMethod}
                onChange={(e) =>
                  setPayMethod(
                    e.target.value as "Online" | "Cash" | "Bank Transfer" | "Cheque" | "UPI",
                  )
                }
              >
                <option value="Online">Online (UTR)</option>
                <option value="Cash">Cash</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="UPI">UPI</option>
                <option value="Cheque">Cheque</option>
              </select>
            </label>
            <label className="drawer-field">
              Date of Payment <span className="text-destructive">*</span>
              <input
                type="date"
                required
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
              />
            </label>
            {(payMethod === "Online" || payMethod === "Bank Transfer" || payMethod === "UPI") && (
              <label className="drawer-field">
                UTR Number <span className="text-destructive">*</span>
                <input
                  required
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="Enter UTR / Transaction ID"
                />
              </label>
            )}
            {payMethod === "Cash" && (
              <label className="drawer-field">
                Paid to whom <span className="text-destructive">*</span>
                <input
                  required
                  value={payPaidTo}
                  onChange={(e) => setPayPaidTo(e.target.value)}
                  placeholder="Person who received cash"
                />
              </label>
            )}
            {payMethod === "Cheque" && (
              <label className="drawer-field">
                Cheque Number
                <input
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="Enter Cheque Number"
                />
              </label>
            )}
            <Button type="submit" className="w-full mt-6">
              Submit Payment Receipt
            </Button>
          </form>
        </SheetContent>
      </Sheet>

      {/* NEW CUSTOMER PO / VERBAL ORDER SHEET */}
      <Sheet
        open={poSheetOpen}
        onOpenChange={(open) => {
          setPoSheetOpen(open);
          if (!open) {
            setPoReading(false);
            setPoExtractDraft(null);
            setPoExtractEditing(false);
            setPoFieldsReady(false);
            setPoExtractHint("");
          }
        }}
      >
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
          <SheetHeader>
            <SheetTitle>New customer order</SheetTitle>
            <SheetDescription>
              {poSource === "customer_po"
                ? "Upload the Customer PO. Review extracted details, click OK, then the order form appears."
                : "Select the company for this order, then enter the verbal order details."}
            </SheetDescription>
          </SheetHeader>
          <form
            className="mt-6 space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              if (poReading) {
                toast.message("Still reading the PO…");
                return;
              }
              if (poSource === "customer_po" && !poFieldsReady) {
                toast.message("Upload the PO and click OK first.");
                return;
              }
              const customer = dbCustomers.find((c) => c.id === poCustomerId);
              const product = poProducts.find((p) => p.id === custProductId);
              const qty = Number(poQty);
              const rate = Number(poRate);
              if (!poCompanyId || !customer || !product || !(qty > 0) || !(rate > 0)) {
                toast.error("Required fields missing", {
                  description: "Select the company, customer and product, then enter quantity and rate.",
                });
                return;
              }
              if (poSource === "customer_po" && (!poNumber.trim() || !poPdfFile)) {
                toast.error("Customer PO details missing", {
                  description: "Enter the customer's PO number and attach the PO PDF.",
                });
                return;
              }
              setPoSaving(true);
              try {
                const actorName = currentUser?.name || "Supervisor";
                let documentId: string | undefined;
                if (poSource === "customer_po" && poPdfFile) {
                  const doc = await uploadDocument({
                    file: poPdfFile,
                    title: `Customer PO ${poNumber.trim()} — ${customer.name}`,
                    category: "customer_po",
                    companyId: poCompanyId as CompanyId,
                    notes: poDate ? `PO date ${poDate}` : "",
                    uploadedBy: actorName,
                    uploadedByRole: currentUser?.role as RoleType,
                  });
                  documentId = doc.id;
                }
                const subtotal = qty * rate;
                const gst = Math.round(subtotal * Number(poGstRate)) / 100;
                const res = await createOrder({
                  companyId: poCompanyId,
                  customerName: customer.name,
                  customerId: customer.id,
                  productId: product.id,
                  productName: product.name,
                  quantity: qty,
                  unit: product.unit,
                  unitPrice: rate,
                  tax: gst,
                  creatorName: actorName,
                });
                if (!res.success || !res.orderId) {
                  toast.error("Could not create order", { description: res.error || "Try again." });
                  return;
                }
                await saveOrderSalesDetails(
                  res.orderId,
                  {
                    source: poSource,
                    customerPoNumber: poSource === "customer_po" ? poNumber : undefined,
                    customerPoDate: poSource === "customer_po" && poDate ? poDate : undefined,
                    customerPoValidUntil:
                      poSource === "customer_po" && poExtractDraft?.poValidUntil
                        ? poExtractDraft.poValidUntil
                        : undefined,
                    customerPoDocumentId: documentId,
                    proformaRequired: poNeedsProforma,
                  },
                  actorName,
                );
                toast.success(
                  res.shortage
                    ? `Order ${res.orderId} created — stock replenishment needed`
                    : `Order ${res.orderId} created`,
                  {
                    description: res.shortage
                      ? `${res.shortageQty} ${product.unit} remain to fulfill. The order is recorded for the full quantity; approve it, then record partial deliveries as stock arrives.`
                      : poNeedsProforma
                        ? "Proforma is required: send it before raising the sales invoice."
                        : "Raise the sales invoice from Accounts when ready.",
                });
                setPoSheetOpen(false);
                setPoCustomerId("");
                setPoNumber("");
                setPoDate("");
                setPoPdfFile(null);
                setPoExtractDraft(null);
                setPoFieldsReady(false);
                setPoExtractHint("");
                setCustProductId("");
                setPoQty("");
                setPoRate("");
                setPoNeedsProforma(false);
                reloadData();
              } catch (err) {
                toast.error("Could not save order", {
                  description: err instanceof Error ? err.message : "Try again.",
                });
              } finally {
                setPoSaving(false);
              }
            }}
          >
            <label className="drawer-field">
              Order type
              <select
                value={poSource}
                onChange={(e) => {
                  const next = e.target.value as "customer_po" | "verbal";
                  setPoSource(next);
                  setPoExtractDraft(null);
                  setPoExtractEditing(false);
                  setPoFieldsReady(next === "verbal");
                  setPoExtractHint("");
                  if (next === "verbal") setPoPdfFile(null);
                }}
              >
                <option value="customer_po">Customer PO (PDF)</option>
                <option value="verbal">Verbal order</option>
              </select>
            </label>

            <label className="drawer-field">
              Company <span className="text-destructive">*</span>
              <select
                value={poCompanyId}
                disabled={poReading || poSaving}
                onChange={(e) => {
                  const nextCompany = e.target.value as CompanyId | "";
                  setPoCompanyId(nextCompany);
                  setPoCustomerId("");
                  setCustProductId("");
                  setPoExtractDraft(null);
                  setPoExtractEditing(false);
                  setPoFieldsReady(false);
                  setPoPdfFile(null);
                  setPoNumber("");
                  setPoDate("");
                  setPoQty("");
                  setPoRate("");
                  setPoExtractHint("");
                }}
                required
              >
                <option value="">Select company…</option>
                {companies.map((companyOption) => (
                  <option key={companyOption.id} value={companyOption.id}>
                    {companyOption.name}
                  </option>
                ))}
              </select>
            </label>

            {poSource === "customer_po" && (
              <label className="drawer-field">
                Upload Customer PO (PDF or photo) <span className="text-destructive">*</span>
                <input
                  type="file"
                  accept="application/pdf,image/*"
                  disabled={poReading || !poCompanyId}
                  onChange={async (e) => {
                    const file = e.target.files?.[0] || null;
                    e.target.value = "";
                    setPoPdfFile(file);
                    setPoExtractDraft(null);
                    setPoExtractEditing(false);
                    setPoFieldsReady(false);
                    setPoExtractHint("");
                    setPoCustomerId("");
                    setPoNumber("");
                    setPoDate("");
                    setCustProductId("");
                    setPoQty("");
                    setPoRate("");
                    if (!file) return;
                    setPoReading(true);
                    try {
                      const result = await readCustomerPoFromFile({
                        file,
                        actorRole: currentUser?.role as RoleType | undefined,
                        companyId: poCompanyId as CompanyId,
                        products: dbProducts.filter(
                          (product) =>
                            product.company_id === poCompanyId || product.company_id === "all",
                        ),
                        customers: dbCustomers.filter(
                          (customer) => customer.company_id === poCompanyId,
                        ),
                      });
                      setPoExtractDraft(result);
                    } catch (err) {
                      toast.error(
                        err instanceof Error ? err.message : "Could not read this PO.",
                      );
                    } finally {
                      setPoReading(false);
                    }
                  }}
                />
                {poReading ? (
                  <span className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <Loader2 className="size-3 animate-spin" />
                    Reading document…
                  </span>
                ) : poPdfFile ? (
                  <span className="mt-1 block text-[11px] text-muted-foreground">
                    Attached: {poPdfFile.name}
                  </span>
                ) : !poCompanyId ? (
                  <span className="mt-1 block text-[11px] text-muted-foreground">
                    Select the company before uploading a PO.
                  </span>
                ) : (
                  <span className="mt-1 block text-[11px] text-muted-foreground">
                    Upload the PO. Extracted details appear next — click OK to open the order form.
                  </span>
                )}
              </label>
            )}

            {poSource === "customer_po" && poReading && (
              <div className="rounded-lg border border-border bg-muted/20 p-4 text-sm text-muted-foreground">
                Extracting customer, PO number, date, product, quantity and rate…
              </div>
            )}

            {poSource === "customer_po" && !poReading && poExtractDraft && !poFieldsReady && (
              <div className="space-y-3 rounded-lg border border-border bg-muted/15 p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-foreground">Extracted from PO</p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 shrink-0 text-xs"
                    onClick={() => setPoExtractEditing((editing) => !editing)}
                  >
                    {poExtractEditing ? "Done editing" : "Edit details"}
                  </Button>
                </div>
                {poExtractDraft.warning ? (
                  <p className="text-[11px] text-amber-700 dark:text-amber-400">
                    {poExtractDraft.warning}
                  </p>
                ) : null}
                <dl className="grid grid-cols-1 gap-2.5 text-xs">
                  <div className="flex justify-between gap-3">
                    <dt className="shrink-0 text-muted-foreground">Customer / buyer</dt>
                    <dd className="text-right font-medium break-words">
                      {poExtractDraft.customerName || "—"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="shrink-0 text-muted-foreground">PO number</dt>
                    <dd className="text-right font-medium">{poExtractDraft.poNumber || "—"}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="shrink-0 text-muted-foreground">PO date</dt>
                    <dd className="text-right font-medium">{poExtractDraft.poDate || "—"}</dd>
                  </div>
                  {poExtractDraft.poValidity ? (
                    <div className="rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-2 flex justify-between gap-3">
                      <dt className="shrink-0 font-semibold text-amber-800 dark:text-amber-300">
                        Contract end date
                      </dt>
                      <dd className="text-right font-semibold text-amber-900 dark:text-amber-200">
                        {poExtractDraft.poValidUntil
                          ? formatCustomerPoValidUntil(poExtractDraft.poValidUntil)
                          : "Enter the exact date"}
                      </dd>
                    </div>
                  ) : null}
                  <div className="flex justify-between gap-3">
                    <dt className="shrink-0 text-muted-foreground">Product (from PDF)</dt>
                    <dd className="text-right font-medium break-words">
                      {poExtractDraft.productName || "—"}
                    </dd>
                  </div>
                  {poExtractDraft.productCode ? (
                    <div className="flex justify-between gap-3">
                      <dt className="shrink-0 text-muted-foreground">Product code</dt>
                      <dd className="text-right font-medium">{poExtractDraft.productCode}</dd>
                    </div>
                  ) : null}
                  <div className="rounded-md border border-primary/30 bg-primary/10 px-2.5 py-2 flex justify-between gap-3">
                    <dt className="shrink-0 font-semibold text-primary">Quantity</dt>
                    <dd className="text-right text-sm font-bold tabular-nums text-foreground">
                      {poExtractDraft.quantity
                        ? `${poExtractDraft.quantity}${poExtractDraft.unit ? ` ${poExtractDraft.unit}` : ""}`
                        : "—"}
                    </dd>
                  </div>
                  <div className="rounded-md border border-primary/30 bg-primary/10 px-2.5 py-2 flex justify-between gap-3">
                    <dt className="shrink-0 font-semibold text-primary">Rate (₹)</dt>
                    <dd className="text-right text-sm font-bold tabular-nums text-foreground">
                      {poExtractDraft.rate || "—"}
                    </dd>
                  </div>
                  {poExtractDraft.lineAmount ? (
                    <div className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-2 flex justify-between gap-3">
                      <dt className="shrink-0 font-semibold text-emerald-700 dark:text-emerald-400">
                        Taxable value
                      </dt>
                      <dd className="text-right text-sm font-bold tabular-nums text-foreground">
                        ₹{poExtractDraft.lineAmount}
                      </dd>
                    </div>
                  ) : null}
                  {poExtractDraft.poNetAmount ? (
                    <div className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-2 flex justify-between gap-3">
                      <dt className="shrink-0 font-semibold text-emerald-700 dark:text-emerald-400">
                        Total value
                      </dt>
                      <dd className="text-right text-sm font-bold tabular-nums text-foreground">
                        ₹{poExtractDraft.poNetAmount}
                      </dd>
                    </div>
                  ) : null}
                  {poExtractDraft.poGstAmount ? (
                    <div className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-2 flex justify-between gap-3">
                      <dt className="shrink-0 font-semibold text-emerald-700 dark:text-emerald-400">
                        GST amount
                        {poExtractDraft.poGstBreakdown ? (
                          <span className="mt-0.5 block text-[10px] font-normal text-muted-foreground">
                            {poExtractDraft.poGstBreakdown}
                          </span>
                        ) : null}
                      </dt>
                      <dd className="text-right text-sm font-bold tabular-nums text-foreground">
                        ₹{poExtractDraft.poGstAmount}
                      </dd>
                    </div>
                  ) : null}
                  {(poExtractDraft.gstin ||
                    poExtractDraft.email ||
                    poExtractDraft.phone ||
                    poExtractDraft.address ||
                    poExtractDraft.needsCustomerCreate) && (
                    <>
                      <div className="col-span-full border-t border-border pt-2 mt-1">
                        <p className="text-[11px] font-semibold text-foreground">
                          Customer profile from PO
                          {poExtractDraft.needsCustomerCreate
                            ? " (will be created on OK)"
                            : poExtractDraft.needsCustomerUpdate
                              ? " (missing fields will be filled on OK)"
                              : ""}
                        </p>
                      </div>
                      {poExtractDraft.gstin ? (
                        <div className="flex justify-between gap-3">
                          <dt className="shrink-0 text-muted-foreground">GSTIN</dt>
                          <dd className="text-right font-medium">{poExtractDraft.gstin}</dd>
                        </div>
                      ) : null}
                      {poExtractDraft.email ? (
                        <div className="flex justify-between gap-3">
                          <dt className="shrink-0 text-muted-foreground">Email</dt>
                          <dd className="text-right font-medium break-all">
                            {poExtractDraft.email}
                          </dd>
                        </div>
                      ) : null}
                      {poExtractDraft.phone ? (
                        <div className="flex justify-between gap-3">
                          <dt className="shrink-0 text-muted-foreground">Phone</dt>
                          <dd className="text-right font-medium">{poExtractDraft.phone}</dd>
                        </div>
                      ) : null}
                      {poExtractDraft.address ? (
                        <div className="flex justify-between gap-3">
                          <dt className="shrink-0 text-muted-foreground">Address</dt>
                          <dd className="text-right font-medium break-words">
                            {poExtractDraft.address}
                          </dd>
                        </div>
                      ) : null}
                      {poExtractDraft.website ? (
                        <div className="flex justify-between gap-3">
                          <dt className="shrink-0 text-muted-foreground">Website</dt>
                          <dd className="text-right font-medium">{poExtractDraft.website}</dd>
                        </div>
                      ) : null}
                      {poExtractDraft.cin ? (
                        <div className="flex justify-between gap-3">
                          <dt className="shrink-0 text-muted-foreground">CIN</dt>
                          <dd className="text-right font-medium">{poExtractDraft.cin}</dd>
                        </div>
                      ) : null}
                    </>
                  )}
                </dl>
                {poExtractEditing && (
                  <div className="grid grid-cols-1 gap-3 border-t border-border pt-3 sm:grid-cols-2">
                    {[
                      { label: "Customer / buyer", key: "customerName", type: "text" },
                      { label: "PO number", key: "poNumber", type: "text" },
                      { label: "PO date", key: "poDate", type: "date" },
                      { label: "Contract end date", key: "poValidUntil", type: "date" },
                      { label: "Product", key: "productName", type: "text" },
                      { label: "Product code", key: "productCode", type: "text" },
                      { label: "Quantity", key: "quantity", type: "number" },
                      { label: "Unit", key: "unit", type: "text" },
                      { label: "Rate (₹)", key: "rate", type: "number" },
                      { label: "Taxable value", key: "lineAmount", type: "number" },
                      { label: "Total value", key: "poNetAmount", type: "number" },
                      { label: "GST amount", key: "poGstAmount", type: "number" },
                      { label: "GST split", key: "poGstBreakdown", type: "text" },
                      { label: "GSTIN", key: "gstin", type: "text" },
                      { label: "Email", key: "email", type: "email" },
                      { label: "Phone", key: "phone", type: "tel" },
                      { label: "Website", key: "website", type: "text" },
                      { label: "CIN", key: "cin", type: "text" },
                    ].map((field) => (
                      <label key={field.key} className="drawer-field">
                        {field.label}
                        <input
                          type={field.type}
                          step={field.type === "number" ? "any" : undefined}
                          value={String(poExtractDraft[field.key as keyof CustomerPoReadResult] || "")}
                          onChange={(event) => updatePoExtractField(field.key as keyof CustomerPoReadResult, event.target.value)}
                        />
                      </label>
                    ))}
                    <label className="drawer-field sm:col-span-2">
                      Address
                      <textarea
                        rows={3}
                        value={poExtractDraft.address || ""}
                        onChange={(event) => updatePoExtractField("address", event.target.value)}
                      />
                    </label>
                  </div>
                )}
                {poExtractDraft.catalogNote ? (
                  <p className="text-[11px] text-muted-foreground">{poExtractDraft.catalogNote}</p>
                ) : null}
                <div className="flex gap-2 pt-1">
                  <Button
                    type="button"
                    className="flex-1 font-bold text-xs"
                    disabled={poReading || poSaving}
                    onClick={async () => {
                      const draft = poExtractDraft;
                      if (!draft) return;
                      if (draft.poNumber) setPoNumber(draft.poNumber);
                      if (draft.poDate) setPoDate(draft.poDate);
                      if (draft.quantity) setPoQty(draft.quantity);
                      if (draft.rate) setPoRate(draft.rate);
                      if (draft.productId) setCustProductId(draft.productId);

                      if (draft.productName && !draft.productId) {
                        setPoSaving(true);
                        try {
                          const targetCompany = poCompanyId || "asian";
                          const catalogProducts = await fetchProducts("all");
                          const normalizedName = draft.productName.trim().toLowerCase();
                          const existingProduct = catalogProducts.find(
                            (item) =>
                              item.company_id === targetCompany &&
                              item.name.trim().toLowerCase() === normalizedName,
                          );
                          if (existingProduct?.id) {
                            setCustProductId(existingProduct.id);
                            setPoExtractHint("");
                          } else {
                            const code = draft.productCode || `CPO-${Date.now()}`;
                            const codeInUse = catalogProducts.some(
                              (item) => item.code.toLowerCase() === code.toLowerCase(),
                            );
                            const createdProduct = await createProduct({
                              companyId: targetCompany,
                              code: codeInUse ? `CPO-${Date.now()}` : code,
                              name: draft.productName.trim(),
                              category: "Customer PO",
                              unit: draft.unit || "units",
                              unitPrice: Number(draft.rate) || 0,
                              wholesalePrice: Number(draft.rate) || 0,
                              onHand: 0,
                              reorderLevel: 0,
                              creatorName: currentUser?.name || "Supervisor",
                            });
                            if (!createdProduct.id) {
                              throw new Error("The product was saved without a catalog ID.");
                            }
                            setDbProducts((items) => [...items, createdProduct]);
                            setCustProductId(createdProduct.id);
                            setPoExtractHint("");
                            toast.success(`Product added to catalog: ${createdProduct.name}`);
                          }
                        } catch (err) {
                          toast.error("Could not add product to catalog", {
                            description:
                              err instanceof Error ? err.message : "Try adding the product manually.",
                          });
                          return;
                        } finally {
                          setPoSaving(false);
                        }
                      }

                      let customerId = draft.customerId || "";
                      if (draft.needsCustomerCreate && draft.customerName.trim()) {
                        setPoSaving(true);
                        try {
                          const companyId = poCompanyId || "asian";
                          const noteBits = [
                            draft.gstin ? `GSTIN: ${draft.gstin}` : "",
                            draft.website ? `Web: ${draft.website}` : "",
                            draft.cin ? `CIN: ${draft.cin}` : "",
                            `Created from Customer PO ${draft.poNumber || ""}`.trim(),
                          ].filter(Boolean);
                          const created = await createCustomer({
                            companyId,
                            name: draft.customerName.trim(),
                            phone: draft.phone || undefined,
                            email: draft.email || undefined,
                            gstin: draft.gstin || undefined,
                            billingAddress: draft.address || undefined,
                            address: draft.address || undefined,
                            notes: noteBits.join(" · "),
                            creatorName: currentUser?.name || "Supervisor",
                          });
                          customerId = created.id || "";
                          toast.success(`Customer profile created: ${created.name}`);
                          reloadData();
                        } catch (err) {
                          toast.error("Could not create customer profile", {
                            description:
                              err instanceof Error ? err.message : "Pick a customer on the form.",
                          });
                        } finally {
                          setPoSaving(false);
                        }
                      } else if (
                        draft.customerId &&
                        [draft.phone, draft.email, draft.address, draft.gstin, draft.cin, draft.website]
                          .some((value) => Boolean(value?.trim()))
                      ) {
                        setPoSaving(true);
                        try {
                          const existing = dbCustomers.find((c) => c.id === draft.customerId);
                          const fields = new Set<string>();
                          if (draft.phone) fields.add("phone");
                          if (draft.email) fields.add("email");
                          if (draft.address) fields.add("address");
                          if (draft.gstin) fields.add("GSTIN");
                          if (draft.cin) fields.add("CIN");
                          if (draft.website) fields.add("website");
                          const noteParts = (existing?.notes || "")
                            .split("·")
                            .map((part) => part.trim())
                            .filter((part) => part && !/^(GSTIN|CIN|Web):/i.test(part));
                          if (draft.gstin) {
                            noteParts.push(`GSTIN: ${draft.gstin}`);
                          }
                          if (draft.cin) {
                            noteParts.push(`CIN: ${draft.cin}`);
                          }
                          if (draft.website) {
                            noteParts.push(`Web: ${draft.website}`);
                          }
                          const nextNotes = noteParts.join(" · ");
                          await updateCustomer({
                            id: draft.customerId,
                            name: draft.customerName.trim() || existing?.name,
                            phone: fields.has("phone") ? draft.phone || undefined : undefined,
                            email: fields.has("email") ? draft.email || undefined : undefined,
                            address: fields.has("address") ? draft.address || undefined : undefined,
                            notes:
                              fields.has("GSTIN") || fields.has("CIN") || fields.has("website")
                                ? nextNotes
                                : undefined,
                            userName: currentUser?.name || "Supervisor",
                            companyId: existing?.company_id,
                          });
                          toast.success(
                            `Updated customer profile: ${(draft.customerUpdateFields || []).join(", ")}`,
                          );
                          reloadData();
                        } catch (err) {
                          toast.error("Could not update customer profile", {
                            description:
                              err instanceof Error ? err.message : "Continue and edit manually.",
                          });
                        } finally {
                          setPoSaving(false);
                        }
                      }

                      if (customerId) setPoCustomerId(customerId);

                      setPoExtractHint("");
                      setPoFieldsReady(true);
                      toast.success("Details applied — complete the order form.");
                    }}
                  >
                    {poSaving
                      ? poExtractDraft.needsCustomerCreate
                        ? "Creating customer…"
                        : "Updating customer…"
                      : poExtractDraft.needsCustomerCreate
                        ? "OK — create customer & continue"
                        : poExtractDraft.needsCustomerUpdate
                          ? "OK — update customer & continue"
                          : "OK"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="font-bold text-xs"
                    onClick={() => {
                      setPoExtractDraft(null);
                      setPoPdfFile(null);
                      setPoFieldsReady(false);
                    }}
                  >
                    Re-upload
                  </Button>
                </div>
              </div>
            )}

            {(poSource === "verbal" || poFieldsReady) && (
              <>
                <label className="drawer-field">
                  Customer <span className="text-destructive">*</span>
                  <select
                    value={poCustomerId}
                    onChange={(e) => setPoCustomerId(e.target.value)}
                    required
                  >
                    <option value="">
                      {poSource === "customer_po" ? "Filled from PO…" : "Select customer…"}
                    </option>
                    {dbCustomers
                      .filter((c) => c.company_id === poCompanyId)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                </label>
                {poSource === "customer_po" && (
                  <>
                    <label className="drawer-field">
                      Customer PO number <span className="text-destructive">*</span>
                      <input
                        value={poNumber}
                        onChange={(e) => setPoNumber(e.target.value)}
                        placeholder="Filled from PO…"
                        required
                      />
                    </label>
                    <label className="drawer-field">
                      Customer PO date
                      <input
                        type="date"
                        value={poDate}
                        onChange={(e) => setPoDate(e.target.value)}
                      />
                    </label>
                  </>
                )}
                <label className="drawer-field">
                  Product <span className="text-destructive">*</span>
                  <select
                    value={custProductId}
                    disabled={!poCompanyId || poProductsLoading}
                    onChange={(e) => {
                      const productId = e.target.value;
                      setCustProductId(productId);
                      if (poSource === "verbal") {
                        const selectedProduct = poProducts.find((product) => product.id === productId);
                        setPoRate(selectedProduct ? String(Number(selectedProduct.unit_price) || "") : "");
                      }
                    }}
                    required
                  >
                    <option value="">
                      {poProductsLoading
                        ? "Loading products…"
                        : poProducts.length === 0
                          ? "No products in this company catalog"
                          : poSource === "customer_po"
                            ? "Filled from PO…"
                            : "Select product…"}
                    </option>
                    {poProducts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} · {money(Number(p.unit_price) || 0)} / {p.unit} · {Number(p.on_hand)} {p.unit} in stock
                      </option>
                    ))}
                  </select>
                  {poExtractHint ? (
                    <span className="mt-1 block text-[11px] text-amber-700 dark:text-amber-400">
                      {poExtractHint}
                    </span>
                  ) : null}
                </label>
                <div className="grid grid-cols-3 gap-3">
                  <label className="drawer-field">
                    Quantity <span className="text-destructive">*</span>
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      value={poQty}
                      onChange={(e) => setPoQty(e.target.value)}
                      required
                    />
                  </label>
                  <label className="drawer-field">
                    Rate (₹) <span className="text-destructive">*</span>
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      value={poRate}
                      onChange={(e) => setPoRate(e.target.value)}
                      required
                    />
                    {poSource === "verbal" && (
                      <span className="mt-1 block text-[11px] text-muted-foreground">
                        Defaults to the product selling rate; you can change it if needed.
                      </span>
                    )}
                  </label>
                  <label className="drawer-field">
                    GST
                    <select
                      value={poGstRate}
                      onChange={(e) => setPoGstRate(e.target.value as "18" | "5")}
                    >
                      <option value="18">18%</option>
                      <option value="5">5%</option>
                    </select>
                  </label>
                </div>
                {(() => {
                  const selectedProduct = poProducts.find((p) => p.id === custProductId);
                  const available = selectedProduct
                    ? Math.max(
                        0,
                        Number(selectedProduct.on_hand) - Number(selectedProduct.reserved || 0),
                      )
                    : 0;
                  const requested = Number(poQty) || 0;
                  if (!selectedProduct || requested <= available) return null;
                  return (
                    <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
                      <p className="font-semibold">Partial fulfillment is available</p>
                      <p className="mt-0.5">
                        {available} {selectedProduct.unit} in stock; {requested - available}{" "}
                        {selectedProduct.unit} will remain for a later delivery after replenishment.
                      </p>
                    </div>
                  );
                })()}
                <div className="rounded-lg border border-border bg-muted/20 p-3 text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Taxable value</span>
                    <span>{money((Number(poQty) || 0) * (Number(poRate) || 0))}</span>
                  </div>
                  <div className="flex justify-between font-semibold">
                    <span>Total incl. GST</span>
                    <span>
                      {money(
                        Math.round(
                          (Number(poQty) || 0) *
                            (Number(poRate) || 0) *
                            (1 + Number(poGstRate) / 100) *
                            100,
                        ) / 100,
                      )}
                    </span>
                  </div>
                </div>
                <label className="flex items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={poNeedsProforma}
                    onChange={(e) => setPoNeedsProforma(e.target.checked)}
                  />
                  This client needs a proforma invoice first
                </label>
                <Button type="submit" className="w-full font-bold text-xs" disabled={poSaving}>
                  {poSaving ? "Saving…" : "Create order"}
                </Button>
              </>
            )}
          </form>
        </SheetContent>
      </Sheet>

      {/* PROFORMA PAYMENT (UTR + DATE) SHEET */}
      <Sheet open={!!proformaActionOrder} onOpenChange={(open) => !open && setProformaActionOrder(null)}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Proforma payment — {proformaActionOrder?.id}</SheetTitle>
            <SheetDescription>
              Record the customer&apos;s payment to unlock the sales invoice.
            </SheetDescription>
          </SheetHeader>
          <form
            className="mt-6 space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!proformaActionOrder) return;
              try {
                await updateProformaStatus(
                  proformaActionOrder.id,
                  { type: "paid", utr: proformaUtr, receivedDate: proformaDate },
                  currentUser?.name || "Supervisor",
                );
                toast.success("Proforma payment recorded");
                setProformaActionOrder(null);
                reloadData();
              } catch (err) {
                toast.error("Could not record payment", {
                  description: err instanceof Error ? err.message : "Try again.",
                });
              }
            }}
          >
            <label className="drawer-field">
              UTR number <span className="text-destructive">*</span>
              <input value={proformaUtr} onChange={(e) => setProformaUtr(e.target.value)} required />
            </label>
            <label className="drawer-field">
              Date received <span className="text-destructive">*</span>
              <input
                type="date"
                value={proformaDate}
                onChange={(e) => setProformaDate(e.target.value)}
                required
              />
            </label>
            <Button type="submit" className="w-full font-bold text-xs">
              Save payment
            </Button>
          </form>
        </SheetContent>
      </Sheet>

      {/* FLEET: ADD / EDIT VEHICLE SHEET */}
      <Sheet open={vehicleModal} onOpenChange={setVehicleModal}>
        <SheetContent className="sm:max-w-md overflow-y-auto">
          <SheetHeader>
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Truck className="size-5" />
              </span>
              <div>
                <SheetTitle className="text-base font-bold">
                  {editingVehicle ? "Edit Fleet Vehicle" : "Add Company Vehicle"}
                </SheetTitle>
                <SheetDescription className="text-xs">
                  {editingVehicle
                    ? `Update vehicle details & real-time status for ${editingVehicle.plate_number}`
                    : "Register a new vehicle into the company logistics fleet"}
                </SheetDescription>
              </div>
            </div>
          </SheetHeader>

          <form onSubmit={handleSaveVehicle} className="mt-6 space-y-4">
            <label className="drawer-field">
              Vehicle Make & Model <span className="text-destructive">*</span>
              <input
                required
                value={truckName}
                onChange={(e) => setTruckName(e.target.value)}
                placeholder="e.g. Tata 1109, Eicher Pro 2049, Mahindra Bolero Maxi"
              />
            </label>

            <label className="drawer-field">
              Plate Registration Number <span className="text-destructive">*</span>
              <input
                required
                value={truckPlate}
                onChange={(e) => setTruckPlate(e.target.value.toUpperCase())}
                placeholder="e.g. KA-01-AB-1024"
              />
            </label>

            <label className="drawer-field">
              Operating Company
              <select value={truckCompanyId} onChange={(e) => setTruckCompanyId(e.target.value)}>
                <option value="all">All Companies (Shared Fleet)</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="drawer-field">
              Payload Capacity
              <input
                value={truckCapacity}
                onChange={(e) => setTruckCapacity(e.target.value)}
                placeholder="e.g. 5 Tons, 3.5 Tons, 1.5 Tons"
              />
            </label>

            <label className="drawer-field">
              Current Vehicle Status <span className="text-destructive">*</span>
              <select
                required
                value={truckStatus}
                onChange={(e) => setTruckStatus(e.target.value as VehicleStatus)}
              >
                <option value="Available / At Godown">Available / At Godown</option>
                <option value="Dispatched / On Delivery">Dispatched / On Delivery</option>
                <option value="Returned to Godown">Returned to Godown</option>
                <option value="Assigned / Booked">Assigned / Booked</option>
              </select>
            </label>

            <div className="flex gap-3 pt-4">
              <Button
                type="button"
                variant="outline"
                className="flex-1 cursor-pointer"
                disabled={vehicleSaving}
                onClick={() => setVehicleModal(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="flex-1 font-semibold cursor-pointer"
                disabled={vehicleSaving}
              >
                {vehicleSaving ? "Saving..." : editingVehicle ? "Update Vehicle" : "Add Vehicle"}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      {/* CONFIRM PERMANENT DELETE DIALOG */}
      <Sheet open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <SheetContent className="sm:max-w-md">
          <SheetHeader>
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
                <Trash2 className="size-5" />
              </span>
              <div>
                <SheetTitle className="text-base text-destructive font-black">
                  Delete {deleteTarget?.type}?
                </SheetTitle>
                <SheetDescription className="text-xs">
                  Confirm permanent deletion
                </SheetDescription>
              </div>
            </div>
          </SheetHeader>
          <div className="mt-6 space-y-4">
            <div className="p-3.5 rounded-xl border border-destructive/20 bg-destructive/5 text-xs text-foreground space-y-2">
              <p className="text-muted-foreground">Are you sure you want to permanently delete:</p>
              <p className="font-bold text-sm text-foreground">"{deleteTarget?.name}"</p>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                This action permanently removes this record from the workspace and cannot be
                reversed. A purchase order cannot be deleted after stock has been received or a
                payment has been recorded.
              </p>
            </div>
            <div className="flex items-center gap-3 pt-2">
              <Button
                variant="outline"
                className="flex-1 text-xs cursor-pointer"
                disabled={isDeleting}
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                className="flex-1 text-xs font-bold gap-1.5 cursor-pointer"
                disabled={isDeleting}
                onClick={async () => {
                  if (!deleteTarget) return;
                  setIsDeleting(true);
                  try {
                    await deleteTarget.onDelete();
                    toast.success(`${deleteTarget.type} deleted`, {
                      description: `"${deleteTarget.name}" was permanently removed.`,
                    });
                    setDeleteTarget(null);
                    reloadData();
                  } catch (err) {
                    console.error("Deletion error:", err);
                    const message =
                      err instanceof Error ? err.message : "Deletion failed. Please try again.";
                    toast.error(`Could not delete ${deleteTarget.type}`, {
                      description: message,
                    });
                  } finally {
                    setIsDeleting(false);
                  }
                }}
              >
                <Trash2 className="size-3.5" />
                {isDeleting ? "Deleting..." : "Permanently Delete"}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

    </main>
  );
}
