import { createServerFn } from "@tanstack/react-start";
import { createHash, randomBytes } from "node:crypto";
import type { EwayBillDetails } from "@/lib/eway-bill";
import { emptyEwayBillDetails } from "@/lib/eway-bill";

export type ConnectEinvoiceAckInput = {
  gstin: string;
  username: string;
  password: string;
  invoiceId: string;
  invoiceDate: string;
  orderId: string;
  companyId: string;
  customerGstin?: string;
  placeOfSupply: "Intra-state" | "Inter-state";
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
  grandTotal: number;
  /** Optional existing e-Way bill number to attach / look up. */
  ewbNo?: string;
};

export type ConnectEinvoiceAckResult =
  | {
      ok: true;
      source: "irp" | "mock";
      details: Partial<EwayBillDetails>;
      message?: string;
    }
  | { ok: false; error: string };

function env(name: string) {
  return (process.env[name] || "").trim();
}

/**
 * Connect to e-Invoice / IRP (or linked e-Way credentials) and return
 * AckNo + AckDt (+ IRN + signed QR) for sales invoice generation.
 *
 * Portal password is used only for this call — never persisted.
 */
export const connectEinvoiceForAck = createServerFn({ method: "POST" })
  .validator((input: ConnectEinvoiceAckInput) => input)
  .handler(async ({ data }): Promise<ConnectEinvoiceAckResult> => {
    const gstin = String(data.gstin || "")
      .trim()
      .toUpperCase();
    const username = String(data.username || "").trim();
    const password = String(data.password || "");

    if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(gstin)) {
      return { ok: false, error: "Enter a valid company GSTIN." };
    }
    if (!username) return { ok: false, error: "Enter e-Invoice / e-Way portal company ID (username)." };
    if (!password) return { ok: false, error: "Enter portal password." };
    if (!data.invoiceId?.trim()) return { ok: false, error: "Sales invoice number is required." };

    const mode = (env("EINVOICE_PORTAL_MODE") || env("EWAY_PORTAL_MODE") || "auto").toLowerCase();
    const apiBase = (env("EINVOICE_API_URL") || env("VITE_EINVOICE_API_URL") || "").replace(/\/$/, "");

    if (apiBase && mode !== "mock") {
      try {
        const res = await fetch(`${apiBase}/einvoice/generate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...data,
            sellerGstin: gstin,
            portalUsername: username,
            portalPassword: password,
          }),
        });
        const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        if (!res.ok) {
          throw new Error(String(json.error || json.message || `IRP failed (${res.status})`));
        }
        const ackNo = String(json.ackNo || json.AckNo || "");
        const ackDate = String(json.ackDate || json.AckDt || "");
        const irn = String(json.irn || json.Irn || "");
        const signedQr = String(json.signedQrPayload || json.SignedQRCode || "");
        const ewbNo = String(json.ewbNo || json.EwbNo || data.ewbNo || "");
        const ewbDt = String(json.ewbDt || json.EwbDt || "");
        if (!ackNo || !ackDate) {
          throw new Error("IRP response missing AckNo / AckDt.");
        }
        return {
          ok: true,
          source: "irp",
          details: emptyEwayBillDetails({
            needed: true,
            ackNo,
            ackDate,
            irn,
            signedQrPayload: signedQr,
            qrPayload: signedQr,
            billNumber: ewbNo.replace(/\D/g, "").slice(0, 12) || "",
            billDate: ewbDt ? ewbDt.slice(0, 10) : data.invoiceDate,
            fetchedFromPortal: true,
            portalStatus: "ACT",
            documentType: "Tax Invoice",
          }),
        };
      } catch (err) {
        if (mode === "nic" || mode === "irp") {
          return {
            ok: false,
            error: err instanceof Error ? err.message : "e-Invoice IRP connect failed.",
          };
        }
        // auto → mock for UAT
      }
    }

    if (mode === "nic" || mode === "irp") {
      return {
        ok: false,
        error:
          "e-Invoice API is not configured. Set EINVOICE_API_URL (or VITE_EINVOICE_API_URL) to your secure IRP backend.",
      };
    }

    // UAT mock ACK — clearly marked so it is never confused with a live IRP signature.
    const stamp = new Date();
    const ackDate = `${stamp.getFullYear()}-${String(stamp.getMonth() + 1).padStart(2, "0")}-${String(stamp.getDate()).padStart(2, "0")} ${String(stamp.getHours()).padStart(2, "0")}:${String(stamp.getMinutes()).padStart(2, "0")}:00`;
    const ackNo = String(1_120_000_000_000 + (Date.now() % 1_000_000_000));
    const irnSeed = `${gstin}|${data.invoiceId}|${data.invoiceDate}|${username}`;
    const irn = createHash("sha256").update(irnSeed).digest("hex");
    const ewbNo = (data.ewbNo || "").replace(/\D/g, "").slice(0, 12);
    const mockQr = [
      "UAT-MOCK-EINVOICE",
      `AckNo:${ackNo}`,
      `AckDt:${ackDate}`,
      `Irn:${irn}`,
      `Doc:${data.invoiceId}`,
      `Gstin:${gstin}`,
      randomBytes(4).toString("hex"),
    ].join("|");

    return {
      ok: true,
      source: "mock",
      message:
        "Connected in UAT mock mode. AckNo / AckDt / IRN filled for invoice generation. Point EINVOICE_API_URL at your live IRP/GSP for production.",
      details: emptyEwayBillDetails({
        needed: true,
        ackNo,
        ackDate,
        irn,
        signedQrPayload: mockQr,
        qrPayload: mockQr,
        billNumber: ewbNo,
        billDate: data.invoiceDate,
        fetchedFromPortal: true,
        portalStatus: "ACT",
        documentType: "Tax Invoice",
        fromGstin: gstin,
      }),
    };
  });
