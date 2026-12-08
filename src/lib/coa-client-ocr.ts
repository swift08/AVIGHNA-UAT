import {
  emptyCoaExtraction,
  finalizeCoaExtraction,
  heuristicExtractFromText,
  mergeCoaExtractions,
  type CoaExtraction,
} from "./coa-ocr";

function extractionHasSignal(extraction: CoaExtraction) {
  return Boolean(
    extraction.productName.value ||
      extraction.batchNumber.value ||
      extraction.dispatchQuantity.value ||
      extraction.packageCount.value ||
      extraction.qualityParameters.length,
  );
}

function ocrErrorMessage(err: unknown) {
  if (err instanceof Error && err.message.trim()) return err.message;
  if (typeof err === "string" && err.trim()) return err;
  return "Browser OCR failed.";
}

export function isCoaImageFile(file: File) {
  if (file.type && file.type.startsWith("image/")) return true;
  return /\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name || "");
}

export function isPdfFile(file: File) {
  if (file.type === "application/pdf") return true;
  return /\.pdf$/i.test(file.name || "");
}

export function guessCoaMimeType(file: File) {
  if (file.type && file.type !== "application/octet-stream") {
    return file.type === "image/jpg" ? "image/jpeg" : file.type;
  }
  const name = file.name || "";
  if (/\.png$/i.test(name)) return "image/png";
  if (/\.webp$/i.test(name)) return "image/webp";
  if (/\.pdf$/i.test(name)) return "application/pdf";
  if (/\.jpe?g$/i.test(name)) return "image/jpeg";
  return "image/jpeg";
}

type PdfTextItem = {
  str?: string;
  hasEOL?: boolean;
  transform?: number[];
};

/** Rebuild page text with real line breaks from pdf.js item positions. */
function textContentToLines(items: PdfTextItem[]) {
  const lines: string[] = [];
  let current = "";
  let lastY: number | null = null;
  for (const item of items) {
    const str = item.str || "";
    const yRaw = Array.isArray(item.transform) ? item.transform[5] : undefined;
    const y = typeof yRaw === "number" ? yRaw : null;
    if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
      if (current.trim()) lines.push(current.replace(/\s+/g, " ").trim());
      current = "";
    } else if (item.hasEOL && current.trim()) {
      lines.push(current.replace(/\s+/g, " ").trim());
      current = "";
      lastY = y;
      if (str) current = str;
      continue;
    }
    current = current ? `${current}${str ? ` ${str}` : ""}` : str;
    if (y !== null) lastY = y;
  }
  if (current.trim()) lines.push(current.replace(/\s+/g, " ").trim());
  return lines;
}

/**
 * Extract selectable text from a digital PDF in the browser (no server needed).
 * Uses pdfjs with workers disabled so CSP `script-src 'self'` still works.
 * Customer POs: prefer first pages (header + line items); skip long T&C tails.
 */
export async function extractPdfTextInBrowser(file: File): Promise<{
  text: string;
  error?: string;
}> {
  if (!isPdfFile(file)) {
    return { text: "", error: "Not a PDF file." };
  }
  try {
    const data = new Uint8Array(await file.arrayBuffer());
    const pdfjs = await import("pdfjs-dist");
    const loadingTask = pdfjs.getDocument({
      data,
      disableWorker: true,
      isEvalSupported: false,
      useSystemFonts: true,
    } as never);
    const pdf = await loadingTask.promise;
    const pages: string[] = [];
    // First 3 pages cover PO header + lines; later pages are usually T&C.
    const maxPages = Math.min(pdf.numPages, 3);
    for (let i = 1; i <= maxPages; i += 1) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const lines = textContentToLines(content.items as PdfTextItem[]);
      if (lines.length) pages.push(lines.join("\n"));
    }
    const text = pages.join("\n\n").replace(/\n{3,}/g, "\n\n").trim();
    return {
      text,
      ...(text
        ? {}
        : {
            error:
              "This PDF has no selectable text (likely a scan). Upload a clearer photo, or a text PDF.",
          }),
    };
  } catch (err) {
    return {
      text: "",
      error: err instanceof Error ? err.message : "Could not read PDF text in the browser.",
    };
  }
}

/** Downscale + contrast phone photos so document OCR stays readable. */
async function prepareImageForOcr(file: File): Promise<Blob> {
  if (typeof createImageBitmap === "undefined") return file;
  try {
    const bitmap = await createImageBitmap(file);
    // PO photos need more horizontal detail than COA crops.
    const maxW = 2800;
    const scale = bitmap.width > maxW ? maxW / bitmap.width : bitmap.width < 1400 ? 1400 / bitmap.width : 1;
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return file;
    }
    ctx.filter = "grayscale(1) contrast(1.35) brightness(1.05)";
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();

    // Mild threshold to lift black print off wrinkled paper.
    try {
      const img = ctx.getImageData(0, 0, w, h);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const v = d[i]!;
        const t = v > 170 ? 255 : v < 110 ? 0 : v;
        d[i] = d[i + 1] = d[i + 2] = t;
      }
      ctx.putImageData(img, 0, 0);
    } catch {
      // Ignore ImageData failures in restricted contexts.
    }

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/png"),
    );
    return blob || file;
  } catch {
    return file;
  }
}

