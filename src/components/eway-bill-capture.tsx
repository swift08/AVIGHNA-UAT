import { useEffect, useMemo, useState } from "react";
import { KeyRound, Loader2, FileCheck2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { emptyEwayBillDetails, normalizeEwayBillNumber, type EwayBillDetails } from "@/lib/eway-bill";
import { connectEinvoiceForAck } from "@/lib/einvoice-ack";

type Props = {
  value: EwayBillDetails;
  onChange: (next: EwayBillDetails) => void;
  defaultGstin?: string;
  orderTotal?: number;
  /** Draft sales invoice number used for IRP Ack. */
  invoiceId: string;
  invoiceDate?: string;
  orderId: string;
  companyId: string;
  placeOfSupply: "Intra-state" | "Inter-state";
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
};

export function EwayBillCapture({
  value,
  onChange,
  defaultGstin,
  orderTotal,
  invoiceId,
  invoiceDate,
  orderId,
  companyId,
  placeOfSupply,
  taxableValue,
  cgst,
  sgst,
  igst,
}: Props) {
  const [gstin, setGstin] = useState(defaultGstin || "");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [fetching, setFetching] = useState(false);

  useEffect(() => {
    if (defaultGstin && !gstin) setGstin(defaultGstin);
  }, [defaultGstin, gstin]);

  const patch = (partial: Partial<EwayBillDetails>) => onChange({ ...value, ...partial });

  const thresholdHint = useMemo(() => {
    if (typeof orderTotal !== "number") return "";
    return orderTotal > 50000
      ? "Bill is above ₹50,000 — e-Invoice / e-Way acknowledgment is usually required."
      : "Bill is ₹50,000 or less — acknowledgment is optional.";
  }, [orderTotal]);

  const connectForAck = async () => {
    if (!invoiceId.trim()) {
      toast.error("Enter the sales invoice number first");
      return;
    }
    if (!gstin.trim() || !username.trim() || !password) {
      toast.error("Enter company GSTIN, portal ID and password");
      return;
    }
    setFetching(true);
    try {
      const ewbNo = normalizeEwayBillNumber(value.billNumber);
      const res = await connectEinvoiceForAck({
        data: {
          gstin: gstin.trim(),
          username: username.trim(),
          password,
          invoiceId: invoiceId.trim(),
          invoiceDate: invoiceDate || new Date().toISOString().slice(0, 10),
          orderId,
          companyId,
          placeOfSupply,
          taxableValue,
          cgst,
          sgst,
          igst,
          grandTotal: typeof orderTotal === "number" ? orderTotal : taxableValue + cgst + sgst + igst,
          ...(ewbNo ? { ewbNo } : {}),
        },
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      onChange({
        ...value,
        ...res.details,
        needed: true,
        fetchedFromPortal: true,
      });
      setPassword("");
      toast.success("e-Invoice ACK received", {
        description: `AckNo ${res.details.ackNo}${res.source === "mock" ? " (UAT mock)" : ""}`,
      });
      if (res.message) toast.message(res.message);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not connect for ACK");
    } finally {
      setFetching(false);
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-border bg-muted/15 p-3">
      <div>
        <p className="text-sm font-semibold text-foreground flex items-center gap-1.5">
          <FileCheck2 className="size-4 text-primary" />
          e-Invoice acknowledgment
        </p>
        <p className="text-[11px] text-muted-foreground mt-0.5">
          Connect with e-Way / e-Invoice portal login to get <strong>AckNo</strong> and{" "}
          <strong>AckDt</strong> for this sales invoice.
          {thresholdHint ? ` ${thresholdHint}` : ""}
        </p>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-xs font-semibold text-foreground">
          Connect for e-Invoice AckNo / AckDt?
        </legend>
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            variant={value.needed === true ? "default" : "outline"}
            onClick={() =>
              onChange(
                emptyEwayBillDetails({
                  needed: true,
                  billNumber: value.billNumber,
                }),
              )
            }
          >
            Yes
          </Button>
          <Button
            type="button"
            size="sm"
            variant={value.needed === false ? "default" : "outline"}
            onClick={() => onChange(emptyEwayBillDetails({ needed: false }))}
          >
            No
          </Button>
        </div>
      </fieldset>

      {value.needed === true ? (
        <div className="space-y-3 border-t border-border/70 pt-3">
          <label className="drawer-field">
            Existing e-Way Bill No. <span className="text-muted-foreground">(optional)</span>
            <input
              value={value.billNumber}
              onChange={(e) => patch({ billNumber: e.target.value })}
              onBlur={() =>
                value.billNumber &&
                patch({ billNumber: normalizeEwayBillNumber(value.billNumber) })
              }
              placeholder="If already generated — 12 digits"
            />
          </label>

          <div className="rounded-lg border border-border bg-background/70 p-3 space-y-3">
            <p className="text-xs font-semibold flex items-center gap-1.5">
              <KeyRound className="size-3.5 text-primary" />
              Portal company login (not saved)
            </p>
            <label className="drawer-field">
              Company GSTIN <span className="text-destructive">*</span>
              <input
                value={gstin}
                onChange={(e) => setGstin(e.target.value.toUpperCase())}
                placeholder="29AAAAA0000A1Z5"
                autoComplete="off"
              />
            </label>
            <label className="drawer-field">
              Portal company ID / username <span className="text-destructive">*</span>
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e-Invoice / e-Way portal username"
                autoComplete="username"
              />
            </label>
            <label className="drawer-field">
              Portal password <span className="text-destructive">*</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Portal password (session only)"
                autoComplete="current-password"
              />
            </label>
            <Button
              type="button"
              className="w-full gap-2"
              disabled={fetching}
              onClick={() => void connectForAck()}
            >
              {fetching ? <Loader2 className="size-4 animate-spin" /> : <FileCheck2 className="size-4" />}
              {fetching ? "Connecting…" : "Connect & get AckNo / AckDt"}
            </Button>
            <p className="text-[10px] text-muted-foreground">
              Password is used only for this connection and is never stored on the invoice.
            </p>
          </div>

          {(value.ackNo || value.fetchedFromPortal) && (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs space-y-2">
              <p className="font-semibold text-emerald-900 dark:text-emerald-200">
                e-Invoice acknowledgment (for this invoice)
              </p>
              <div className="grid grid-cols-2 gap-2">
                <label className="drawer-field">
                  AckNo
                  <input readOnly value={value.ackNo} />
                </label>
                <label className="drawer-field">
                  AckDt
                  <input readOnly value={value.ackDate} />
                </label>
                <label className="drawer-field col-span-2">
                  IRN
                  <input readOnly value={value.irn} className="font-mono text-[10px]" />
                </label>
                {value.billNumber ? (
                  <label className="drawer-field col-span-2">
                    Linked e-Way Bill No.
                    <input readOnly value={value.billNumber} />
                  </label>
                ) : null}
              </div>
              <label className="drawer-field">
                Signed QR / QR payload
                <textarea
                  readOnly
                  rows={3}
                  value={value.signedQrPayload || value.qrPayload}
                  className="w-full text-[11px] font-mono p-2 rounded-lg border border-border bg-background"
                />
              </label>
            </div>
          )}
        </div>
      ) : null}

      {value.needed === false ? (
        <p className="text-[11px] text-muted-foreground">
          Invoice will be raised without e-Invoice AckNo / AckDt.
        </p>
      ) : null}
    </div>
  );
}
