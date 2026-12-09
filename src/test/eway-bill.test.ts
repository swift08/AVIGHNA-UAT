import { describe, expect, it } from "vitest";
import {
  buildTallyEwayBillDetailsXml,
  emptyEwayBillDetails,
  extractEwayBillFromText,
  mapPortalEwayBillToDetails,
  normalizeEwayBillNumber,
} from "@/lib/eway-bill";

describe("eway-bill helpers", () => {
  it("extracts Tally-style fields from scanned text", () => {
    const got = extractEwayBillFromText(
      "e-Way Bill No: 1926 3926 3708 Vehicle No: KA05AL4990 Distance 45 km Transporter Name: ABC Logistics From Place: Bangalore To Place: Jigani",
    );
    expect(normalizeEwayBillNumber(got.billNumber || "")).toBe("192639263708");
    expect(got.vehicleNumber).toBe("KA05AL4990");
    expect(got.distanceKm).toBe("45");
    expect(got.transporterName).toMatch(/ABC Logistics/i);
  });

  it("maps portal GetEwayBill JSON to ACK / date / QR fields", () => {
    const mapped = mapPortalEwayBillToDetails({
      ewbNo: 192639263708,
      ewayBillDate: "09/12/2026 04:40:00 PM",
      fromGstin: "29ACNPY2585M2ZE",
      toGstin: "29AAAAA0000A1Z5",
      docNo: "INV-1",
      status: "ACT",
      actualDist: 45,
      VehiclListDetails: [{ vehicleNo: "KA05AL4990", transMode: "1", vehicleType: "R" }],
    });
    expect(mapped.ackNo).toBe("192639263708");
    expect(mapped.ackDate).toContain("09/12/2026");
    expect(mapped.qrPayload).toContain("192639263708");
    expect(mapped.vehicleNumber).toBe("KA05AL4990");
    expect(mapped.fetchedFromPortal).toBe(true);
  });

  it("builds EWAYBILLDETAILS XML for Tally import", () => {
    const xml = buildTallyEwayBillDetailsXml(
      emptyEwayBillDetails({
        billNumber: "192639263708",
        billDate: "2026-12-09",
        vehicleNumber: "KA05AL4990",
        transportMode: "1 - Road",
        vehicleType: "R - Regular",
        consignorPlace: "Bangalore",
        consigneePlace: "Jigani",
      }),
    );
    expect(xml).toContain("<EWAYBILLDETAILS.LIST>");
    expect(xml).toContain("<BILLNUMBER>1926 3926 3708</BILLNUMBER>");
    expect(xml).toContain("<VEHICLENUMBER>KA05AL4990</VEHICLENUMBER>");
    expect(xml).toContain("<TRANSPORTMODE>1 - Road</TRANSPORTMODE>");
  });
});