/**
 * Load worker/core/lang from our own origin.
 * Hosted CSP blocks jsDelivr/tessdata CDN (script-src/connect-src 'self' only).
 */
async function createOcrWorker() {
  const { createWorker, OEM } = await import("tesseract.js");
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  if (!origin) {
    throw new Error("Browser OCR requires a window origin.");
  }

  // Vercel often omits Content-Length on HEAD for large static files — don't require it.
  const langUrl = `${origin}/tessdata/eng.traineddata`;
  const langProbe = await fetch(langUrl, { method: "HEAD" }).catch(() => null);
  let langOk = Boolean(langProbe?.ok);
  if (!langOk) {
    const ranged = await fetch(langUrl, {
      headers: { Range: "bytes=0-0" },
    }).catch(() => null);
    langOk = Boolean(ranged?.ok || ranged?.status === 206);
  }
  if (!langOk) {
    throw new Error(
      "OCR language model missing at /tessdata/eng.traineddata. Redeploy with tessdata included.",
    );
  }

  return createWorker("eng", OEM.LSTM_ONLY, {
    workerPath: `${origin}/tesseract/worker.min.js`,
    // Prefer a real same-origin Worker URL (CSP allows 'self'; blob workers are extra).
    workerBlobURL: false,
    // Directory URL — tesseract picks simd-lstm / lstm builds from here.
    corePath: `${origin}/tesseract`,
    langPath: `${origin}/tessdata`,
    gzip: false,
    cacheMethod: "none",
    logger: () => {},
  });
}

/**
 * Render PDF pages to canvas and OCR them (scanned / image-only PDFs).
 * Runs entirely in the browser — Vercel serverless cannot bundle Poppler/Tesseract.
 */
export async function ocrPdfPagesInBrowser(
  file: File,
  options?: { maxPages?: number },
): Promise<{ text: string; error?: string }> {
  if (!isPdfFile(file)) {
    return { text: "", error: "Not a PDF file." };
  }
  let worker: Awaited<ReturnType<typeof createOcrWorker>> | null = null;
  try {
    const data = new Uint8Array(await file.arrayBuffer());
    const pdfjs = await import("pdfjs-dist");
    const loadingTask = pdfjs.getDocument({
      data,
      disableWorker: true,
      isEvalSupported: false,
      useSystemFonts: true,
    } as never);
    const pdf = await loadingTask.promise;
    const maxPages = Math.min(pdf.numPages, options?.maxPages ?? 3);
    const pageTexts: string[] = [];
    worker = await createOcrWorker();
    await worker.setParameters({
      tessedit_pageseg_mode: "6",
      preserve_interword_spaces: "1",
    });

    for (let i = 1; i <= maxPages; i += 1) {
      const page = await pdf.getPage(i);
      const base = page.getViewport({ scale: 1 });
      // Aim ~1600–2200px wide for readable OCR without huge canvases.
      const scale = Math.min(2.4, Math.max(1.6, 1800 / base.width));
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) continue;
      await page.render({ canvasContext: ctx, viewport, canvas } as never).promise;
      // Mild contrast boost for faded scans
      try {
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const d = img.data;
        for (let p = 0; p < d.length; p += 4) {
          const g = 0.299 * d[p]! + 0.587 * d[p + 1]! + 0.114 * d[p + 2]!;
          const t = g > 185 ? 255 : g < 95 ? 0 : g;
          d[p] = d[p + 1] = d[p + 2] = t;
        }
        ctx.putImageData(img, 0, 0);
      } catch {
        // Ignore ImageData failures
      }
      const candidates = [0, 90, 270, 180];
      let bestText = "";
      let bestScore = -1;
      for (const angle of candidates) {
        const oriented = rotateOcrCanvas(canvas, angle);
        const blob = await new Promise<Blob | null>((resolve) =>
          oriented.toBlob((b) => resolve(b), "image/png"),
        );
        if (!blob) continue;
        const pass = await worker.recognize(blob);
        const text = pass.data.text?.trim() || "";
        const score = scoreInvoiceOcrText(text, pass.data.confidence || 0);
        if (score > bestScore) {
          bestScore = score;
          bestText = text;
        }
        // Most clean scans are upright. Avoid more recognition passes when OCR
        // found the core invoice sections with reasonable confidence.
        if (angle === 0 && score >= 92 && (pass.data.confidence || 0) >= 60) break;
      }
      if (bestText) pageTexts.push(bestText);
    }

    const text = pageTexts.join("\n\n").replace(/\n{3,}/g, "\n\n").trim();
    return {
      text,
      ...(text
        ? {}
        : { error: "OCR found no text on PDF pages. Try a clearer scan or photo." }),
    };
  } catch (err) {
    return {
      text: "",
      error: err instanceof Error ? err.message : "PDF page OCR failed.",
    };
  } finally {
    if (worker) {
      try {
        await worker.terminate();
      } catch {
        // ignore
      }
    }
  }
}

