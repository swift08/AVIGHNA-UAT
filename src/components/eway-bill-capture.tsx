import { useMemo, useRef, useState } from "react";
import { FileCheck2, Truck, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  emptyEwayBillDetails,
  normalizeEwayBillNumber,
  type EwayBillDetails,
} from "@/lib/eway-bill";

type Props = {
  value: EwayBillDetails;
  onChange: (next: EwayBillDetails) => void;
  defaultGstin?: string;
  orderTotal?: number;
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

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read QR image"));
    reader.readAsDataURL(file);
  });
}

export function EwayBillCapture({ value, onChange, defaultGstin, orderTotal }: Props) {
  const qrInputRef = useRef<HTMLInputElement>(null);
  const [qrName, setQrName] = useState("");

  const patch = (partial: Partial<EwayBillDetails>) => onChange({ ...value, ...partial });

  const thresholdHint = useMemo(() => {
    if (typeof orderTotal !== "number") return "";
    return orderTotal > 50000
      ? "Bill is above ₹50,000 — e-Way Bill is usually required."
      : "Bill is ₹50,000 or less — e-Way Bill is optional.";
  }, [orderTotal]);

  const qrPreview =
    value.signedQrPayload?.startsWith("data:image/") || value.qrPayload?.startsWith("data:image/")
      ? value.signedQrPayload || value.qrPayload
      : "";

  const onQrFile = async (file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Upload a QR image (PNG / JPG)");
      return;
    }
    if (file.size > 2_500_000) {
      toast.error("QR image must be under 2.5 MB");
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setQrName(file.name);
      patch({
        signedQrPayload: dataUrl,
        qrPayload: dataUrl,
        fetchedFromPortal: false,
      });
      toast.success("e-Invoice QR uploaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not upload QR");
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-border bg-muted/15 p-3">
      <div>
        <p className="text-sm font-semibold text-foreground flex items-center gap-1.5">
          <Truck className="size-4 text-primary" />
          e-Way Bill / e-Invoice
        </p>
        <p className="text-[11px] text-muted-foreground mt-0.5">
          If Yes, enter e-Way Bill No. &amp; date, then IRN / Ack No. / Ack Date, and upload the
          e-Invoice QR.
          {thresholdHint ? ` ${thresholdHint}` : ""}
        </p>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-xs font-semibold text-foreground">e-Way Bill required?</legend>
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
                  billDate: value.billDate || new Date().toISOString().slice(0, 10),
                  fromGstin: value.fromGstin || defaultGstin || "",
                  ackNo: value.ackNo,
                  ackDate: value.ackDate,
                  irn: value.irn,
                  signedQrPayload: value.signedQrPayload,
                  qrPayload: value.qrPayload,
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
          <div className="grid grid-cols-2 gap-2">
            <label className="drawer-field">
              e-Way Bill No.
              <input
                value={value.billNumber}
                onChange={(e) => patch({ billNumber: e.target.value })}
                onBlur={() =>
                  value.billNumber &&
                  patch({ billNumber: normalizeEwayBillNumber(value.billNumber) })
                }
                placeholder="12 digits"
              />
            </label>
            <label className="drawer-field">
              e-Way Bill date
              <input
                type="date"
                value={value.billDate?.slice(0, 10) || ""}
                onChange={(e) => patch({ billDate: e.target.value })}
              />
            </label>
          </div>

          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs space-y-2">
            <p className="font-semibold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
              <FileCheck2 className="size-3.5" />
              e-Invoice (Tax Invoice)
            </p>
            <label className="drawer-field">
              IRN
              <input
                value={value.irn}
                onChange={(e) => patch({ irn: e.target.value.trim(), fetchedFromPortal: false })}
                className="font-mono text-[10px]"
                placeholder="Invoice Reference Number"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="drawer-field">
                Ack No.
                <input
                  value={value.ackNo}
                  onChange={(e) => patch({ ackNo: e.target.value.trim(), fetchedFromPortal: false })}
                  placeholder="Acknowledgment number"
                />
              </label>
              <label className="drawer-field">
                Ack Date
                <input
                  value={value.ackDate}
                  onChange={(e) =>
                    patch({ ackDate: e.target.value.trim(), fetchedFromPortal: false })
                  }
                  placeholder="e.g. 3-Nov-26"
                />
              </label>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-medium text-foreground">e-Invoice QR</p>
              <input
                ref={qrInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  void onQrFile(e.target.files?.[0] || null);
                  e.target.value = "";
                }}
              />
              {qrPreview ? (
                <div className="flex items-start gap-3">
                  <img
                    src={qrPreview}
                    alt="e-Invoice QR"
                    className="size-28 rounded-md border border-border bg-white object-contain p-1"
                  />
                  <div className="space-y-2 min-w-0">
                    <p className="text-[10px] text-muted-foreground truncate">
                      {qrName || "QR image uploaded"}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="gap-1.5"
                        onClick={() => qrInputRef.current?.click()}
                      >
                        <Upload className="size-3.5" />
                        Replace
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="gap-1.5"
                        onClick={() => {
                          setQrName("");
                          patch({ signedQrPayload: "", qrPayload: "", fetchedFromPortal: false });
                        }}
                      >
                        <X className="size-3.5" />
                        Remove
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full gap-2"
                  onClick={() => qrInputRef.current?.click()}
                >
                  <Upload className="size-4" />
                  Upload e-Invoice QR image
                </Button>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {value.needed === false ? (
        <p className="text-[11px] text-muted-foreground">
          Invoice will be raised without e-Way Bill / e-Invoice details.
        </p>
      ) : null}
    </div>
  );
}
