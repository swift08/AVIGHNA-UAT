import fs from "fs";
import path from "path";
import { extractCustomerPoFields } from "../src/lib/coa-ocr";

const dir = "tmp-customer-pos";
const files = fs.readdirSync(dir).filter((f) => f.endsWith(".txt"));
for (const f of files) {
  const text = fs.readFileSync(path.join(dir, f), "utf8");
  const fields = extractCustomerPoFields(text);
  console.log("\n==", f);
  console.log(
    JSON.stringify(
      {
        customer: fields.customerName.value,
        po: fields.poNumber.value,
        date: fields.poDate.value,
        product: fields.productName.value,
        qty: fields.quantity.value,
        rate: fields.rate.value,
      },
      null,
      2,
    ),
  );
}