function rotateOcrCanvas(source: HTMLCanvasElement, angle: number) {
  if (angle === 0) return source;
  const sideways = angle === 90 || angle === 270;
  const canvas = document.createElement("canvas");
  canvas.width = sideways ? source.height : source.width;
  canvas.height = sideways ? source.width : source.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return source;
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((angle * Math.PI) / 180);
  ctx.drawImage(source, -source.width / 2, -source.height / 2);
  return canvas;
}

function scoreInvoiceOcrText(text: string, confidence: number) {
  if (!text.trim()) return 0;
  const markers = [
    /\binvoice\b/i,
    /\btax\s*invoice\b/i,
    /\bsupplier\b|\bconsignee\b|\bbill\s*to\b/i,
    /\bgst(?:in)?\b/i,
    /\bqty\b|\bquantity\b/i,
    /\bamount\b|\bvalue\b|\bpayable\b/i,
    /\btotal\b/i,
    /\bdate\b/i,
    /\bhsn\b|\bsac\b/i,
    /\bcgst\b|\bsgst\b|\bigst\b/i,
    /\bp\.?\s*o\.?\b|\border\s*(?:no|number|date)\b/i,
    /\brate\b|\bdescription\b|\bgoods\b/i,
  ];
  const markerCount = markers.filter((marker) => marker.test(text)).length;
  return markerCount * 10 + Math.min(24, text.length / 80) + Math.max(0, confidence) * 0.08;
}

/**
 * Browser-side Tesseract OCR for hosted sites (Vercel serverless cannot run
 * multi-pass Node OCR reliably).
 */
export async function extractCoaInBrowser(file: File): Promise<{
  extraction: CoaExtraction;
  text: string;
  engine: "browser" | "empty";
  error?: string;
}> {
  if (!isCoaImageFile(file)) {
    return {
      extraction: emptyCoaExtraction(),
      text: "",
      engine: "empty",
      error: "Only image COA files can be OCR’d in the browser.",
    };
  }

  const prepared = await prepareImageForOcr(file);
  let worker: Awaited<ReturnType<typeof createOcrWorker>> | null = null;

  try {
    worker = await createOcrWorker();
    // Always run sparse + uniform block passes — Tally POs and COAs need both.
    const texts: string[] = [];
    for (const psm of ["6", "3", "4"] as const) {
      await worker.setParameters({
        tessedit_pageseg_mode: psm,
        preserve_interword_spaces: "1",
      });
      const pass = await worker.recognize(prepared);
      if (pass.data.text?.trim()) texts.push(pass.data.text);
      // Stop early when a PO/COA signal is already strong.
      const joined = texts.join("\n");
      if (
        joined.length > 200 &&
        /(purchase\s*order|reference\s*no|malto\s*dextrin|dextrose|sunmalt|batch|coa|quantity)/i.test(
          joined,
        )
      ) {
        break;
      }
    }

    const corpus = texts.join("\n");
    let extraction = emptyCoaExtraction();
    for (const text of texts) {
      extraction = mergeCoaExtractions(extraction, heuristicExtractFromText(text));
    }
    extraction = mergeCoaExtractions(extraction, heuristicExtractFromText(corpus));
    extraction = finalizeCoaExtraction(extraction, corpus);

    const hasPoSignal =
      /(purchase\s*order|voucher\s*no|reference\s*no|malto\s*dextrin|gi\/?po)/i.test(corpus) ||
      corpus.trim().length > 120;

    if (!extractionHasSignal(extraction) && !hasPoSignal) {
      return {
        extraction: emptyCoaExtraction(),
        text: corpus,
        engine: "empty",
        error: corpus.trim()
          ? "OCR read text but could not map product/batch fields. Fill them manually."
          : "OCR returned no text. Use a clearer, well-lit photo of the full document.",
      };
    }
    return {
      extraction,
      text: corpus,
      engine: corpus.trim() ? "browser" : "empty",
      ...(corpus.trim() ? {} : { error: "OCR returned no text. Use a clearer photo." }),
    };
  } catch (err) {
    const message = ocrErrorMessage(err);
    console.error("COA browser OCR error:", err);
    return {
      extraction: emptyCoaExtraction(),
      text: "",
      engine: "empty",
      error: message,
    };
  } finally {
    if (worker) {
      try {
        await worker.terminate();
      } catch {
        // ignore terminate errors
      }
    }
  }
}
