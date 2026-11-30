import fs from "fs";
import {
  extractInvoiceAmountFromText,
  extractPurchaseInvoiceRefs,
  extractTallyInvoiceLineFields,
  normalizeDateValue,
} from "../src/lib/coa-ocr";

const dir = "tmp-invoices";
const files = fs.readdirSync(dir).filter((f) => f.endsWith(".txt"));
for (const f of files) {
  const text = fs.readFileSync(`${dir}/${f}`, "utf8");
  const refs = extractPurchaseInvoiceRefs(text);
  const tally = extractTallyInvoiceLineFields(text);
  const amount = extractInvoiceAmountFromText(text);
  console.log("\n==", f);
  console.log(
    JSON.stringify(
      {
        invoiceNo: refs.invoiceNumber.value,
        eway: refs.ewayBillNumber.value,
        date: normalizeDateValue(refs.invoiceDate.value) || refs.invoiceDate.value,
        product: tally.productName.value,
        qty: tally.quantity.value,
        rate: tally.rate.value,
        batch: tally.batchNumber.value,
        lineAmount: tally.lineAmount.value,
        invoiceAmount: tally.invoiceAmount.value || amount.value,
      },
      null,
      2,
    ),
  );
}
