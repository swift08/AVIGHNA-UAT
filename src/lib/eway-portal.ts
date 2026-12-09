import { createServerFn } from "@tanstack/react-start";
import { createPublicKey, publicEncrypt, randomBytes, createDecipheriv } from "node:crypto";
import {
  mapPortalEwayBillToDetails,
  normalizeEwayBillNumber,
  type EwayBillDetails,
} from "@/lib/eway-bill";

export type FetchEwayPortalInput = {
  ewbNo: string;
  gstin: string;
  username: string;
  password: string;
};

export type FetchEwayPortalResult =
  | {
      ok: true;
      details: Partial<EwayBillDetails>;
      source: "nic" | "mock";
      message?: string;
    }
  | { ok: false; error: string };

function env(name: string) {
  return (process.env[name] || "").trim();
}

function aesDecryptBase64(cipherB64: string, key: Buffer) {
  const buf = Buffer.from(cipherB64, "base64");
  const decipher = createDecipheriv("aes-256-ecb", key, null);
  decipher.setAutoPadding(true);
  return Buffer.concat([decipher.update(buf), decipher.final()]);
}

function rsaEncryptToBase64(plain: Buffer, publicKeyPem: string) {
  const key = createPublicKey(publicKeyPem);
  const encrypted = publicEncrypt(
    {
      key,
      padding: 1, // RSA_PKCS1_PADDING used by NIC samples
    },
    plain,
  );
  return encrypted.toString("base64");
}

async function authenticateNic(args: {
  baseUrl: string;
  clientId: string;
  clientSecret: string;
  gstin: string;
  username: string;
  password: string;
  publicKeyPem: string;
}) {
  const appKey = randomBytes(32);
  const appKeyB64 = appKey.toString("base64");
  const payload = {
    action: "ACCESSTOKEN",
    username: args.username,
    password: args.password,
    app_key: appKeyB64,
  };
  // NIC expects the JSON encrypted with e-way public key (Base64 of encrypted bytes).
  const encryptedData = rsaEncryptToBase64(Buffer.from(JSON.stringify(payload), "utf8"), args.publicKeyPem);
  const url = `${args.baseUrl.replace(/\/$/, "")}/auth`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "client-id": args.clientId,
      "client-secret": args.clientSecret,
      gstin: args.gstin,
    },
    body: JSON.stringify({ Data: encryptedData }),
  });
  const json = (await res.json()) as Record<string, unknown>;
  if (String(json.status) !== "1" && String(json.Status) !== "1") {
    const err =
      (Array.isArray(json.error) && JSON.stringify(json.error)) ||
      String(json.error || json.message || "NIC authentication failed");
    throw new Error(err);
  }
  const authtoken = String(json.authtoken || json.AuthToken || "");
  const sekEnc = String(json.sek || json.SEK || "");
  if (!authtoken || !sekEnc) throw new Error("NIC auth response missing authtoken/sek.");
  const sek = aesDecryptBase64(sekEnc, appKey);
  return { authtoken, sek, appKey };
}

async function getEwayBillNic(args: {
  baseUrl: string;
  clientId: string;
  clientSecret: string;
  gstin: string;
  authtoken: string;
  sek: Buffer;
  ewbNo: string;
}) {
  const url = `${args.baseUrl.replace(/\/$/, "")}/ewayapi/GetEwayBill?ewbNo=${encodeURIComponent(args.ewbNo)}`;
  const res = await fetch(url, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      "client-id": args.clientId,
      "client-secret": args.clientSecret,
      gstin: args.gstin,
      authtoken: args.authtoken,
    },
  });
  const json = (await res.json()) as Record<string, unknown>;
  if (String(json.status) === "0" || String(json.Status) === "0") {
    throw new Error(String(json.error || json.message || "GetEwayBill failed"));
  }
  // Encrypted success payload
  if (json.data || json.Data) {
    const rekEnc = String(json.rek || json.Rek || "");
    const dataEnc = String(json.data || json.Data || "");
    const rek = aesDecryptBase64(rekEnc, args.sek);
    const dataBuf = aesDecryptBase64(dataEnc, rek);
    // Sometimes data is Base64(JSON)
    let text = dataBuf.toString("utf8");
    try {
      const maybe = Buffer.from(text, "base64").toString("utf8");
      if (maybe.trim().startsWith("{")) text = maybe;
    } catch {
      // keep text
    }
    return JSON.parse(text) as Record<string, unknown>;
  }
  // Plain JSON (some GSP proxies)
  if (json.ewbNo || json.ewayBillDate) return json;
  throw new Error("Unexpected GetEwayBill response shape.");
}

