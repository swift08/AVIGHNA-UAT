import { extractPurchaseInvoiceRefs } from "@/lib/coa-ocr";

/** Tally-style e-Way Bill details captured at sales invoice raise. */
export type EwayTransportMode = "1 - Road" | "2 - Rail" | "3 - Air" | "4 - Ship";
export type EwayVehicleType = "R - Regular" | "O - ODC";

export type EwayBillDetails = {
  /** null = not answered yet; drives Yes/No gate on raise invoice. */
  needed: boolean | null;
  billNumber: string;
  billDate: string;
  /** e-Invoice IRP AckNo (primary) — also used when only e-Way is fetched. */
  ackNo: string;
  /** e-Invoice IRP AckDt. */
  ackDate: string;
  /** e-Invoice IRN from IRP. */
  irn: string;
  /** Digitally signed QR from IRP (never invent in production). */
  signedQrPayload: string;
  validUpto: string;
  /** QR payload string from portal / reconstructed for print. */
  qrPayload: string;
  transporterName: string;
  transporterId: string;
  transportMode: EwayTransportMode;
  vehicleNumber: string;
  vehicleType: EwayVehicleType;
  distanceKm: string;
  consignorPlace: string;
  consignorPincode: string;
  consigneePlace: string;
  consigneePincode: string;
  documentType: string;
  fromGstin: string;
  toGstin: string;
  docNo: string;
  portalStatus: string;
  fetchedFromPortal: boolean;
};

export const EWAY_TRANSPORT_MODES: EwayTransportMode[] = [
  "1 - Road",
  "2 - Rail",
  "3 - Air",
  "4 - Ship",
];

export const EWAY_VEHICLE_TYPES: EwayVehicleType[] = ["R - Regular", "O - ODC"];

export function emptyEwayBillDetails(partial?: Partial<EwayBillDetails>): EwayBillDetails {
  return {
    needed: null,
    billNumber: "",
    billDate: new Date().toISOString().slice(0, 10),
    ackNo: "",
    ackDate: "",
    irn: "",
    signedQrPayload: "",
    validUpto: "",
    qrPayload: "",
    transporterName: "",
    transporterId: "",
    transportMode: "1 - Road",
    vehicleNumber: "",
    vehicleType: "R - Regular",
    distanceKm: "",
    consignorPlace: "",
    consignorPincode: "",
    consigneePlace: "",
    consigneePincode: "",
    documentType: "Tax Invoice",
    fromGstin: "",
    toGstin: "",
    docNo: "",
    portalStatus: "",
    fetchedFromPortal: false,
    ...partial,
  };
}

