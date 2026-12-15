import { useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  applyCustomerPoFileNameHints,
  extractBuyerProfileFromPo,
  extractCustomerPoFields,
  fieldStatus,
  finalizeCoaExtraction,
  isCustomerPoTextInsufficient,
  normalizeDateValue,
  parseQuantityNumber,
  validateCustomerPoExtraction,
  type CoaField,
} from "@/lib/coa-ocr";
import {
  extractCoaInBrowser,
  extractPdfTextInBrowser,
  guessCoaMimeType,
  isCoaImageFile,
  isPdfFile,
  ocrPdfPagesInBrowser,
} from "@/lib/coa-client-ocr";
import { extractCoaDocument, extractPdfPlainText } from "@/lib/coa-service";
import type { RoleType } from "@/lib/auth-service";
import type { DBCustomer, DBProduct } from "@/lib/erp-service";
import { customerPoValidUntil } from "@/lib/customer-po-validity";

type Stage = "processing" | "review";

export type CustomerPoExtracted = {
  poNumber: string;
  poDate: string;
  poValidity?: string;
  poValidUntil?: string;
  productCode?: string;
  productId: string;
  productName: string;
  quantity: string;
  rate: string;
  customerId: string;
  customerName: string;
  unit?: string;
  lineAmount?: string;
  poNetAmount?: string;
  poGstAmount?: string;
  poGstBreakdown?: string;
  /** Buyer profile from PO — used to create customer when missing. */
  gstin?: string;
  email?: string;
  phone?: string;
  address?: string;
  cin?: string;
  website?: string;
  needsCustomerCreate?: boolean;
  /** Existing customer has blank fields that PO can fill. */
  needsCustomerUpdate?: boolean;
  customerUpdateFields?: string[];
};

export type CustomerPoReadResult = CustomerPoExtracted & {
  missing: string[];
  warning: string | null;
  catalogNote: string | null;
};

function fileToBase64(file: File) {
  return file.arrayBuffer().then((buffer) => {
    const bytes = new Uint8Array(buffer);
    let binary = "";
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    return btoa(binary);
  });
}

