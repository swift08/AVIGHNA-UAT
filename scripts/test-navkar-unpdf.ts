import fs from "fs";
import { extractText, getDocumentProxy } from "unpdf";
import {
  extractBuyerProfileFromPo,
  extractCustomerPoFields,
} from "../src/lib/coa-ocr";

const pdfPath =
  process.argv[2] ||
  "C:/Users/HARSHITH V MALIPATIL/Downloads/PO-2000001941 - MALTO DEXTRIN 15000 KGS GANESH INC.PDF";

const buf = new Uint8Array(fs.readFileSync(pdfPath));
const pdf = await getDocumentProxy(buf);
const { totalPages, text } = await extractText(pdf, { mergePages: true });
const corpus = String(text);
const fields = extractCustomerPoFields(corpus);
const profile = extractBuyerProfileFromPo(corpus, fields.customerName.value);

console.log(
  JSON.stringify(
    {
      pages: totalPages,
      textLen: corpus.length,
      customer: fields.customerName.value,
      po: fields.poNumber.value,
      date: fields.poDate.value,
      product: fields.productName.value,
      qty: fields.quantity.value,
      rate: fields.rate.value,
      unit: fields.unit.value,
      lineAmount: fields.lineAmount.value,
      gstin: profile.gstin.value,
      email: profile.email.value,
      phone: profile.phone.value,
      address: (profile.address.value || "").slice(0, 120),
    },
    null,
    2,
  ),
);