/** Map NIC GetEwayBill JSON → our raise-invoice fields. */
export function mapPortalEwayBillToDetails(
  portal: Record<string, unknown>,
  fallbackEwbNo?: string,
): Partial<EwayBillDetails> {
  const str = (key: string) => {
    const v = portal[key];
    return v === null || v === undefined ? "" : String(v).trim();
  };
  const ewbNo = normalizeEwayBillNumber(str("ewbNo") || fallbackEwbNo || "");
  const ewayBillDate = str("ewayBillDate");
  const vehicleList = Array.isArray(portal.VehiclListDetails)
    ? (portal.VehiclListDetails as Array<Record<string, unknown>>)
    : Array.isArray(portal.vehicleListDetails)
      ? (portal.vehicleListDetails as Array<Record<string, unknown>>)
      : [];
  const latestVehicle = vehicleList[0] || {};
  const vehicleNo =
    str("vehicleNo") ||
    (latestVehicle.vehicleNo != null ? String(latestVehicle.vehicleNo) : "");
  const transModeRaw =
    str("transMode") ||
    (latestVehicle.transMode != null ? String(latestVehicle.transMode) : "1");
  const modeNum = transModeRaw.trim().charAt(0);
  const transportMode: EwayTransportMode =
    modeNum === "2"
      ? "2 - Rail"
      : modeNum === "3"
        ? "3 - Air"
        : modeNum === "4"
          ? "4 - Ship"
          : "1 - Road";
  const vehicleTypeRaw = str("vehicleType") || String(latestVehicle.vehicleType || "R");
  const vehicleType: EwayVehicleType = /o/i.test(vehicleTypeRaw) ? "O - ODC" : "R - Regular";
  const isoDate = portalDateToIso(ewayBillDate) || new Date().toISOString().slice(0, 10);
  const qrPayload =
    str("qrCode") ||
    str("QRCode") ||
    [
      ewbNo,
      ewayBillDate,
      str("fromGstin"),
      str("toGstin"),
      str("docNo"),
      str("docDate"),
      vehicleNo,
    ]
      .filter(Boolean)
      .join("|");

  return {
    needed: true,
    billNumber: ewbNo,
    billDate: isoDate,
    // e-Way fetch alone: use ewbNo/date as acknowledgment stand-ins until IRP Ack is available.
    ackNo: str("AckNo") || str("ackNo") || ewbNo,
    ackDate: str("AckDt") || str("ackDate") || ewayBillDate || isoDate,
    irn: str("Irn") || str("irn"),
    signedQrPayload: str("SignedQRCode") || str("signedQrPayload"),
    validUpto: str("validUpto") || str("EwbValidTill"),
    qrPayload: str("SignedQRCode") || qrPayload,
    transporterName: str("transporterName"),
    transporterId: str("transporterId"),
    transportMode,
    vehicleNumber: vehicleNo.replace(/[\s-]+/g, "").toUpperCase(),
    vehicleType,
    distanceKm: str("actualDist") || str("distance"),
    consignorPlace: str("fromPlace"),
    consignorPincode: str("fromPincode"),
    consigneePlace: str("toPlace"),
    consigneePincode: str("toPincode"),
    documentType: str("docType") === "INV" ? "Tax Invoice" : str("docType") || "Tax Invoice",
    fromGstin: str("fromGstin"),
    toGstin: str("toGstin"),
    docNo: str("docNo"),
    portalStatus: str("status") || "ACT",
    fetchedFromPortal: true,
  };
}

function portalDateToIso(raw: string): string | null {
  const s = String(raw || "").trim();
  if (!s) return null;
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/);
  if (!dmy) return null;
  const dd = dmy[1]!.padStart(2, "0");
  const mm = dmy[2]!.padStart(2, "0");
  let yyyy = dmy[3]!;
  if (yyyy.length === 2) yyyy = `20${yyyy}`;
  return `${yyyy}-${mm}-${dd}`;
}

export function ewayBillRequiredForAmount(amount: number) {
  return Number(amount) > 50000;
}

/** Normalize spaced e-way numbers like `1926 3926 3708` → digits only for storage/display. */
export function normalizeEwayBillNumber(value: string) {
  const digits = String(value || "").replace(/\D/g, "");
  if (digits.length >= 12) return digits.slice(0, 12);
  return String(value || "").trim();
}

export function formatEwayBillNumber(value: string) {
  const digits = normalizeEwayBillNumber(value).replace(/\D/g, "");
  if (digits.length === 12) {
    return `${digits.slice(0, 4)} ${digits.slice(4, 8)} ${digits.slice(8, 12)}`;
  }
  return String(value || "").trim();
}

function pickTransportMode(raw: string): EwayTransportMode {
  const t = raw.toLowerCase();
  if (/rail|train/.test(t)) return "2 - Rail";
  if (/air|flight/.test(t)) return "3 - Air";
  if (/ship|sea|vessel/.test(t)) return "4 - Ship";
  return "1 - Road";
}

function pickVehicleType(raw: string): EwayVehicleType {
  return /odc|over\s*dimen/i.test(raw) ? "O - ODC" : "R - Regular";
}