function normalizeKey(value: string) {
  return value
    .toLowerCase()
    .replace(/[–—−]/g, "-")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function matchProduct(products: DBProduct[], name: string | null | undefined): DBProduct | null {
  const target = normalizeKey(name || "");
  if (!target) return null;
  const exact = products.find((p) => normalizeKey(p.name) === target);
  if (exact) return exact;
  return (
    products.find((p) => {
      const key = normalizeKey(p.name);
      return key.includes(target) || target.includes(key);
    }) || null
  );
}

const CUSTOMER_STOP = new Set([
  "private",
  "limited",
  "ltd",
  "pvt",
  "llp",
  "inc",
  "company",
  "co",
  "the",
  "and",
  "of",
  "india",
  "food",
  "foods",
  "products",
]);

function significantTokens(value: string) {
  return normalizeKey(value)
    .split(" ")
    .filter((t) => t.length > 2 && !CUSTOMER_STOP.has(t));
}

function matchCustomer(
  customers: DBCustomer[],
  name: string | null | undefined,
): DBCustomer | null {
  const target = normalizeKey(name || "");
  if (!target) return null;
  const exact = customers.find((c) => normalizeKey(c.name) === target);
  if (exact) return exact;
  const includes = customers.find((c) => {
    const key = normalizeKey(c.name);
    return key.includes(target) || target.includes(key);
  });
  if (includes) return includes;

  const tokens = significantTokens(target);
  if (tokens.length === 0) return null;
  let best: DBCustomer | null = null;
  let bestScore = 0;
  for (const c of customers) {
    const keyTokens = significantTokens(c.name);
    if (keyTokens.length === 0) continue;
    const overlap = tokens.filter((t) => keyTokens.some((k) => k.includes(t) || t.includes(k)));
    const score = overlap.length / Math.max(tokens.length, keyTokens.length);
    if (overlap.length >= Math.min(2, tokens.length) && score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return bestScore >= 0.4 ? best : null;
}

/** Read a Customer PO PDF/image and return fields for the order form (no review UI). */
export async function readCustomerPoFromFile(opts: {
  file: File;
  actorRole: RoleType | undefined;
  companyId?: string;
  products: DBProduct[];
  customers: DBCustomer[];
  preferredCustomerId?: string;
}): Promise<CustomerPoReadResult> {
  const {
    file,
    actorRole,
    companyId = "asian",
    products,
    customers,
    preferredCustomerId,
  } = opts;

  const empty: CustomerPoReadResult = {
    poNumber: "",
    poDate: "",
    poValidity: "",
      productCode: "",
    productId: "",
    productName: "",
    quantity: "",
    rate: "",
    customerId: preferredCustomerId || "",
    customerName: "",
    unit: "",
    lineAmount: "",
    poNetAmount: "",
    poGstAmount: "",
    poGstBreakdown: "",
    gstin: "",
    email: "",
    phone: "",
    address: "",
    cin: "",
    website: "",
    needsCustomerCreate: false,
    needsCustomerUpdate: false,
    customerUpdateFields: [],
    missing: ["PO number", "date", "product", "quantity", "rate"],
    warning: null,
    catalogNote: null,
  };

  if (!actorRole) {
    return {
      ...empty,
      warning: "Sign in to auto-read the PO. You can still enter details manually.",
    };
  }

  try {
    const encoded = await fileToBase64(file);
    const mimeType = guessCoaMimeType(file);
    let ocrText = "";
    let browserError: string | undefined;

    if (isPdfFile(file)) {
      const pdf = await extractPdfTextInBrowser(file);
      ocrText = pdf.text || "";
      browserError = pdf.error;
    } else if (isCoaImageFile(file)) {
      const browser = await extractCoaInBrowser(file);
      ocrText = browser.text || "";
      browserError = browser.error;
    }

    let sourceText = ocrText;
    let serverExtraction: Awaited<ReturnType<typeof extractCoaDocument>> | null = null;
    let rawDebugLen = ocrText.trim().length;

    // Customer PO PDFs: dedicated fast server text extract (unpdf on Vercel; no AI).
    if (isPdfFile(file)) {
      try {
        const plain = await extractPdfPlainText({
          data: {
            actorRole,
            fileName: file.name,
            mimeType,
            base64: encoded,
          },
        });
        if (plain.ok && plain.text.trim().length > sourceText.trim().length) {
          sourceText = plain.text.trim();
        } else if (plain.ok && plain.text.trim() && !sourceText.trim()) {
          sourceText = plain.text.trim();
        } else if (!plain.ok && !sourceText.trim()) {
          // Keep server message only when we truly have no text yet — OCR may still recover.
          browserError = plain.error || browserError;
        }
        if (plain.ok) rawDebugLen = Math.max(rawDebugLen, plain.text.trim().length);
      } catch (err) {
        if (!sourceText.trim()) {
          browserError =
            err instanceof Error ? err.message : browserError || "Could not read PDF on server.";
        }
      }
    }

    // Scanned / weak text PDFs: render pages + Tesseract in the browser (Vercel-safe).
    if (isPdfFile(file)) {
      const probe = extractCustomerPoFields(sourceText || "");
      if (isCustomerPoTextInsufficient(sourceText || "", probe)) {
        try {
          const scanned = await ocrPdfPagesInBrowser(file, { maxPages: 3 });
          if (scanned.text.trim().length > sourceText.trim().length) {
            sourceText = scanned.text.trim();
            browserError = undefined;
          } else if (!sourceText.trim() && scanned.error) {
            browserError = scanned.error;
          }
          rawDebugLen = Math.max(rawDebugLen, scanned.text.trim().length);
        } catch (err) {
          if (!sourceText.trim()) {
            browserError =
              err instanceof Error ? err.message : browserError || "PDF OCR failed.";
          }
        }
      }
    }

    try {
      // Images / thin PDF browser text: keep COA document extract as secondary.
      if (!isPdfFile(file) || sourceText.trim().length < 120) {
        const res = await extractCoaDocument({
          data: {
            actorRole,
            fileName: file.name,
            mimeType,
            base64: encoded,
            companyId: companyId === "all" ? "asian" : companyId,
            ...(ocrText.trim() ? { ocrText } : {}),
          },
        });
        serverExtraction = res;
      }
    } catch (serverErr) {
      if (!sourceText.trim()) {
        return {
          ...empty,
          warning:
            serverErr instanceof Error
              ? serverErr.message
              : browserError || "Could not auto-read this PO. Enter details manually.",
        };
      }
    }

    const res = serverExtraction;
    const serverText = res?.ok && res.text?.trim() ? res.text.trim() : "";
    if (serverText && serverText.length > sourceText.trim().length + 40) {
      sourceText = serverText;
    }

    let fields = extractCustomerPoFields(sourceText || ocrText || "");
    fields = applyCustomerPoFileNameHints(fields, file.name);

    // Drop junk rates (hosted COA/heuristics sometimes invent "2" from "2ND PHASE").
    {
      const rateNum = parseQuantityNumber(fields.rate.value);
      const qtyNum = parseQuantityNumber(fields.quantity.value);
      if (rateNum > 0 && rateNum < 5 && qtyNum >= 50) {
        fields.rate = { value: null, confidence: 0 };
      }
    }

    // Do not merge COA invoice heuristics into Customer PO fields — they invent junk rates.

    const product = matchProduct(products, fields.productName.value);
    const customer =
      (preferredCustomerId && customers.find((c) => c.id === preferredCustomerId)) ||
      matchCustomer(customers, fields.customerName.value);

    let profile = extractBuyerProfileFromPo(
      sourceText || ocrText || "",
      fields.customerName.value,
    );

    const validated = validateCustomerPoExtraction(fields, profile);
    fields = validated.fields;
    profile = validated.profile;

    const missing: string[] = [];
    if (!fields.poNumber.value) missing.push("PO number");
    if (!fields.poDate.value) missing.push("date");
    if (!fields.productName.value && !product) missing.push("product");
    if (!fields.quantity.value) missing.push("quantity");
    if (!fields.rate.value) missing.push("rate");

    let warning: string | null = null;
    if (!sourceText.trim() && rawDebugLen <= 0) {
      warning =
        browserError ||
        (res && !res.ok ? res.error : null) ||
        "Could not auto-read this PO. Enter details manually.";
    } else if (missing.length > 0) {
      warning = `Missing from PO text: ${missing.join(", ")}.`;
    } else if (fields.quantity.confidence < 0.8 || fields.rate.confidence < 0.8) {
      warning = "OCR is unsure about the quantity or rate. Check these values before creating the order.";
    }

    const buyerName = (fields.customerName.value || profile.name.value || "").trim();
    const needsCustomerCreate = Boolean(buyerName && !customer);

    const gstin = (profile.gstin.value || "").trim();
    const email = (profile.email.value || "").trim();
    const phone = (profile.phone.value || "").trim();
    const address = (profile.address.value || "").trim();
    const cin = (profile.cin.value || "").trim();
    const website = (profile.website.value || "").trim();

    const customerUpdateFields: string[] = [];
    if (customer) {
      const notes = customer.notes || "";
      if (phone && !(customer.phone || "").trim()) customerUpdateFields.push("phone");
      if (email && !(customer.email || "").trim()) customerUpdateFields.push("email");
      if (
        address &&
        (!(customer.address || "").trim() ||
          /address not specified/i.test(customer.address || ""))
      ) {
        customerUpdateFields.push("address");
      }
      if (gstin && !/GSTIN\s*:/i.test(notes)) customerUpdateFields.push("GSTIN");
      if (cin && !/\bCIN\s*:/i.test(notes)) customerUpdateFields.push("CIN");
      if (website && !/Web\s*:/i.test(notes)) customerUpdateFields.push("website");
    }
    const needsCustomerUpdate = customerUpdateFields.length > 0;

    const catalogNotes: string[] = [];
    if (needsCustomerCreate) {
      catalogNotes.push(
        `Buyer "${buyerName}" is not in your customer list — OK will create their profile from this PO.`,
      );
    } else if (needsCustomerUpdate) {
      catalogNotes.push(
        `Customer profile is missing ${customerUpdateFields.join(", ")} — OK will fill from this PO.`,
      );
    }
    if (fields.productName.value && !product) {
      catalogNotes.push(
        `Product "${fields.productName.value}" is not in catalog — OK will add it to the catalog from this PO.`,
      );
    }

    const qty = parseQuantityNumber(fields.quantity.value);
    const rateNum = parseQuantityNumber(fields.rate.value);
    const netAmount = sourceText.match(
      /\bNet\s*Amount\s*[:：]?\s*(?:₹|Rs\.?|INR)?\s*([0-9]{1,2}(?:,[0-9]{2,3})+(?:\.\d{1,2})?)/i,
    );
    const validity = sourceText.match(/\b(?:Validity\s+of\s+PO|PO\s+validity|Validity)\s*[:.\-]*\s*([^\n]+)/i);
    const normalizedPoDate = normalizeDateValue(fields.poDate.value) || (fields.poDate.value || "").trim();
    const poValidity = validity?.[1]?.trim().replace(/[.\s]+$/, "") || "";
    const cgst = sourceText.match(
      /(?:Input\s*)?CGST(?:\s+Amt)?\s*[:：]?\s*(?:₹|Rs\.?|INR)?\s*([0-9][0-9,]*(?:\.\d{1,2})?)/i,
    )?.[1];
    const sgst = sourceText.match(
      /(?:Input\s*)?SGST(?:\s+Amt)?\s*[:：]?\s*(?:₹|Rs\.?|INR)?\s*([0-9][0-9,]*(?:\.\d{1,2})?)/i,
    )?.[1];
    const gstAmount =
      (cgst ? parseQuantityNumber(cgst) : 0) + (sgst ? parseQuantityNumber(sgst) : 0);
    const gstBreakdown = [cgst && `CGST ₹${cgst}`, sgst && `SGST ₹${sgst}`]
      .filter(Boolean)
      .join(" + ");

    return {
      poNumber: (fields.poNumber.value || "").trim(),
      poDate: normalizedPoDate,
      poValidity,
      poValidUntil: customerPoValidUntil(normalizedPoDate, poValidity) || "",
      productCode: (fields.productCode.value || "").trim(),
      productId: product?.id || "",
      productName: (fields.productName.value || product?.name || "").trim(),
      quantity: qty > 0 ? String(qty) : "",
      rate: rateNum > 0 ? String(rateNum) : "",
      customerId: customer?.id || preferredCustomerId || "",
      customerName: buyerName || (customer?.name || "").trim(),
      unit: (fields.unit.value || "").trim(),
      lineAmount: (fields.lineAmount.value || "").trim(),
      poNetAmount: netAmount?.[1] || "",
      poGstAmount:
        gstAmount > 0
          ? gstAmount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
          : "",
      poGstBreakdown: gstBreakdown,
      gstin,
      email,
      phone,
      address,
      cin,
      website,
      needsCustomerCreate,
      needsCustomerUpdate,
      customerUpdateFields,
      missing,
      warning,
      catalogNote: catalogNotes.length > 0 ? catalogNotes.join(" ") : null,
    };
  } catch (err) {
    return {
      ...empty,
      warning: err instanceof Error ? err.message : "Could not read Customer PO.",
    };
  }
}

function statusClass(status: ReturnType<typeof fieldStatus>) {
  if (status === "ok") return "border-emerald-500/40 bg-emerald-500/5";
  if (status === "low") return "border-amber-500/40 bg-amber-500/5";
  if (status === "invalid") return "border-destructive/50 bg-destructive/5";
  return "border-border bg-muted/20";
}

function FieldInput({
  label,
  field,
  kind = "text",
  onChange,
}: {
  label: string;
  field: CoaField;
  kind?: "text" | "date" | "number";
  onChange: (next: CoaField) => void;
}) {
  const status = fieldStatus(field, kind);
  return (
    <label
      className={`flex min-w-0 flex-col gap-1.5 rounded-md border p-2.5 text-[12px] ${statusClass(status)}`}
    >
      <span className="flex min-w-0 items-center justify-between gap-2">
        <span className="truncate font-medium text-foreground">{label}</span>
        <span className="shrink-0 rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
          {status === "ok" ? "OK" : status === "low" ? "Check" : status === "invalid" ? "Invalid" : "Edit"}
        </span>
      </span>
      <input
        className="h-9 w-full min-w-0 rounded-md border border-border bg-background px-2.5 text-[13px] outline-none focus-visible:ring-1 focus-visible:ring-ring"
        value={field.value || ""}
        onChange={(e) =>
          onChange({
            value: e.target.value || null,
            confidence: Math.max(field.confidence, 0.9),
          })
        }
        placeholder={kind === "date" ? "YYYY-MM-DD" : undefined}
      />
    </label>
  );
}

export function CustomerPoExtractReviewSheet({
  open,
  onOpenChange,
  file,
  actorRole,
  companyId = "asian",
  products,
  customers,
  preferredCustomerId,
  onConfirmed,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  file: File | null;
  actorRole: RoleType | undefined;
  companyId?: string;
  products: DBProduct[];
  customers: DBCustomer[];
  preferredCustomerId?: string;
  onConfirmed: (result: CustomerPoExtracted) => void;
}) {
  const [stage, setStage] = useState<Stage>("processing");
  const [warning, setWarning] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [poNumber, setPoNumber] = useState<CoaField>({ value: null, confidence: 0 });
  const [poDate, setPoDate] = useState<CoaField>({ value: null, confidence: 0 });
  const [productName, setProductName] = useState<CoaField>({ value: null, confidence: 0 });
  const [quantity, setQuantity] = useState<CoaField>({ value: null, confidence: 0 });
  const [rate, setRate] = useState<CoaField>({ value: null, confidence: 0 });
  const [customerName, setCustomerName] = useState<CoaField>({ value: null, confidence: 0 });
  const [productId, setProductId] = useState("");
  const [customerId, setCustomerId] = useState(preferredCustomerId || "");

  const matchedProduct = useMemo(
    () => products.find((p) => p.id === productId) || null,
    [products, productId],
  );
  const matchedCustomer = useMemo(
    () => customers.find((c) => c.id === customerId) || null,
    [customers, customerId],
  );

  const reset = () => {
    setStage("processing");
    setWarning(null);
    setError("");
    setPoNumber({ value: null, confidence: 0 });
    setPoDate({ value: null, confidence: 0 });
    setProductName({ value: null, confidence: 0 });
    setQuantity({ value: null, confidence: 0 });
    setRate({ value: null, confidence: 0 });
    setCustomerName({ value: null, confidence: 0 });
    setProductId("");
    setCustomerId(preferredCustomerId || "");
  };

  const close = (next: boolean) => {
    if (!next) reset();
    onOpenChange(next);
  };

  useEffect(() => {
    if (!open || !file) return;
    let cancelled = false;

    const run = async () => {
      setStage("processing");
      setWarning(null);
      setError("");
      if (!actorRole) {
        setWarning("Sign in to auto-read the PO. You can still enter details manually.");
        setStage("review");
        return;
      }
      try {
        const encoded = await fileToBase64(file);
        const mimeType = guessCoaMimeType(file);
        let ocrText = "";
        let browserError: string | undefined;

        if (isPdfFile(file)) {
          const pdf = await extractPdfTextInBrowser(file);
          if (cancelled) return;
          ocrText = pdf.text || "";
          browserError = pdf.error;
        } else if (isCoaImageFile(file)) {
          const browser = await extractCoaInBrowser(file);
          if (cancelled) return;
          ocrText = browser.text || "";
          browserError = browser.error;
        }

        let sourceText = ocrText;
        let serverExtraction: Awaited<ReturnType<typeof extractCoaDocument>> | null = null;
        try {
          const res = await extractCoaDocument({
            data: {
              actorRole,
              fileName: file.name,
              mimeType,
              base64: encoded,
              companyId: companyId === "all" ? "asian" : companyId,
              ...(ocrText.trim() ? { ocrText } : {}),
            },
          });
          if (cancelled) return;
          serverExtraction = res;
        } catch (serverErr) {
          if (!sourceText.trim()) {
            setWarning(
              serverErr instanceof Error
                ? serverErr.message
                : browserError || "Could not auto-read this PO. Enter details manually.",
            );
          }
        }

        const res = serverExtraction;
        if (res?.ok && res.text?.trim() && res.text.length > sourceText.length) {
          sourceText = res.text;
        }
        if (res?.ok) {
          const finalized = finalizeCoaExtraction(res.extraction, sourceText);
          sourceText = [
            sourceText,
            finalized.productName.value || "",
            finalized.dispatchQuantity.value || "",
            finalized.invoiceNumber.value || "",
            finalized.invoiceDate.value || "",
            finalized.invoiceAmount.value || "",
            finalized.supplierName.value || "",
          ]
            .filter(Boolean)
            .join("\n");
        } else if (!sourceText.trim()) {
          setWarning(
            browserError ||
              (res && !res.ok ? res.error : null) ||
              "Could not auto-read this PO. Enter details manually, then confirm.",
          );
        }

        const fields = extractCustomerPoFields(sourceText || ocrText || "");
        // Prefer structured COA fields when customer-PO heuristics are empty.
        if (res?.ok) {
          if (!fields.productName.value && res.extraction.productName.value) {
            fields.productName = res.extraction.productName;
          }
          if (!fields.quantity.value) {
            const q =
              parseQuantityNumber(res.extraction.dispatchQuantity.value) ||
              parseQuantityNumber(res.extraction.batchQuantity.value);
            if (q > 0) fields.quantity = { value: String(q), confidence: 0.7 };
          }
          if (!fields.customerName.value && res.extraction.supplierName.value) {
            // Only use supplier as customer when it doesn't look like Ambuja / manufacturer.
            const supplier = res.extraction.supplierName.value || "";
            if (!/ambuja|exports\s*ltd|manufacturer/i.test(supplier)) {
              fields.customerName = res.extraction.supplierName;
            }
          }
          if (!fields.poDate.value && res.extraction.invoiceDate.value) {
            const iso = normalizeDateValue(res.extraction.invoiceDate.value);
            fields.poDate = {
              value: iso || res.extraction.invoiceDate.value,
              confidence: res.extraction.invoiceDate.confidence,
            };
          }
          if (!fields.poNumber.value && res.extraction.invoiceNumber.value) {
            fields.poNumber = {
              value: res.extraction.invoiceNumber.value,
              confidence: Math.min(res.extraction.invoiceNumber.confidence, 0.55),
            };
          }
          if (!fields.rate.value && res.extraction.invoiceAmount.value) {
            const amount = parseQuantityNumber(res.extraction.invoiceAmount.value);
            const qty = parseQuantityNumber(fields.quantity.value);
            if (amount > 0 && qty > 0) {
              fields.rate = {
                value: String(Math.round((amount / qty) * 100) / 100),
                confidence: 0.55,
              };
            }
          }
        }

        setPoNumber(fields.poNumber);
        setPoDate(
          fields.poDate.value
            ? {
                value: normalizeDateValue(fields.poDate.value) || fields.poDate.value,
                confidence: fields.poDate.confidence,
              }
            : fields.poDate,
        );
        setProductName(fields.productName);
        setQuantity(fields.quantity);
        setRate(fields.rate);
        setCustomerName(fields.customerName);

        const product = matchProduct(products, fields.productName.value);
        setProductId(product?.id || "");
        const customer =
          (preferredCustomerId && customers.find((c) => c.id === preferredCustomerId)) ||
          matchCustomer(customers, fields.customerName.value);
        setCustomerId(customer?.id || preferredCustomerId || "");

        const missing: string[] = [];
        if (!fields.poNumber.value) missing.push("PO number");
        if (!fields.poDate.value) missing.push("date");
        if (!fields.productName.value && !product) missing.push("product");
        if (!fields.quantity.value) missing.push("quantity");
        if (!fields.rate.value) missing.push("rate");
        if (missing.length > 0) {
          setWarning(
            `Could not auto-fill: ${missing.join(", ")}. Edit those fields, then confirm.`,
          );
        } else if (!sourceText.trim()) {
          setWarning("OCR returned little text. Check the fields before confirming.");
        }

        setStage("review");
        toast.message("Review extracted Customer PO details — confirm if correct.");
      } catch (err) {
        if (cancelled) return;
        setWarning(err instanceof Error ? err.message : "Could not read Customer PO.");
        setStage("review");
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [open, file, actorRole, companyId, products, customers, preferredCustomerId]);

  const handleConfirm = () => {
    const number = (poNumber.value || "").trim();
    if (!number) {
      setError("Enter the Customer PO number.");
      toast.error("Customer PO number is required.");
      return;
    }
    if (!productId) {
      setError("Select the matching catalog product.");
      toast.error("Select a product from the list.");
      return;
    }
    const qty = parseQuantityNumber(quantity.value);
    const rateNum = parseQuantityNumber(rate.value);
    if (!(qty > 0)) {
      setError("Enter a valid quantity.");
      toast.error("Enter quantity.");
      return;
    }
    if (!(rateNum > 0)) {
      setError("Enter a valid rate.");
      toast.error("Enter rate.");
      return;
    }

    onConfirmed({
      poNumber: number,
      poDate: normalizeDateValue(poDate.value) || (poDate.value || "").trim(),
      productId,
      productName: matchedProduct?.name || (productName.value || "").trim(),
      quantity: String(qty),
      rate: String(rateNum),
      customerId: customerId || "",
      customerName: matchedCustomer?.name || (customerName.value || "").trim(),
    });
    toast.success("Details applied to the order form.");
    close(false);
  };

  return (
    <Sheet open={open && !!file} onOpenChange={close}>
      <SheetContent className="flex w-full flex-col overflow-y-auto !max-w-[min(96vw,640px)] sm:!max-w-[min(96vw,640px)] pb-16">
        <SheetHeader className="shrink-0 pr-8">
          <SheetTitle>
            {stage === "processing" ? "Reading Customer PO…" : "Are these details correct?"}
          </SheetTitle>
          <SheetDescription>
            {stage === "processing"
              ? `Extracting text from ${file?.name || "the PDF"}…`
              : "Edit any field, then confirm to fill the New customer order form."}
          </SheetDescription>
        </SheetHeader>

        <div className="mt-5 space-y-4 pb-10">
          {stage === "processing" && (
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" />
              Reading the full Customer PO…
            </p>
          )}

          {stage === "review" && (
            <>
              {warning && (
                <p className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-300">
                  {warning}
                </p>
              )}

              <p className="text-[11px] text-muted-foreground">
                File: <strong className="text-foreground">{file?.name}</strong>
              </p>

              <div className="grid gap-2 sm:grid-cols-2">
                <FieldInput label="Customer PO number" field={poNumber} onChange={setPoNumber} />
                <FieldInput
                  label="Customer PO date"
                  field={poDate}
                  kind="date"
                  onChange={setPoDate}
                />
                <FieldInput
                  label="Product (from PDF)"
                  field={productName}
                  onChange={(next) => {
                    setProductName(next);
                    const match = matchProduct(products, next.value);
                    if (match?.id) setProductId(match.id);
                  }}
                />
                <label className="flex min-w-0 flex-col gap-1.5 rounded-md border border-border bg-muted/20 p-2.5 text-[12px]">
                  <span className="font-medium text-foreground">Catalog product</span>
                  <select
                    className="h-9 w-full rounded-md border border-border bg-background px-2.5 text-[13px]"
                    value={productId}
                    onChange={(e) => setProductId(e.target.value)}
                  >
                    <option value="">Select product…</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
                <FieldInput
                  label="Quantity"
                  field={quantity}
                  kind="number"
                  onChange={setQuantity}
                />
                <FieldInput label="Rate (₹)" field={rate} kind="number" onChange={setRate} />
                <FieldInput
                  label="Customer / buyer (from PDF)"
                  field={customerName}
                  onChange={(next) => {
                    setCustomerName(next);
                    const match = matchCustomer(customers, next.value);
                    if (match?.id) setCustomerId(match.id);
                  }}
                />
                <label className="flex min-w-0 flex-col gap-1.5 rounded-md border border-border bg-muted/20 p-2.5 text-[12px]">
                  <span className="font-medium text-foreground">Customer</span>
                  <select
                    className="h-9 w-full rounded-md border border-border bg-background px-2.5 text-[13px]"
                    value={customerId}
                    onChange={(e) => setCustomerId(e.target.value)}
                  >
                    <option value="">Select customer…</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {error && (
                <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-[11px] text-destructive">
                  {error}
                </p>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                <Button type="button" variant="outline" className="h-9 text-xs" onClick={() => close(false)}>
                  Cancel
                </Button>
                <Button type="button" className="h-9 text-xs" onClick={handleConfirm}>
                  Yes, details are correct — apply
                </Button>
              </div>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
