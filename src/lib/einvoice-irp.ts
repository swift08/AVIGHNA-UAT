/**
 * e-Invoice / IRP integration boundary.
 *
 * Never call NIC/GSP credentials from the browser.
 * The frontend only posts to a server-side endpoint (FastAPI / Edge / secure API)
 * configured via VITE_EINVOICE_API_URL.
 */

export type IrpStatus =
  | "not_required"
  | "pending"
  | "generated"
  | "failed"
  | "cancelled"
  | "not_configured";

export type EinvoiceIrnResult = {
  ok: boolean;
  status: IrpStatus;
  irn?: string;
  ackNo?: string;
  ackDate?: string;
  /** Digitally signed QR payload from IRP — render only this, never invent. */
  signedQrPayload?: string;
  providerResponse?: Record<string, unknown>;
  error?: string;
};

export type EinvoiceIrnRequest = {
  companyId: string;
  sellerGstin: string;
  invoiceId: string;
  invoiceDate: string;
  orderId: string;
  customerGstin?: string;
  placeOfSupply: "Intra-state" | "Inter-state";
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
  grandTotal: number;
};

/** GSTIN present + looks like a real 15-char GSTIN → eligible to attempt IRN. */
export function isEinvoiceEligible(sellerGstin: string | undefined | null) {
  const g = String(sellerGstin || "").trim().toUpperCase();
  return /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(g);
}

/**
 * Request IRN via configured server endpoint.
 * Does not fabricate IRN/QR when the API is missing or fails.
 */
export async function requestEinvoiceIrn(
  payload: EinvoiceIrnRequest,
): Promise<EinvoiceIrnResult> {
  if (!isEinvoiceEligible(payload.sellerGstin)) {
    return {
      ok: false,
      status: "not_required",
      error: "Issuing GSTIN is not eligible for e-Invoice / IRP.",
    };
  }

  const base = String(import.meta.env["VITE_EINVOICE_API_URL"] || "").replace(/\/$/, "");
  if (!base) {
    return {
      ok: false,
      status: "not_configured",
      error:
        "e-Invoice API is not configured. Set VITE_EINVOICE_API_URL to your secure FastAPI/backend IRP endpoint.",
    };
  }

  try {
    const res = await fetch(`${base}/einvoice/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => ({}))) as Partial<EinvoiceIrnResult> & {
      message?: string;
    };
    if (!res.ok) {
      return {
        ok: false,
        status: "failed",
        error: data.error || data.message || `IRP request failed (${res.status})`,
        providerResponse: data.providerResponse,
      };
    }
    if (!data.irn || !data.signedQrPayload) {
      return {
        ok: false,
        status: "failed",
        error: "IRP response missing IRN or signed QR payload.",
        providerResponse: data.providerResponse,
      };
    }
    return {
      ok: true,
      status: "generated",
      irn: data.irn,
      ackNo: data.ackNo,
      ackDate: data.ackDate,
      signedQrPayload: data.signedQrPayload,
      providerResponse: data.providerResponse,
    };
  } catch (err) {
    return {
      ok: false,
      status: "failed",
      error: err instanceof Error ? err.message : "IRP request failed",
    };
  }
}