/** Pull Tally-like e-way fields from OCR / QR / pasted text. */
export function extractEwayBillFromText(text: string): Partial<EwayBillDetails> {
  const corpus = String(text || "");
  if (!corpus.trim()) return {};

  const refs = extractPurchaseInvoiceRefs(corpus);
  const out: Partial<EwayBillDetails> = {};

  const billFromRefs = refs.ewayBillNumber.value?.trim();
  if (billFromRefs) out.billNumber = normalizeEwayBillNumber(billFromRefs);

  if (!out.billNumber) {
    const spaced = corpus.match(/\b(\d{4})\s+(\d{4})\s+(\d{4})\b/);
    if (spaced) out.billNumber = `${spaced[1]}${spaced[2]}${spaced[3]}`;
  }
  if (!out.billNumber) {
    const glued = corpus.match(/\be-?way\s*bill(?:\s*no\.?)?\s*[:\-]?\s*(\d{12})\b/i);
    if (glued?.[1]) out.billNumber = glued[1];
  }

  const vehicle =
    corpus.match(
      /\b(?:vehicle|veh\.?\s*no\.?|truck|lorry)\s*(?:no\.?|number)?\s*[:\-]?\s*([A-Z]{2}[-\s]?\d{1,2}[-\s]?[A-Z]{0,3}[-\s]?\d{3,4})\b/i,
    )?.[1] ||
    corpus.match(/\b([A-Z]{2}\d{1,2}[A-Z]{0,3}\d{3,4})\b/)?.[1];
  if (vehicle) out.vehicleNumber = vehicle.replace(/[\s-]+/g, "").toUpperCase();

  const transporter =
    corpus.match(
      /\btransporter(?:\s*name)?\s*[:\-]\s*([A-Za-z0-9 .,&'\-]{3,60}?)(?=\s+(?:transporter\s*(?:id|gstin)|vehicle|distance|from|to|e-?way)\b|$)/i,
    )?.[1] ||
    corpus.match(/\btransport\s*name\s*[:\-]\s*([A-Za-z0-9 .,&'\-]{3,60})/i)?.[1];
  if (transporter) out.transporterName = transporter.replace(/\s+/g, " ").trim();

  const transporterId =
    corpus.match(
      /\b(?:transporter\s*(?:id|gstin)|gstin\s*of\s*transporter)\s*[:\-]?\s*([0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][A-Z0-9]Z[A-Z0-9])\b/i,
    )?.[1];
  if (transporterId) out.transporterId = transporterId.toUpperCase();

  const distance =
    corpus.match(/\b(?:approx(?:imate)?\s*)?distance\s*(?:\(?\s*km\s*\)?)?\s*[:\-]?\s*(\d{1,5})\b/i)?.[1] ||
    corpus.match(/\b(\d{1,5})\s*(?:km|kilometers?)\b/i)?.[1];
  if (distance) out.distanceKm = distance;

  const mode = corpus.match(/\b(?:transport\s*mode|mode\s*of\s*transport)\s*[:\-]?\s*([A-Za-z0-9 \-]+)/i)?.[1];
  if (mode) out.transportMode = pickTransportMode(mode);

  const vType = corpus.match(/\b(?:vehicle\s*type)\s*[:\-]?\s*([A-Za-z0-9 \-]+)/i)?.[1];
  if (vType) out.vehicleType = pickVehicleType(vType);

  const fromPlace =
    corpus.match(/\b(?:shipped\s*from|dispatch\s*from|from\s*place)\s*[:\-]?\s*([A-Za-z0-9 ,.\-]{3,60})/i)?.[1];
  if (fromPlace) out.consignorPlace = fromPlace.replace(/\s+/g, " ").trim();

  const toPlace =
    corpus.match(/\b(?:shipped\s*to|ship\s*to|to\s*place|destination)\s*[:\-]?\s*([A-Za-z0-9 ,.\-]{3,60})/i)?.[1];
  if (toPlace) out.consigneePlace = toPlace.replace(/\s+/g, " ").trim();

  const fromPin = corpus.match(/\b(?:from\s*)?pincode\s*[:\-]?\s*(\d{6})\b/i)?.[1];
  if (fromPin) out.consignorPincode = fromPin;
  const pins = [...corpus.matchAll(/\b(\d{6})\b/g)].map((m) => m[1]!);
  if (pins[0] && !out.consignorPincode) out.consignorPincode = pins[0];
  if (pins[1]) out.consigneePincode = pins[1];

  const date =
    corpus.match(
      /\b(?:e-?way\s*bill\s*date|bill\s*date|doc(?:ument)?\s*date)\s*[:\-]?\s*(\d{1,2}[-/]\d{1,2}[-/]\d{2,4}|\d{4}-\d{2}-\d{2})/i,
    )?.[1];
  if (date) {
    const iso = toIsoDate(date);
    if (iso) out.billDate = iso;
  }

  return out;
}

function toIsoDate(raw: string): string | null {
  const s = raw.trim();
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const dmy = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/);
  if (!dmy) return null;
  const dd = dmy[1]!.padStart(2, "0");
  const mm = dmy[2]!.padStart(2, "0");
  let yyyy = dmy[3]!;
  if (yyyy.length === 2) yyyy = `20${yyyy}`;
  return `${yyyy}-${mm}-${dd}`;
}

export function tallyDateFromIso(iso: string | undefined) {
  const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return "";
  return `${m[1]}${m[2]}${m[3]}`;
}

/** XML fragment for Sales voucher EWAYBILLDETAILS.LIST (Asian Apex / TallyPrime). */
export function buildTallyEwayBillDetailsXml(details: EwayBillDetails, indentLevel = 6): string {
  const billNo = formatEwayBillNumber(details.billNumber) || details.billNumber;
  if (!billNo && !details.vehicleNumber) return "";
  const pad = (n: number, line: string) => `${" ".repeat(n)}${line}`;
  const esc = (v: string) =>
    String(v || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  const billDate = tallyDateFromIso(details.billDate);
  const lines = [
    pad(indentLevel, `<EWAYBILLDETAILS.LIST>`),
    details.consignorPlace
      ? [
          pad(indentLevel + 1, `<CONSIGNORADDRESS.LIST TYPE="String">`),
          pad(indentLevel + 2, `<CONSIGNORADDRESS>${esc(details.consignorPlace)}</CONSIGNORADDRESS>`),
          pad(indentLevel + 1, `</CONSIGNORADDRESS.LIST>`),
        ].join("\n")
      : "",
    details.consigneePlace
      ? [
          pad(indentLevel + 1, `<CONSIGNEEADDRESS.LIST TYPE="String">`),
          pad(indentLevel + 2, `<CONSIGNEEADDRESS>${esc(details.consigneePlace)}</CONSIGNEEADDRESS>`),
          pad(indentLevel + 1, `</CONSIGNEEADDRESS.LIST>`),
        ].join("\n")
      : "",
    billDate ? pad(indentLevel + 1, `<BILLDATE>${billDate}</BILLDATE>`) : "",
    details.consigneePincode
      ? pad(indentLevel + 1, `<CONSIGNEEPINCODE>${esc(details.consigneePincode)}</CONSIGNEEPINCODE>`)
      : "",
    billNo ? pad(indentLevel + 1, `<BILLNUMBER>${esc(billNo)}</BILLNUMBER>`) : "",
    details.consignorPlace
      ? pad(indentLevel + 1, `<CONSIGNORPLACE>${esc(details.consignorPlace)}</CONSIGNORPLACE>`)
      : "",
    details.consignorPincode
      ? pad(indentLevel + 1, `<CONSIGNORPINCODE>${esc(details.consignorPincode)}</CONSIGNORPINCODE>`)
      : "",
    details.consigneePlace
      ? pad(indentLevel + 1, `<CONSIGNEEPLACE>${esc(details.consigneePlace)}</CONSIGNEEPLACE>`)
      : "",
    pad(indentLevel + 1, `<ISCANCELLED>No</ISCANCELLED>`),
    pad(indentLevel + 1, `<TRANSPORTDETAILS.LIST>`),
    pad(indentLevel + 2, `<TRANSPORTMODE>${esc(details.transportMode)}</TRANSPORTMODE>`),
    details.vehicleNumber
      ? pad(indentLevel + 2, `<VEHICLENUMBER>${esc(details.vehicleNumber)}</VEHICLENUMBER>`)
      : "",
    pad(indentLevel + 2, `<VEHICLETYPE>${esc(details.vehicleType)}</VEHICLETYPE>`),
    details.transporterId
      ? pad(indentLevel + 2, `<TRANSPORTERID>${esc(details.transporterId)}</TRANSPORTERID>`)
      : "",
    details.transporterName
      ? pad(indentLevel + 2, `<TRANSPORTERNAME>${esc(details.transporterName)}</TRANSPORTERNAME>`)
      : "",
    details.distanceKm
      ? pad(indentLevel + 2, `<DISTANCE>${esc(details.distanceKm)}</DISTANCE>`)
      : "",
    pad(indentLevel + 1, `</TRANSPORTDETAILS.LIST>`),
    pad(indentLevel, `</EWAYBILLDETAILS.LIST>`),
  ];
  return lines.filter(Boolean).join("\n");
}
