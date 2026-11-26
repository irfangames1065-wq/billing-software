// Polyfill browser classes required by pdfjs-dist in Node.js / Passenger
if (typeof (globalThis as any).DOMMatrix === "undefined") {
  (globalThis as any).DOMMatrix = class DOMMatrix {};
}
if (typeof (globalThis as any).ImageData === "undefined") {
  (globalThis as any).ImageData = class ImageData {};
}
if (typeof (globalThis as any).Path2D === "undefined") {
  (globalThis as any).Path2D = class Path2D {};
}

import zlib from "zlib";
import fs from "fs";
import path from "path";

// Indian State Codes mapping
export const STATE_NAME_TO_CODE: Record<string, number> = {
  "JAMMU AND KASHMIR": 1,
  "HIMACHAL PRADESH": 2,
  "PUNJAB": 3,
  "CHANDIGARH": 4,
  "UTTARAKHAND": 5,
  "HARYANA": 6,
  "DELHI": 7,
  "RAJASTHAN": 8,
  "UTTAR PRADESH": 9,
  "BIHAR": 10,
  "SIKKIM": 11,
  "ARUNACHAL PRADESH": 12,
  "NAGALAND": 13,
  "MANIPUR": 14,
  "MIZORAM": 15,
  "TRIPURA": 16,
  "MEGHALAYA": 17,
  "ASSAM": 18,
  "WEST BENGAL": 19,
  "JHARKHAND": 20,
  "ODISHA": 21,
  "CHATTISGARH": 22,
  "MADHYA PRADESH": 23,
  "GUJARAT": 24,
  "DAMAN AND DIU": 25,
  "DADRA AND NAGAR HAVELI": 26,
  "MAHARASHTRA": 27,
  "ANDHRA PRADESH": 37,
  "KARNATAKA": 29,
  "GOA": 30,
  "LAKSHADWEEP": 31,
  "KERALA": 32,
  "TAMIL NADU": 33,
  "TAMILNADU": 33,
  "PUDUCHERRY": 34,
  "PONDICHERRY": 34,
  "ANDAMAN AND NICOBAR": 35,
  "TELANGANA": 36,
  "LADAKH": 38,
};

// Clean Indian number strings (handles Indian comma format like 4,01,200.00 or 50,000)
export function parseIndianNumber(str: any): number {
  if (str === null || str === undefined || str === "") return 0;
  if (typeof str === "number") return isNaN(str) ? 0 : str;
  const clean = String(str).replace(/[^\d.-]/g, "");
  const num = parseFloat(clean);
  return isNaN(num) ? 0 : num;
}

// Extract PIN code (6-digit Indian Postal PIN)
export function extractPincode(text: string): string {
  if (!text) return "";
  const match = text.match(/\b([1-9][0-9]{5})\b/);
  return match && match[1] ? match[1] : "";
}

