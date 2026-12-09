/**
 * Direct NIC / IRP e-Invoice client (auth + Get IRN by document details).
 * Crypto: RSA PKCS#1 for auth Data; AES-256-ECB PKCS7 for SEK / payloads.
 * Portal password and AppKey stay in-memory for the request only.
 */
import {
  createCipheriv,
  createDecipheriv,
  createPublicKey,
  publicEncrypt,
  randomBytes,
} from "node:crypto";

export type NicEinvoiceCredentials = {
  baseUrl: string;
  clientId: string;
  clientSecret: string;
  publicKeyPem: string;
  gstin: string;
  username: string;
  password: string;
};

export type NicIrnAck = {
  ackNo: string;
  ackDate: string;
  irn: string;
  signedQrPayload: string;
  signedInvoice?: string;
  status?: string;
  ewbNo?: string;
  ewbDt?: string;
  ewbValidTill?: string;
  raw: Record<string, unknown>;
};

function aesDecrypt(cipherB64: string, key: Buffer): Buffer {
  const buf = Buffer.from(cipherB64, "base64");
  const decipher = createDecipheriv("aes-256-ecb", key, null);
  decipher.setAutoPadding(true);
  return Buffer.concat([decipher.update(buf), decipher.final()]);
}

function aesEncryptToBase64(plain: Buffer, key: Buffer): string {
  const cipher = createCipheriv("aes-256-ecb", key, null);
  cipher.setAutoPadding(true);
  return Buffer.concat([cipher.update(plain), cipher.final()]).toString("base64");
}

function rsaEncryptBase64Payload(plainUtf8: string, publicKeyPem: string): string {
  // NIC: Base64(JSON) → RSA PKCS#1 → Base64 ciphertext
  const b64 = Buffer.from(plainUtf8, "utf8").toString("base64");
  const key = createPublicKey(publicKeyPem);
  const encrypted = publicEncrypt(
    {
      key,
      padding: 1, // RSA_PKCS1_PADDING
    },
    Buffer.from(b64, "utf8"),
  );
  return encrypted.toString("base64");
}

function decodeErrorDetails(raw: unknown): string {
  if (!raw) return "";
  try {
    const text =
      typeof raw === "string"
        ? (() => {
            try {
              return Buffer.from(raw, "base64").toString("utf8");
            } catch {
              return raw;
            }
          })()
        : JSON.stringify(raw);
    const parsed = JSON.parse(text) as unknown;
    if (Array.isArray(parsed)) {
      return parsed
        .map((e) => {
          const row = e as Record<string, unknown>;
          return `${row.ErrorCode || row.error_code || ""}: ${row.ErrorMessage || row.error_message || JSON.stringify(e)}`;
        })
        .join("; ");
    }
    return text;
  } catch {
    return String(raw);
  }
}

function decryptPayloadData(dataEnc: string, sek: Buffer): Record<string, unknown> {
  const decrypted = aesDecrypt(dataEnc, sek);
  let text = decrypted.toString("utf8");
  // Some IRPs return Base64(JSON) as the AES plaintext
  try {
    const maybe = Buffer.from(text, "base64").toString("utf8");
    if (maybe.trim().startsWith("{") || maybe.trim().startsWith("[")) text = maybe;
  } catch {
    // keep decrypted utf8
  }
  const parsed = JSON.parse(text) as Record<string, unknown>;
  return parsed;
}

export function toEinvoiceDocDate(isoOrSlash: string): string {
  const s = String(isoOrSlash || "").trim();
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  const slash = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (slash) return s.slice(0, 10);
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) {
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    return `${dd}/${mm}/${d.getFullYear()}`;
  }
  return s;
}

