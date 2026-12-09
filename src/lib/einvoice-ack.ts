import { createServerFn } from "@tanstack/react-start";
import { createHash, randomBytes } from "node:crypto";
import type { EwayBillDetails } from "@/lib/eway-bill";
import { emptyEwayBillDetails } from "@/lib/eway-bill";
import { fetchEinvoiceAckFromNic } from "@/lib/einvoice-nic";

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
  /** GSP / IRP API client id — used when not set in server env. */
  clientId?: string;
  /** GSP / IRP API client secret — session only, never stored. */
  clientSecret?: string;
  /** e-Invoice public key PEM — used when not set in server env. */
  publicKeyPem?: string;
  /** Override IRP host: production | sandbox | full URL. */
  apiBase?: string;
};

export type ConnectEinvoiceAckResult =
  | {
      ok: true;
      source: "nic" | "irp" | "mock";
      details: Partial<EwayBillDetails>;
      message?: string;
    }
  | { ok: false; error: string };

function env(name: string) {
  return (process.env[name] || "").trim();
}

function resolvePublicKeyPem(fromUi?: string) {
  const raw =
    (fromUi || "").trim() ||
    env("EINVOICE_PUBLIC_KEY_PEM") ||
    env("EWAY_PUBLIC_KEY_PEM");
  return raw.replace(/\\n/g, "\n").trim();
}

function mapAckToDetails(
  ack: {
    ackNo: string;
    ackDate: string;
    irn: string;
    signedQrPayload: string;
    status?: string;
    ewbNo?: string;
    ewbDt?: string;
  },
  fallback: { ewbNo?: string; invoiceDate: string; gstin: string },
): Partial<EwayBillDetails> {
  const ewbNo = String(ack.ewbNo || fallback.ewbNo || "")
    .replace(/\D/g, "")
    .slice(0, 12);
  return emptyEwayBillDetails({
    needed: true,
    ackNo: ack.ackNo,
    ackDate: ack.ackDate,
    irn: ack.irn,
    signedQrPayload: ack.signedQrPayload,
    qrPayload: ack.signedQrPayload,
    billNumber: ewbNo,
    billDate: ack.ewbDt ? String(ack.ewbDt).slice(0, 10) : fallback.invoiceDate,
    fetchedFromPortal: true,
    portalStatus: ack.status || "ACT",
    documentType: "Tax Invoice",
    fromGstin: fallback.gstin,
  });
}

/**
 * Connect to government e-Invoice IRP with portal ID/password and return
 * AckNo + AckDt + IRN + signed QR for this sales invoice.
 *
 * Portal password / client secret are used only for this call — never persisted.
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
    if (!username) return { ok: false, error: "Enter the e-Invoice API user." };
    if (!password) return { ok: false, error: "Enter the API password." };
    if (!data.invoiceId?.trim()) return { ok: false, error: "Sales invoice number is required." };

    const mode = (env("EINVOICE_PORTAL_MODE") || env("EWAY_PORTAL_MODE") || "auto").toLowerCase();
    const proxyBase = (env("EINVOICE_API_URL") || env("VITE_EINVOICE_API_URL") || "").replace(
      /\/$/,
      "",
    );

    const clientId =
      String(data.clientId || "").trim() ||
      env("EINVOICE_CLIENT_ID") ||
      env("EWAY_CLIENT_ID");
    const clientSecret =
      String(data.clientSecret || "").trim() ||
      env("EINVOICE_CLIENT_SECRET") ||
      env("EWAY_CLIENT_SECRET");
    const publicKeyPem = resolvePublicKeyPem(data.publicKeyPem);
    const apiBaseInput = String(data.apiBase || "").trim().toLowerCase();
    const nicBase =
      apiBaseInput === "sandbox"
        ? "https://einv1api.gstsandbox.nic.in"
        : apiBaseInput === "production" || apiBaseInput === "prod"
          ? "https://api.einvoice1.gst.gov.in"
          : apiBaseInput.startsWith("http")
            ? String(data.apiBase || "").trim()
            : env("EINVOICE_API_BASE") ||
              env("EINVOICE_NIC_BASE") ||
              "https://api.einvoice1.gst.gov.in";

    // 1) Direct NIC / IRP when GSP keys + public key are available
    const canNic =
      mode !== "mock" &&
      mode !== "proxy" &&
      Boolean(clientId && clientSecret && publicKeyPem);

    if (canNic) {
      try {
        const ack = await fetchEinvoiceAckFromNic({
          baseUrl: nicBase,
          clientId,
          clientSecret,
          publicKeyPem,
          gstin,
          username,
          password,
          docNum: data.invoiceId.trim(),
          docDate: data.invoiceDate,
          docType: "INV",
        });
        return {
          ok: true,
          source: "nic",
          details: mapAckToDetails(ack, {
            ewbNo: data.ewbNo,
            invoiceDate: data.invoiceDate,
            gstin,
          }),
        };
      } catch (err) {
        if (mode === "nic" || mode === "irp" || !proxyBase) {
          return {
            ok: false,
            error:
              err instanceof Error
                ? err.message
                : "Could not fetch e-Invoice acknowledgment from the government IRP.",
          };
        }
        // auto with proxy configured → try proxy next
      }
    }

    // 2) Optional secure backend proxy
    if (proxyBase && mode !== "mock") {
      try {
        const res = await fetch(`${proxyBase}/einvoice/generate`, {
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
          details: mapAckToDetails(
            {
              ackNo,
              ackDate,
              irn,
              signedQrPayload: signedQr,
              ewbNo,
              ewbDt,
            },
            { ewbNo: data.ewbNo, invoiceDate: data.invoiceDate, gstin },
          ),
        };
      } catch (err) {
        if (mode === "nic" || mode === "irp" || mode === "proxy") {
          return {
            ok: false,
            error: err instanceof Error ? err.message : "e-Invoice IRP connect failed.",
          };
        }
      }
    }

    if (mode === "nic" || mode === "irp" || mode === "auto") {
      if (!clientId || !clientSecret || !publicKeyPem) {
        return {
          ok: false,
          error:
            "API user is ready, but this app still needs the IRP app keys (EINVOICE_CLIENT_ID, EINVOICE_CLIENT_SECRET, EINVOICE_PUBLIC_KEY_PEM) once in server .env — they come with API access registration / your GSP, separate from the API user. Until then, paste AckNo / AckDt / IRN / QR below.",
        };
      }
      return {
        ok: false,
        error:
          "Could not reach the government e-Invoice IRP. Check GSTIN and portal ID/password, or paste Ack details from the portal.",
      };
    }

    // Explicit mock only (EINVOICE_PORTAL_MODE=mock)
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
        "Connected in UAT mock mode (EINVOICE_PORTAL_MODE=mock). Not a government acknowledgment.",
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