// Extract Vehicle registration number (e.g. TN76BB2799, TN 65 AA 1234, KA01AB1234)
export function extractVehicleNo(text: string): string {
  if (!text) return "";
  const directMatch = text.match(
    /(?:Vehicle\s*No\.?|Vehicle\s*Number|Vechicle\s*No\.?)[\s.:#-]*([A-Za-z0-9\s-]{4,25})/i
  );
  if (directMatch && directMatch[1]) {
    const rawCandidate = directMatch[1].split(/[\r\n\t]/)[0]?.trim() || "";
    const clean = rawCandidate.replace(/[\s-]/g, "").toUpperCase();
    if (
      clean &&
      !/^(SHIPPED|DISPATCH|INVOICE|BILLED|DATE|DATED|REF|EWAY|AMOUNT|TOTAL)$/i.test(
        clean
      )
    ) {
      if (/^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{4}$/.test(clean)) {
        return clean;
      }
      if (clean.length >= 4 && clean.length <= 20) {
        return clean;
      }
    }
  }

  const regex =
    /\b([A-Z]{2}\s*[-]?\s*[0-9]{1,2}\s*[-]?\s*[A-Z]{0,3}\s*[-]?\s*[0-9]{4})\b/gi;
  const matches = Array.from(text.matchAll(regex));
  for (const m of matches) {
    const mStr = m[1] || "";
    const clean = mStr.replace(/[\s-]/g, "").toUpperCase();
    if (/^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{4}$/.test(clean)) {
      return clean;
    }
  }
  return "";
}

// Extract all 15-digit Indian GSTINs
export function extractGstins(text: string): string[] {
  if (!text) return [];
  const regex =
    /\b([0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}[Z]{1}[0-9A-Z]{1})\b/g;
  const matches = text.match(regex) || [];
  return Array.from(new Set(matches.map((g) => g.toUpperCase())));
}

// Extract date from text (DD/MM/YYYY, DD-MM-YYYY, YYYY-MM-DD)
export function extractInvoiceDate(
  text: string
): { dateStr: string; isoDate: string } | null {
  if (!text) return null;
  const patterns = [
    /(?:Dated|Date|Invoice\s*Date)[\s.:#-]*([0-9]{1,2}[\/\-.][0-9]{1,2}[\/\-.][0-9]{2,4})/i,
    /\b(0?[1-9]|[12][0-9]|3[01])[\/\-.](0?[1-9]|1[012])[\/\-.](20\d\d)\b/,
  ];
  for (const pat of patterns) {
    const m = text.match(pat);
    if (m && m[1]) {
      const parts = m[1].split(/[\/\-.]/);
      const p0 = parts[0];
      const p1 = parts[1];
      const p2 = parts[2];
      if (p0 && p1 && p2) {
        let day = p0.padStart(2, "0");
        let month = p1.padStart(2, "0");
        let year = p2;
        if (year.length === 2) year = "20" + year;
        const dateObj = new Date(`${year}-${month}-${day}T00:00:00.000Z`);
        if (!isNaN(dateObj.getTime())) {
          return {
            dateStr: `${day}/${month}/${year}`,
            isoDate: dateObj.toISOString(),
          };
        }
      }
    }
  }

  const isoMatch = text.match(
    /\b(20\d\d)[\/\-.](0?[1-9]|1[012])[\/\-.](0?[1-9]|[12][0-9]|3[01])\b/
  );
  if (isoMatch) {
    const year = isoMatch[1];
    const mStr = isoMatch[2];
    const dStr = isoMatch[3];
    if (year && mStr && dStr) {
      const month = mStr.padStart(2, "0");
      const day = dStr.padStart(2, "0");
      const dateObj = new Date(`${year}-${month}-${day}T00:00:00.000Z`);
      if (!isNaN(dateObj.getTime())) {
        return {
          dateStr: `${day}/${month}/${year}`,
          isoDate: dateObj.toISOString(),
        };
      }
    }
  }
  return null;
}

// Extract Invoice Number
export function extractInvoiceNumber(text: string): string {
  if (!text) return "";
  const patterns = [
    /(?:Invoice\s*No|Inv\s*No|Bill\s*No|Invoice\s*#|Inv\s*#|Doc\s*No|Document\s*No|Tax\s*Invoice\s*No|வரி\s*விலைப்பட்டியல்\s*எண்)[\s.:#-]*([A-Za-z0-9\/-]{2,30})/i,
    /(?:Cash\s*Sale\s*Invoice\s*No)[\s.:#-]*([A-Za-z0-9\/-]{2,30})/i,
    /\b(INV\/[0-9]{4}-[0-9]{2}\/[0-9]+)\b/i,
  ];
  for (const p of patterns) {
    const m = text.match(p);
    if (m && m[1] && m[1].trim().length > 0) {
      const candidate = m[1].trim();
      if (
        !/^(Date|Dated|GSTIN|Name|To|From|Sl|Total|Amount)$/i.test(candidate)
      ) {
        return candidate;
      }
    }
  }
  return "";
}

// Synchronous fallback PDF text extractor
export function extractTextFromPdfBuffer(pdfBuffer: Buffer): string {
  let fullText = "";
  try {
    const str = pdfBuffer.toString("binary");
    const streamRegex = /stream[\r\n]+([\s\S]*?)[\r\n]+endstream/g;
    let match;
    while ((match = streamRegex.exec(str)) !== null) {
      const rawStream = Buffer.from(match[1] || "", "binary");
      let uncompressed: Buffer | null = null;
      try {
        uncompressed = zlib.inflateSync(rawStream);
      } catch {
        try {
          uncompressed = zlib.inflateRawSync(rawStream);
        } catch {
          uncompressed = rawStream;
        }
      }
      if (uncompressed) {
        const content = uncompressed.toString("latin1");
        const textMatches = content.match(/\(([^()]*)\)\s*Tj/g);
        if (textMatches) {
          for (const tm of textMatches) {
            const m = tm.match(/\(([^()]*)\)/);
            if (m && m[1]) fullText += m[1] + " ";
          }
        }
        const tjMatches = content.match(/\[(.*?)\]\s*TJ/g);
        if (tjMatches) {
          for (const arr of tjMatches) {
            const innerStrings = arr.match(/\(([^()]*)\)/g);
            if (innerStrings) {
              for (const is of innerStrings) {
                const s = is.slice(1, -1);
                if (s) fullText += s + " ";
              }
            }
          }
        }
      }
    }
  } catch {
    // ignore
  }
  return fullText
    .replace(/\\([()\\])/g, "$1")
    .replace(/\\r|\\n/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Extract HSN code accurately, prioritizing scrap codes and direct labels over dates
export function extractHsnFromText(text: string): string {
  if (!text) return "";
  const directMatch = text.match(/(?:HSN|SAC)[\s.:#-]*([1-9][0-9]{3,7})\b/i);
  if (directMatch && directMatch[1]) {
    return directMatch[1];
  }
  const scrapMatch = text.match(
    /\b(7204[0-9]{0,4}|7404[0-9]{0,4}|7602[0-9]{0,4}|7802[0-9]{0,4}|7902[0-9]{0,4}|8002[0-9]{0,4}|7201|7202|7203)\b/
  );
  if (scrapMatch && scrapMatch[1]) {
    return scrapMatch[1];
  }
  const genericMatches = Array.from(text.matchAll(/\b([1-9][0-9]{3,7})\b/g));
  for (const m of genericMatches) {
    const val = m[1];
    if (val) {
      const num = parseInt(val, 10);
      if (num >= 2020 && num <= 2035) continue; // skip year
      if (val.length === 6 && /^[1-8][0-9]{5}$/.test(val)) continue; // skip pincode
      return val;
    }
  }
  return "";
}

// Table-aware extractor for structured PDF items
function parseTableRows(
  items: any[] | undefined,
  rawText: string,
  isInterState: boolean
): any[] {
  if (items && items.length > 0) {
    const linesMap: Record<number, any[]> = {};
    for (const it of items) {
      if (!it.str || !it.str.trim()) continue;
      const yBucket = Math.round(it.y / 4) * 4;
      if (!linesMap[yBucket]) linesMap[yBucket] = [];
      linesMap[yBucket].push(it);
    }
    const sortedYs = Object.keys(linesMap)
      .map(Number)
      .sort((a, b) => b - a);

    let headerY = -1;
    let totalsY = -1;
    for (const y of sortedYs) {
      const lineTokens = linesMap[y];
      if (!lineTokens) continue;
      const lineStr = lineTokens.map((t) => t.str).join(" ");
      if (
        /(?:Item\s*Description|HSN|Qty|Rate|Amount\s*\(Rs\)|Sl\.No)/i.test(
          lineStr
        ) &&
        headerY === -1
      ) {
        headerY = y;
        continue;
      }
      if (headerY !== -1 && totalsY === -1) {
        if (
          /(?:Taxable\s*Value|Sub\s*Total|Tax\s*Total|Grand\s*Total|CGST\s*:|SGST\s*:|IGST\s*:)/i.test(
            lineStr
          )
        ) {
          totalsY = y;
          break;
        }
      }
    }

    const itemRows: any[] = [];
    if (headerY !== -1) {
      for (const y of sortedYs) {
        if (y < headerY && (totalsY === -1 || y > totalsY)) {
          const lineTokens = linesMap[y];
          if (!lineTokens) continue;
          const rowTokens = [...lineTokens].sort((a, b) => a.x - b.x);
          const rowText = rowTokens.map((t) => t.str).join(" ");

          let hsn = extractHsnFromText(rowText) || "7204";

          let uom = "KGS";
          const uomMatch = rowText.match(
            /\b(KG|KGS|MT|MTS|TON|TONS|NOS|PCS|BAG|BOX|LTR|MTR|QTL)\b/i
          );
          if (uomMatch && uomMatch[1]) {
            uom = uomMatch[1]
              .toUpperCase()
              .replace("KG", "KGS")
              .replace("TON", "MTS");
          }

          let gstRate = 18;
          const rateMatch =
            rowText.match(/\b(0|5|12|18|28)\s*%/i) ||
            rowText.match(/\b(KG|KGS|NOS|PCS|MTS|TON)\s+(0|5|12|18|28)\b/i);
          if (rateMatch) {
            const rStr = rateMatch[2] || rateMatch[1];
            if (rStr) gstRate = parseInt(rStr, 10);
          } else if (
            /(?:Rate\s*CGST|Rate\s*SGST|CGST|SGST)[\s\S]{0,40}0%/i.test(
              rawText
            ) ||
            /\b0\.00\s+0%\s+0\.00\b/i.test(rawText)
          ) {
            gstRate = 0;
          }

          const numbers: any[] = [];
          for (const tok of rowTokens) {
            const cleanStr = tok.str.replace(/(\d+\.\d{2})(?=\d)/g, "$1 ");
            const matches = Array.from(
              cleanStr.matchAll(/\b([0-9]+(?:\.[0-9]+)?)\b/g)
            );
            for (const m of matches as any[]) {
              if (m && m[1]) {
                const val = parseFloat(m[1]);
                if (!isNaN(val)) {
                  numbers.push({ val, raw: m[1], x: tok.x });
                }
              }
            }
          }

          const candidates = numbers.filter(
            (n) => n.raw !== hsn && n.val !== gstRate
          );
          let bestQty = 0;
          let bestRate = 0;
          let bestAmount = 0;
          let foundMatch = false;

          for (let i = 0; i < candidates.length; i++) {
            for (let j = 0; j < candidates.length; j++) {
              if (i === j) continue;
              const candI = candidates[i];
              const candJ = candidates[j];
              if (!candI || !candJ) continue;
              const q = candI.val;
              const r = candJ.val;
              if (q <= 0 || r <= 0) continue;
              const expectedAmt = q * r;
              const amtCandidate = candidates.find(
                (c, idx) =>
                  idx !== i && idx !== j && Math.abs(c.val - expectedAmt) < 0.1
              );
              if (amtCandidate) {
                bestQty = q;
                bestRate = r;
                bestAmount = amtCandidate.val;
                foundMatch = true;
                break;
              }
            }
            if (foundMatch) break;
          }

          if (!foundMatch && candidates.length >= 2) {
            const sortedByX = [...candidates].sort((a, b) => b.x - a.x);
            const c0 = sortedByX[0];
            const c1 = sortedByX[1];
            if (c0) bestAmount = c0.val;
            if (c1) bestRate = c1.val;
            bestQty =
              bestRate > 0 ? Math.round((bestAmount / bestRate) * 100) / 100 : 1;
          }

          let desc = rowText
            .replace(new RegExp(`\\b${hsn}\\b`, "g"), "")
            .replace(/\b(KG|KGS|MT|MTS|TON|TONS|NOS|PCS)\b/gi, "")
            .replace(/^\s*\d+\s+/, "");
          if (bestAmount > 0)
            desc = desc.replace(new RegExp(bestAmount.toFixed(2), "g"), "");
          if (bestRate > 0)
            desc = desc.replace(new RegExp(bestRate.toFixed(2), "g"), "");
          if (bestQty > 0)
            desc = desc.replace(new RegExp(String(bestQty), "g"), "");
          desc = desc
            .replace(/[0-9]+(?:\.[0-9]+)?/g, "")
            .replace(/[%()]/g, "")
            .trim();

          if (bestQty > 0 || bestAmount > 0) {
            const cgstRate = isInterState ? 0 : gstRate / 2;
            const sgstRate = isInterState ? 0 : gstRate / 2;
            const igstRate = isInterState ? gstRate : 0;
            const taxAmt = bestAmount * (gstRate / 100);
            itemRows.push({
              itemNo: itemRows.length + 1,
              productName: desc || "Goods",
              productDesc: desc || "Goods",
              hsnCode: hsn || "7204",
              quantity: bestQty,
              qtyUnit: uom,
              unitPrice: bestRate,
              taxableAmount: bestAmount || bestQty * bestRate,
              gstRate,
              cgstRate,
              sgstRate,
              igstRate,
              cessRate: 0,
              totalAmount: Math.round((bestAmount + taxAmt) * 100) / 100,
            });
          }
        }
      }
    }

    if (itemRows.length > 0) {
      return itemRows;
    }
  }

  // Fallback to line-by-line parsing
  const lines = rawText.split("\n");
  const fallbackItems: any[] = [];
  for (const rawLine of lines) {
    const line = rawLine.replace(/(\d+\.\d{2})(?=\d)/g, "$1 ");
    const hsn = extractHsnFromText(line) || "7204";
    const uomMatch = line.match(
      /\b(KG|KGS|MT|MTS|TON|TONS|NOS|PCS|BAG|BOX|LTR|MTR|QTL)\b/i
    );
    if (!uomMatch || !uomMatch[1]) continue;
    const uom = uomMatch[1]
      .toUpperCase()
      .replace("KG", "KGS")
      .replace("TON", "MTS");

    let gstRate = 18;
    const gstMatch =
      line.match(/\b(0|5|12|18|28)\s*%/i) ||
      line.match(new RegExp(`${uomMatch[1]}\\s+(0|5|12|18|28)\\b`, "i"));
    if (gstMatch && gstMatch[1]) {
      gstRate = parseInt(gstMatch[1], 10);
    } else if (
      /(?:Rate\s*CGST|Rate\s*SGST|CGST|SGST)[\s\S]{0,40}0%/i.test(rawText) ||
      /\b0\.00\s+0%\s+0\.00\b/i.test(rawText)
    ) {
      gstRate = 0;
    }

    const numbers = Array.from(line.matchAll(/\b([0-9]+(?:\.[0-9]+)?)\b/g))
      .map((m) => (m && m[1] ? parseFloat(m[1]) : NaN))
      .filter((n) => !isNaN(n) && n > 0 && String(n) !== hsn && n !== gstRate);

    let bestQty = 0;
    let bestRate = 0;
    let bestAmount = 0;
    let found = false;

    for (let i = 0; i < numbers.length; i++) {
      for (let j = 0; j < numbers.length; j++) {
        if (i === j) continue;
        const q = numbers[i];
        const r = numbers[j];
        if (q === undefined || r === undefined) continue;
        const expected = q * r;
        const matchAmt = numbers.find(
          (n, idx) => idx !== i && idx !== j && Math.abs(n - expected) < 0.1
        );
        if (matchAmt !== undefined) {
          bestQty = q;
          bestRate = r;
          bestAmount = matchAmt;
          found = true;
          break;
        }
      }
      if (found) break;
    }

    if (!found && numbers.length >= 2) {
      const sorted = [...numbers].sort((a, b) => b - a);
      const s0 = sorted[0];
      const s1 = sorted[1];
      if (s0 !== undefined) bestAmount = s0;
      if (s1 !== undefined) bestRate = s1;
      bestQty =
        bestRate > 0 ? Math.round((bestAmount / bestRate) * 100) / 100 : 1;
    }

    let desc = line
      .replace(new RegExp(`\\b${hsn}\\b`, "g"), "")
      .replace(new RegExp(`\\b${uomMatch[1]}\\b`, "gi"), "")
      .replace(new RegExp(`\\b${gstRate}\\s*%?`, "g"), "")
      .replace(/^\s*\d+\s+/, "");
    if (bestAmount > 0)
      desc = desc.replace(new RegExp(bestAmount.toFixed(2), "g"), "");
    if (bestRate > 0)
      desc = desc.replace(new RegExp(bestRate.toFixed(2), "g"), "");
    if (bestQty > 0) desc = desc.replace(new RegExp(String(bestQty), "g"), "");
    desc = desc
      .replace(/[0-9]+(?:\.[0-9]+)?/g, "")
      .replace(/[%()]/g, "")
      .trim();

    const cgstRate = isInterState ? 0 : gstRate / 2;
    const sgstRate = isInterState ? 0 : gstRate / 2;
    const igstRate = isInterState ? gstRate : 0;
    const taxAmt = bestAmount * (gstRate / 100);

    if (bestQty > 0 || bestAmount > 0) {
      fallbackItems.push({
        itemNo: fallbackItems.length + 1,
        productName: desc || "Goods",
        productDesc: desc || "Goods",
        hsnCode: hsn || "7204",
        quantity: bestQty,
        qtyUnit: uom,
        unitPrice: bestRate,
        taxableAmount: bestAmount,
        gstRate,
        cgstRate,
        sgstRate,
        igstRate,
        cessRate: 0,
        totalAmount: Math.round((bestAmount + taxAmt) * 100) / 100,
      });
    }
  }
  return fallbackItems;
}

// Master parsing engine for text and position items
export function parseInvoiceContent(
  text: string,
  defaultSupplier?: any,
  attachmentUrl?: string | null,
  positionItems?: any[]
) {
  const confidence: Record<string, string> = {};
  const ambiguousFields: string[] = [];
  const warnings: string[] = [];

  // 1. Invoice Number
  const docNo = extractInvoiceNumber(text);
  if (docNo) {
    confidence.docNo = "high";
  } else {
    confidence.docNo = "missing";
    ambiguousFields.push("docNo");
    warnings.push(
      "Invoice number could not be detected automatically. Please verify or enter."
    );
  }

  // 2. Invoice Date
  const dateResult = extractInvoiceDate(text);
  const docDate = dateResult ? dateResult.isoDate : "";
  if (dateResult) {
    confidence.docDate = "high";
  } else {
    confidence.docDate = "missing";
    ambiguousFields.push("docDate");
    warnings.push(
      "Invoice date not found in document text. Please enter the invoice date."
    );
  }

  // 3. GSTINs & Parties
  const gstins = extractGstins(text);
  let fromGstin = "";
  let toGstin = "URP";
  let toTrdName = "";
  let toAddr1 = "";
  let toPincode = "";

  const billedToMatch = text.match(
    /(?:Billed\s*To|Bill\s*To|Buyer|Customer|Consignee|பெறுநர்|வாடிக்கையாளர்)[\s.:-]*([\s\S]*?)(?:Invoice\s*No|Dated|Vehicle|Shipped\s*To|Dispatch\s*From|Sl\.No)/i
  );
  const billedToText = billedToMatch ? billedToMatch[1] || "" : "";
  const billedGstins = extractGstins(billedToText);

  if (billedGstins.length > 0) {
    toGstin = billedGstins[0] || "";
    const otherGstin = gstins.find((g) => g !== toGstin);
    fromGstin = otherGstin || defaultSupplier?.gstin || "";
    confidence.toGstin = "high";
    confidence.fromGstin = fromGstin ? "high" : "medium";
  } else if (gstins.length > 0) {
    fromGstin = gstins[0] || "";
    toGstin = "URP";
    confidence.fromGstin = "high";
    confidence.toGstin = "medium";
  } else {
    fromGstin = defaultSupplier?.gstin || "";
    toGstin = "URP";
    confidence.fromGstin = fromGstin ? "medium" : "missing";
    confidence.toGstin = "medium";
    warnings.push(
      "No GSTIN detected in document text. Defaulted to business profile or URP."
    );
  }

  const fromStateCode =
    fromGstin && fromGstin.length >= 2
      ? parseInt(fromGstin.slice(0, 2), 10) || 33
      : 33;
  const toStateCode =
    toGstin && toGstin !== "URP" && toGstin.length >= 2
      ? parseInt(toGstin.slice(0, 2), 10) || 33
      : fromStateCode;
  const isInterState = fromStateCode !== toStateCode;

  let fromTrdName = "";
  let fromAddr1 = "";
  let fromPincode = "";

  const dispatchMatch = text.match(
    /Dispatch\s*From\s*[:\-]?\s*([^\r\n]+)(?:[\r\n]+([^\r\n]+))?/i
  );
  if (dispatchMatch && dispatchMatch[1]) {
    const rawDispatchName = dispatchMatch[1].trim();
    if (
      rawDispatchName.length >= 3 &&
      !/^(Sl\.No|Item|Invoice|Date|Phone|GST)/i.test(rawDispatchName)
    ) {
      fromTrdName = rawDispatchName;
    }
    if (dispatchMatch[2]) {
      fromAddr1 = dispatchMatch[2].trim();
      fromPincode = extractPincode(fromAddr1);
    }
  }

  if (!fromTrdName) {
    const topText =
      text.split(/(?:Billed\s*To|Invoice\s*No|Dated|Sl\.No)/i)[0] || "";
    const topSupplierMatch = topText.match(
      /(?:PANTHANATHAMMAL SCRAP|[A-Z0-9\s.,&-]{4,40}(?:SCRAP|STEEL|TRADERS|ENTERPRISES|INDUSTRIES))/i
    );
    if (topSupplierMatch) {
      fromTrdName = topSupplierMatch[0].trim();
    }
  }
  if (!fromTrdName && defaultSupplier?.name) {
    fromTrdName = defaultSupplier.name;
  }
  if (!fromAddr1 && defaultSupplier?.address) {
    fromAddr1 = defaultSupplier.address;
  }
  if (!fromPincode) {
    fromPincode = String(
      defaultSupplier?.pincode ||
        extractPincode(fromAddr1) ||
        extractPincode(text) ||
        "623504"
    );
  }
  confidence.fromTrdName = fromTrdName ? "high" : "medium";
  confidence.fromPincode = fromPincode ? "high" : "low";

  if (billedToMatch && billedToMatch[1]) {
    const rawLines = billedToMatch[1]
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (rawLines.length > 0 && rawLines[0]) {
      const fullHeader = rawLines[0].replace(/GST\s*:.*$/i, "").trim();
      const splitMatch = fullHeader.match(
        /^(.*?)(?=(?:No\s*[0-9]|D\.?No|Plot|Flat|[0-9]+[\/-][0-9]+))/i
      );
      if (splitMatch && splitMatch[1]) {
        toTrdName = splitMatch[1].trim();
        const remainder = fullHeader.slice(splitMatch[1].length).trim();
        toAddr1 = [remainder, ...rawLines.slice(1)]
          .join(", ")
          .replace(/GST\s*:.*$/i, "")
          .trim();
      } else {
        toTrdName = fullHeader;
        toAddr1 = rawLines
          .slice(1)
          .join(", ")
          .replace(/GST\s*:.*$/i, "")
          .trim();
      }
      toPincode = extractPincode(billedToMatch[1]);
    }
  }
  if (!toTrdName) {
    toTrdName = "";
    confidence.toTrdName = "missing";
    ambiguousFields.push("toTrdName");
    warnings.push(
      "Buyer trade name could not be identified automatically. Please enter."
    );
  } else {
    confidence.toTrdName = "high";
  }

  if (!toPincode) {
    const pinMatches = text.match(/\b([1-9][0-9]{5})\b/g);
    if (pinMatches && pinMatches.length > 1 && pinMatches[1]) {
      toPincode = pinMatches[1];
      confidence.toPincode = "medium";
    } else {
      toPincode = fromPincode;
      confidence.toPincode = "low";
      ambiguousFields.push("toPincode");
    }
  } else {
    confidence.toPincode = "high";
  }

  // 4. Line Items
  const itemList = parseTableRows(positionItems, text, isInterState);
  if (itemList.length > 0) {
    confidence.itemList = "high";
  } else {
    confidence.itemList = "missing";
    ambiguousFields.push("itemList");
    warnings.push(
      "No line items could be extracted automatically. Please enter items."
    );
  }

  // 5. Totals & Tax Calculations
  const subTotalMatch = text.match(
    /(?:Sub\s*Total|Taxable\s*Amount|Taxable\s*Value)[\s.:]*([0-9,]+(?:\.[0-9]{2})?)/i
  );
  const statedSubTotal = subTotalMatch
    ? parseIndianNumber(subTotalMatch[1])
    : 0;

  const cgstMatch = text.match(/CGST\s*:\s*([0-9,]+(?:\.[0-9]{2})?)/i);
  const statedCgst = cgstMatch ? parseIndianNumber(cgstMatch[1]) : null;

  const sgstMatch = text.match(/SGST\s*:\s*([0-9,]+(?:\.[0-9]{2})?)/i);
  const statedSgst = sgstMatch ? parseIndianNumber(sgstMatch[1]) : null;

  const igstMatch = text.match(/IGST\s*:\s*([0-9,]+(?:\.[0-9]{2})?)/i);
  const statedIgst = igstMatch ? parseIndianNumber(igstMatch[1]) : null;

  const grandTotalMatch = text.match(
    /(?:Grand\s*Total|Invoice\s*Total|Total\s*Invoice\s*Value|Net\s*Amount)[\s.:\t]*([0-9,]+(?:\.[0-9]{2})?)/i
  );
  const statedGrandTotal = grandTotalMatch
    ? parseIndianNumber(grandTotalMatch[1])
    : 0;

  const roundOffMatch = text.match(
    /Round\s*Off[\s.:]*([+-]?[0-9,]+(?:\.[0-9]{2})?)/i
  );
  const roundOff = roundOffMatch ? parseIndianNumber(roundOffMatch[1]) : 0;

  const itemTaxableSum = itemList.reduce((acc, i) => acc + i.taxableAmount, 0);
  const totalValue = statedSubTotal > 0 ? statedSubTotal : itemTaxableSum;

  let cgstValue =
    statedCgst !== null
      ? statedCgst
      : isInterState
      ? 0
      : itemList.reduce((acc, i) => acc + i.taxableAmount * (i.cgstRate / 100), 0);
  let sgstValue =
    statedSgst !== null
      ? statedSgst
      : isInterState
      ? 0
      : itemList.reduce((acc, i) => acc + i.taxableAmount * (i.sgstRate / 100), 0);
  let igstValue =
    statedIgst !== null
      ? statedIgst
      : isInterState
      ? itemList.reduce((acc, i) => acc + i.taxableAmount * (i.igstRate / 100), 0)
      : 0;

  cgstValue = Math.round(cgstValue * 100) / 100;
  sgstValue = Math.round(sgstValue * 100) / 100;
  igstValue = Math.round(igstValue * 100) / 100;

  const calculatedTotal =
    Math.round((totalValue + cgstValue + sgstValue + igstValue + roundOff) * 100) /
    100;
  const totInvValue = statedGrandTotal > 0 ? statedGrandTotal : calculatedTotal;

  const discrepancy = Math.abs(calculatedTotal - totInvValue);
  const isReconciled = discrepancy < 1.0 && totInvValue > 0;

  if (isReconciled) {
    confidence.totalValue = "high";
    confidence.totInvValue = "high";
  } else if (totInvValue > 0) {
    confidence.totalValue = "medium";
    confidence.totInvValue = "medium";
    warnings.push(
      `Invoice total does not perfectly reconcile: Taxable (₹${totalValue.toFixed(
        2
      )}) + Taxes (₹${(cgstValue + sgstValue + igstValue).toFixed(
        2
      )}) differs from Grand Total (₹${totInvValue.toFixed(
        2
      )}) by ₹${discrepancy.toFixed(
        2
      )}. Please verify before generating E-Way Bill.`
    );
  } else {
    confidence.totalValue = "missing";
    confidence.totInvValue = "missing";
    ambiguousFields.push("totalValue", "totInvValue");
    warnings.push(
      "Invoice total amounts could not be detected. Please verify amounts."
    );
  }

  // 6. Transport / Vehicle
  const vehicleNo = extractVehicleNo(text);
  if (vehicleNo) {
    const isStdVehicle =
      /^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{4}$/.test(vehicleNo);
    confidence.vehicleNo = isStdVehicle ? "high" : "medium";
  } else {
    confidence.vehicleNo = "missing";
    ambiguousFields.push("vehicleNo");
    warnings.push(
      "Vehicle number not detected or invalid. Please verify or enter."
    );
  }

  return {
    success: true,
    extractedData: {
      docNo: docNo || "",
      docDate: docDate,
      docType: "INV",
      supplyType: "O",
      subSupplyType: "1",
      transactionType: 1,
      fromGstin,
      fromTrdName: fromTrdName || "Supplier",
      fromAddr1,
      fromAddr2: "",
      fromPlace: "Ramanathapuram",
      fromPincode,
      fromStateCode,
      actFromStateCode: fromStateCode,
      toGstin,
      toTrdName: toTrdName || "Customer",
      toAddr1,
      toAddr2: "",
      toPlace: "Destination",
      toPincode,
      toStateCode,
      actToStateCode: toStateCode,
      totalValue,
      cgstValue,
      sgstValue,
      igstValue,
      cessValue: 0,
      otherValue: roundOff,
      totInvValue,
      transporterId: "",
      transporterName: "",
      transDistance: 50,
      vehicleNo: vehicleNo || "",
      transMode: "1",
      vehicleType: "R",
      transDocNo: "",
      transDocDate: "",
      itemList,
    },
    confidence,
    ambiguousFields,
    warnings,
    validation: {
      isReconciled,
      calculatedTotal,
      statedTotal: totInvValue,
      discrepancy,
    },
    rawText: text.slice(0, 1500),
    attachmentUrl,
  };
}

// Safely resolve Tesseract worker script and language paths without requiring internet
export function resolveTesseractPaths(): {
  workerPath?: string;
  langPath?: string;
} {
  let workerPath: string | undefined = undefined;
  let langPath: string | undefined = undefined;

  try {
    const resolved = require.resolve(
      "tesseract.js/src/worker-script/node/index.js"
    );
    if (resolved && fs.existsSync(resolved)) {
      workerPath = resolved;
    }
  } catch {
    // ignore
  }

  if (!workerPath) {
    const candidateWorkerPaths = [
      path.join(
        process.cwd(),
        "node_modules",
        "tesseract.js",
        "src",
        "worker-script",
        "node",
        "index.js"
      ),
      path.join(
        __dirname,
        "..",
        "..",
        "..",
        "node_modules",
        "tesseract.js",
        "src",
        "worker-script",
        "node",
        "index.js"
      ),
      path.join(
        __dirname,
        "..",
        "..",
        "node_modules",
        "tesseract.js",
        "src",
        "worker-script",
        "node",
        "index.js"
      ),
      path.join(__dirname, "worker-script", "node", "index.js"),
      path.join(process.cwd(), "worker-script", "node", "index.js"),
    ];
    workerPath = candidateWorkerPaths.find((p) => fs.existsSync(p));
  }

  const candidateLangDirs = [
    process.cwd(),
    path.resolve(__dirname, "..", "..", ".."),
    path.resolve(__dirname, "..", ".."),
    path.resolve(__dirname),
    path.join(process.cwd(), "public"),
    path.join(__dirname, "tesseract-assets"),
  ];
  langPath = candidateLangDirs.find((d) =>
    fs.existsSync(path.join(d, "eng.traineddata"))
  );

  const assets: { workerPath?: string; langPath?: string } = {};
  if (workerPath) assets.workerPath = workerPath;
  if (langPath) assets.langPath = langPath;
  return assets;
}

// Crash-proof safe OCR runner for image buffers
export async function runOcrSafe(
  imageBuffer: Buffer,
  timeoutMs = 25000
): Promise<string> {
  if (!imageBuffer || imageBuffer.length < 16) {
    return "";
  }
  let worker: any = null;
  let timeoutTimer: any = null;

  try {
    const tesseractMod: any = await (Function('return import("tesseract.js")')() as any).catch(() => null);
    if (!tesseractMod) return "";
    const createWorkerFn =
      tesseractMod.createWorker || tesseractMod.default?.createWorker;
    if (typeof createWorkerFn !== "function") {
      return "";
    }

    const { workerPath, langPath } = resolveTesseractPaths();
    const options: any = {
      errorHandler: (err: any) => {
        console.warn(
          "[OCR Worker Error Handled safely]:",
          err?.message || err
        );
      },
    };
    if (workerPath) options.workerPath = workerPath;
    if (langPath) options.langPath = langPath;

    worker = await createWorkerFn("eng", 1, options);
    const ocrPromise = worker
      .recognize(imageBuffer)
      .then((res: any) => res?.data?.text || "");
    const timeoutPromise = new Promise<string>((_, reject) => {
      timeoutTimer = setTimeout(() => {
        reject(new Error(`OCR recognition timed out after ${timeoutMs}ms`));
      }, timeoutMs);
    });

    const text = await Promise.race([ocrPromise, timeoutPromise]);
    return text || "";
  } catch (err: any) {
    console.warn("[OCR Safety Catch]:", err?.message || err);
    return "";
  } finally {
    if (timeoutTimer) {
      clearTimeout(timeoutTimer);
    }
    if (worker) {
      try {
        await worker.terminate();
      } catch {
        // Safe ignore
      }
    }
  }
}

// Master Async Extraction Pipeline from Buffer
export async function extractInvoiceFromFile(
  buffer: Buffer,
  ext: string,
  defaultSupplier: any,
  attachmentUrl?: string | null
): Promise<any> {
  const cleanExt = (ext || "").toLowerCase();
  if (!buffer || buffer.length === 0) {
    return parseInvoiceContent("", defaultSupplier, attachmentUrl);
  }

  if (cleanExt === ".pdf") {
    let rawText = "";
    let positionItems: any[] = [];
    let pdfParsedSuccessfully = false;

    try {
      let pdfParseMod: any = null;
      try {
        if (typeof require !== "undefined") {
          pdfParseMod = require("pdf-parse");
        }
      } catch {}

      if (!pdfParseMod) {
        try {
          pdfParseMod = await (Function('return import("pdf-parse")')() as any).catch(() => null);
        } catch {}
      }

      const PDFParseClass =
        pdfParseMod?.PDFParse ||
        pdfParseMod?.default?.PDFParse ||
        pdfParseMod?.default ||
        pdfParseMod;

      if (PDFParseClass) {
        const parser = new PDFParseClass({ data: buffer });
        const textResult = await parser.getText().catch(() => ({ text: "" }));
        rawText = (textResult && textResult.text) || "";

        if (rawText.trim().length >= 30) {
          pdfParsedSuccessfully = true;
          try {
            const doc = await parser.load();
            const numPages = doc?.numPages || 1;
            for (let p = 1; p <= numPages; p++) {
              const page = await doc.getPage(p);
              const tc = await page.getTextContent();
              for (const it of tc.items) {
                if (it.str && it.str.trim()) {
                  positionItems.push({
                    str: it.str.trim(),
                    x: Math.round(it.transform[4]),
                    y: Math.round(it.transform[5]),
                    width: Math.round(it.width),
                    height: Math.round(it.height),
                    page: p,
                  });
                }
              }
            }
          } catch {
            // fallback
          }
        } else {
          try {
            await parser.load();
            const imgRes = await parser.getImage({ page: 1 });
            const firstImg = imgRes?.pages?.[0]?.images?.[0];
            if (firstImg && firstImg.data) {
              const imgBuf = Buffer.isBuffer(firstImg.data)
                ? firstImg.data
                : Buffer.from(firstImg.data);
              if (imgBuf.length > 100) {
                const ocrText = await runOcrSafe(imgBuf);
                if (ocrText.trim().length >= 15) {
                  return parseInvoiceContent(
                    ocrText,
                    defaultSupplier,
                    attachmentUrl
                  );
                }
              }
            }
          } catch {
            // ignore
          }
        }
      }
    } catch {
      // PDFParse failed or threw, fall back to native stream extractor
    }

    if (pdfParsedSuccessfully && rawText.trim().length >= 30) {
      return parseInvoiceContent(
        rawText,
        defaultSupplier,
        attachmentUrl,
        positionItems
      );
    }

    try {
      const nativePdfText = extractTextFromPdfBuffer(buffer);
      if (nativePdfText.trim().length >= 30) {
        return parseInvoiceContent(
          nativePdfText,
          defaultSupplier,
          attachmentUrl
        );
      }
    } catch {
      // Ignore
    }

    return parseInvoiceContent(rawText || "", defaultSupplier, attachmentUrl);
  }

  if ([".jpg", ".jpeg", ".png"].includes(cleanExt)) {
    const ocrText = await runOcrSafe(buffer);
    return parseInvoiceContent(ocrText, defaultSupplier, attachmentUrl);
  }

  return parseInvoiceContent("", defaultSupplier, attachmentUrl);
}