export async function authenticateEinvoiceNic(args: NicEinvoiceCredentials) {
  const appKey = randomBytes(32);
  const appKeyB64 = appKey.toString("base64");
  const authJson = JSON.stringify({
    UserName: args.username,
    Password: args.password,
    AppKey: appKeyB64,
    ForceRefreshAccessToken: true,
  });
  const data = rsaEncryptBase64Payload(authJson, args.publicKeyPem);
  const url = `${args.baseUrl.replace(/\/$/, "")}/eivital/v1.04/auth`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      client_id: args.clientId,
      client_secret: args.clientSecret,
      Gstin: args.gstin,
    },
    body: JSON.stringify({ Data: data }),
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  const status = String(json.Status ?? json.status ?? "");
  if (status !== "1") {
    const err =
      decodeErrorDetails(json.ErrorDetails || json.errorDetails) ||
      String(json.message || json.error || `e-Invoice auth failed (${res.status})`);
    throw new Error(err);
  }
  const payload = (json.Data || json.data) as Record<string, unknown> | string | undefined;
  let authData: Record<string, unknown>;
  if (typeof payload === "string") {
    // Encrypted Data envelope (older samples) — decrypt with AppKey
    authData = decryptPayloadData(payload, appKey);
  } else if (payload && typeof payload === "object") {
    authData = payload;
  } else {
    throw new Error("e-Invoice auth response missing Data.");
  }
  const authtoken = String(authData.AuthToken || authData.authtoken || "");
  const sekEnc = String(authData.Sek || authData.sek || "");
  if (!authtoken || !sekEnc) {
    throw new Error("e-Invoice auth response missing AuthToken / Sek.");
  }
  // Decrypted SEK bytes are the AES key for subsequent calls
  const sek = aesDecrypt(sekEnc, appKey);
  return { authtoken, sek, appKey, tokenExpiry: String(authData.TokenExpiry || "") };
}

export async function getIrnByDocDetailsNic(
  args: NicEinvoiceCredentials & {
    authtoken: string;
    sek: Buffer;
    docType?: string;
    docNum: string;
    docDate: string;
  },
): Promise<NicIrnAck> {
  const docType = (args.docType || "INV").toUpperCase();
  const docDate = toEinvoiceDocDate(args.docDate);
  const qs = new URLSearchParams({
    doctype: docType,
    docnum: args.docNum,
    docdate: docDate,
  });
  const url = `${args.baseUrl.replace(/\/$/, "")}/eicore/v1.03/Invoice/irnbydocdetails?${qs.toString()}`;
  const res = await fetch(url, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      client_id: args.clientId,
      client_secret: args.clientSecret,
      Gstin: args.gstin,
      user_name: args.username,
      AuthToken: args.authtoken,
    },
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  const status = String(json.Status ?? json.status ?? "");
  if (status !== "1") {
    const err =
      decodeErrorDetails(json.ErrorDetails || json.errorDetails) ||
      String(json.message || json.error || `Get IRN by document failed (${res.status})`);
    throw new Error(err);
  }
  const dataEnc = String(json.Data || json.data || "");
  if (!dataEnc) throw new Error("Get IRN response missing Data.");
  const raw = decryptPayloadData(dataEnc, args.sek);
  const ackNo = String(raw.AckNo ?? raw.ackNo ?? "");
  const ackDate = String(raw.AckDt ?? raw.ackDate ?? "");
  const irn = String(raw.Irn ?? raw.irn ?? "");
  const signedQrPayload = String(raw.SignedQRCode ?? raw.signedQrPayload ?? "");
  if (!ackNo || !irn) {
    throw new Error("IRP response missing AckNo / IRN.");
  }
  return {
    ackNo,
    ackDate,
    irn,
    signedQrPayload,
    signedInvoice: String(raw.SignedInvoice || "") || undefined,
    status: String(raw.Status || "ACT") || undefined,
    ewbNo: String(raw.EwbNo || "") || undefined,
    ewbDt: String(raw.EwbDt || "") || undefined,
    ewbValidTill: String(raw.EwbValidTill || "") || undefined,
    raw,
  };
}

/** Fetch AckNo / AckDt / IRN / SignedQR for an existing e-Invoice document. */
export async function fetchEinvoiceAckFromNic(
  args: NicEinvoiceCredentials & { docNum: string; docDate: string; docType?: string },
): Promise<NicIrnAck> {
  const auth = await authenticateEinvoiceNic(args);
  return getIrnByDocDetailsNic({
    ...args,
    authtoken: auth.authtoken,
    sek: auth.sek,
    docNum: args.docNum,
    docDate: args.docDate,
    docType: args.docType,
  });
}

/** Encrypt a Generate-IRN / Cancel payload with the session SEK (for future use). */
export function encryptEinvoicePayload(jsonObject: unknown, sek: Buffer): string {
  const plain = Buffer.from(JSON.stringify(jsonObject), "utf8").toString("base64");
  return aesEncryptToBase64(Buffer.from(plain, "utf8"), sek);
}