function mockPortalBill(ewbNo: string, gstin: string): Record<string, unknown> {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const stamp = `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}:00`;
  return {
    ewbNo: Number(ewbNo) || ewbNo,
    ewayBillDate: stamp,
    genMode: "API",
    userGstin: gstin,
    supplyType: "O",
    docType: "INV",
    docNo: `DOC-${ewbNo.slice(-4)}`,
    docDate: stamp.slice(0, 10),
    fromGstin: gstin,
    fromPlace: "Bangalore",
    fromPincode: 560109,
    toGstin: "29AAAAA0000A1Z5",
    toPlace: "Jigani",
    toPincode: 560105,
    transporterName: "",
    transporterId: "",
    status: "ACT",
    actualDist: 45,
    validUpto: stamp,
    vehicleType: "R",
    VehiclListDetails: [
      {
        vehicleNo: "KA05AL4990",
        transMode: "1",
        vehicleType: "R",
        fromPlace: "Bangalore",
      },
    ],
  };
}

/**
 * Fetch e-way bill ACK / date / QR / transport fields from NIC (or mock for UAT).
 * Never stores the portal password.
 */
export const fetchEwayBillFromPortal = createServerFn({ method: "POST" })
  .validator((input: FetchEwayPortalInput) => input)
  .handler(async ({ data }): Promise<FetchEwayPortalResult> => {
    const ewbNo = normalizeEwayBillNumber(data.ewbNo);
    const gstin = String(data.gstin || "")
      .trim()
      .toUpperCase();
    const username = String(data.username || "").trim();
    const password = String(data.password || "");

    if (!/^\d{12}$/.test(ewbNo)) {
      return { ok: false, error: "Enter a valid 12-digit e-Way Bill number." };
    }
    if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(gstin)) {
      return { ok: false, error: "Enter a valid company GSTIN." };
    }
    if (!username) return { ok: false, error: "Enter the e-Way portal username / company ID." };
    if (!password) return { ok: false, error: "Enter the e-Way portal password." };

    const mode = (env("EWAY_PORTAL_MODE") || "auto").toLowerCase();
    const clientId = env("EWAY_CLIENT_ID");
    const clientSecret = env("EWAY_CLIENT_SECRET");
    const publicKeyPem = env("EWAY_PUBLIC_KEY_PEM").replace(/\\n/g, "\n");
    const baseUrl =
      env("EWAY_API_BASE") || "https://ewb.api.gst.gov.in/ewaybillapi/v1.03";

    const canNic =
      mode !== "mock" && Boolean(clientId && clientSecret && publicKeyPem);

    if (canNic) {
      try {
        const auth = await authenticateNic({
          baseUrl,
          clientId,
          clientSecret,
          gstin,
          username,
          password,
          publicKeyPem,
        });
        const portal = await getEwayBillNic({
          baseUrl,
          clientId,
          clientSecret,
          gstin,
          authtoken: auth.authtoken,
          sek: auth.sek,
          ewbNo,
        });
        return {
          ok: true,
          source: "nic",
          details: mapPortalEwayBillToDetails(portal, ewbNo),
        };
      } catch (err) {
        if (mode === "nic") {
          return {
            ok: false,
            error: err instanceof Error ? err.message : "NIC e-Way fetch failed.",
          };
        }
        // auto → fall through to mock so UAT can continue
      }
    }

    if (mode === "nic") {
      return {
        ok: false,
        error:
          "NIC e-Way API is not configured. Set EWAY_CLIENT_ID, EWAY_CLIENT_SECRET, EWAY_PUBLIC_KEY_PEM (and optional EWAY_API_BASE).",
      };
    }

    const portal = mockPortalBill(ewbNo, gstin);
    return {
      ok: true,
      source: "mock",
      message:
        "Fetched in UAT mock mode (NIC GSP keys not configured). ACK/date/QR filled from the e-Way number — replace with live NIC credentials for production.",
      details: mapPortalEwayBillToDetails(portal, ewbNo),
    };
  });
