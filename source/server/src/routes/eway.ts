import type { FastifyPluginAsync } from "fastify";
import { db } from "../db/connection.js";
import { ewayBills, ewayBillLogs, bills, billItems, taxDetails, parties, settings, partyLedgers, payments } from "../db/schema.js";
import { eq, desc, asc, and, or, like, sql, inArray } from "drizzle-orm";
import { v4 as uuidv4 } from "uuid";
import { requireDeletePassword } from "../plugins/auth.js";
import path from "path";
import fs from "fs";
import { parseInvoiceContent, extractTextFromPdfBuffer, extractInvoiceFromFile } from "../lib/invoiceExtractor.js";
import { EwayGspService } from "../lib/ewayGspService.js";

// Helpers
function extractPincode(addr?: string | null): number | null {
  if (!addr) return null;
  const match = addr.match(/\b([1-9][0-9]{5})\b/);
  const pinStr = match?.[1];
  return pinStr ? parseInt(pinStr, 10) : null;
}

function getStateCodeFromGstin(gstin?: string | null): number | null {
  if (!gstin) return null;
  const clean = gstin.trim();
  if (clean.length < 2) return null;
  const code = parseInt(clean.substring(0, 2), 10);
  return isNaN(code) ? null : code;
}

function cleanDecimal(val: any, fallback = "0.00"): string {
  if (val === null || val === undefined || val === "") return fallback;
  if (typeof val === "number") return isNaN(val) ? fallback : val.toFixed(2);
  const str = String(val).replace(/[^0-9.-]/g, "").trim();
  if (!str) return fallback;
  const num = parseFloat(str);
  return isNaN(num) ? fallback : num.toFixed(2);
}

function cleanInt(val: any, fallback: number | null = null): number | null {
  if (val === null || val === undefined || val === "") return fallback;
  if (typeof val === "number") return isNaN(val) ? fallback : Math.round(val);
  const str = String(val).replace(/[^0-9-]/g, "").trim();
  if (!str) return fallback;
  const num = parseInt(str, 10);
  return isNaN(num) ? fallback : num;
}

function cleanString(val: any, maxLen: number, fallback = ""): string {
  if (val === null || val === undefined) return fallback;
  return String(val).trim().slice(0, maxLen);
}

function safeDate(val: any): Date {
  if (!val) return new Date();
  if (val instanceof Date && !isNaN(val.getTime())) return val;
  if (typeof val === "string") {
    const dmy = val.trim().match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (dmy && dmy[1] && dmy[2] && dmy[3]) {
      const d = parseInt(dmy[1], 10);
      const m = parseInt(dmy[2], 10) - 1;
      const y = parseInt(dmy[3], 10);
      const dateObj = new Date(y, m, d);
      if (!isNaN(dateObj.getTime())) return dateObj;
    }
    const parsed = new Date(val);
    if (!isNaN(parsed.getTime())) return parsed;
  }
  if (typeof val === "number") {
    const parsed = new Date(val);
    if (!isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

function safeOptionalDate(val: any): Date | null {
  if (!val) return null;
  if (val instanceof Date && !isNaN(val.getTime())) return val;
  if (typeof val === "string") {
    const dmy = val.trim().match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (dmy && dmy[1] && dmy[2] && dmy[3]) {
      const d = parseInt(dmy[1], 10);
      const m = parseInt(dmy[2], 10) - 1;
      const y = parseInt(dmy[3], 10);
      const dateObj = new Date(y, m, d);
      if (!isNaN(dateObj.getTime())) return dateObj;
    }
    const parsed = new Date(val);
    if (!isNaN(parsed.getTime())) return parsed;
  }
  if (typeof val === "number") {
    const parsed = new Date(val);
    if (!isNaN(parsed.getTime())) return parsed;
  }
  return null;
}

function normalizeUnit(unit?: string | null): string {
  if (!unit) return "KGS";
  const u = unit.trim().toUpperCase();
  if (u === "KG" || u === "KGS" || u === "KILOGRAM" || u === "KILOGRAMS") return "KGS";
  if (u === "NOS" || u === "NUMBERS" || u === "NO") return "NOS";
  if (u === "PCS" || u === "PIECES" || u === "PIECE") return "PCS";
  if (u === "BAG" || u === "BAGS") return "BAG";
  if (u === "BOX" || u === "BOXES") return "BOX";
  if (u === "TON" || u === "TONS" || u === "TONNE" || u === "MTS") return "MTS";
  if (u === "MTR" || u === "METERS" || u === "METRE") return "MTR";
  if (u === "LTR" || u === "LITRE" || u === "LITRES") return "LTR";
  if (u === "QTL" || u === "QUINTAL") return "QTL";
  if (u === "SET" || u === "SETS") return "SET";
  if (u === "ROL" || u === "ROLLS") return "ROL";
  if (u === "SQF" || u === "SQFT") return "SQF";
  if (u === "SQM") return "SQM";
  return u.length <= 5 ? u : "OTH";
}

export const ewayRoutes: FastifyPluginAsync = async (fastify, opts) => {
  // GSP 1. GET /gsp/status - Check authorized GSP / NIC gateway status
  fastify.get("/gsp/status", async (request, reply) => {
    return EwayGspService.getStatus();
  });

  // GSP 2. POST /gsp/auth - Official GSP session authentication handshake
  fastify.post("/gsp/auth", async (request: any, reply) => {
    const res = await EwayGspService.authenticate(request.body);
    if (!res.success && !res.otpRequired) {
      return reply.code(400).send(res);
    }
    return reply.code(200).send(res);
  });

  // GSP 2.1. POST /gsp/verify-otp - Verify official Government OTP
  fastify.post("/gsp/verify-otp", async (request: any, reply) => {
    const res = await EwayGspService.verifyOtp(request.body || {});
    if (!res.success) {
      return reply.code(400).send(res);
    }
    return reply.code(200).send(res);
  });

  // GSP 2.2. POST /gsp/resend-otp - Request fresh Government OTP
  fastify.post("/gsp/resend-otp", async (request: any, reply) => {
    const res = await EwayGspService.resendOtp(request.body || {});
    if (!res.success) {
      return reply.code(400).send(res);
    }
    return reply.code(200).send(res);
  });

  // GSP 3. POST /gsp/generate - Direct authorized E-Way Bill generation via GSP / NIC API
  fastify.post("/gsp/generate", async (request: any, reply) => {
    try {
      const payload = request.body || {};
      const { docNo, billId } = payload;

      if (!docNo) {
        return reply.code(400).send({ error: "Invoice Number (docNo) is required." });
      }

      // Check for duplicate EBN on docNo
      const existing = await db.query.ewayBills.findFirst({
        where: or(eq(ewayBills.docNo, docNo), billId ? eq(ewayBills.billId, billId) : undefined)
      });
      if (existing?.ewayBillNumber) {
        return reply.code(400).send({
          error: `E-Way Bill already exists for Invoice #${docNo} (EBN #${existing.ewayBillNumber}). Duplicate generation prevented.`,
          ewayBillNumber: existing.ewayBillNumber
        });
      }

      const gspResult = await EwayGspService.generate(payload);

      if (gspResult.success && gspResult.ewayBillNumber) {
        const ewayId = existing?.id || uuidv4();
        const ebn = String(gspResult.ewayBillNumber).trim();
        const ebnDate = gspResult.ewayBillDate ? new Date(gspResult.ewayBillDate) : new Date();
        const validUntil = gspResult.validUntil ? new Date(gspResult.validUntil) : null;
        const vehicleNo = payload.vehicleNo ? String(payload.vehicleNo).trim().toUpperCase() : null;

        await db.transaction(async (tx) => {
          if (existing) {
            await tx.update(ewayBills).set({
              status: "generated",
              ewayBillNumber: ebn,
              ewayBillDate: ebnDate,
              validUntil: validUntil,
              vehicleNo: vehicleNo || existing.vehicleNo
            }).where(eq(ewayBills.id, existing.id));
          } else {
            await tx.insert(ewayBills).values({
              id: ewayId,
              billId: billId || `inv-${Date.now().toString(36)}`,
              status: "generated",
              ewayBillNumber: ebn,
              ewayBillDate: ebnDate,
              validUntil: validUntil,
              supplyType: payload.supplyType || "O",
              subSupplyType: payload.subSupplyType || "1",
              docType: payload.docType || "INV",
              docNo: docNo,
              docDate: payload.docDate ? new Date(payload.docDate) : new Date(),
              fromGstin: payload.fromGstin || "33AAACB2212P1Z0",
              fromTrdName: payload.fromTrdName || "Panthanathammal Scrap",
              fromPlace: payload.fromPlace || "Ramanathapuram",
              fromPincode: payload.fromPincode || 623504,
              fromStateCode: payload.fromStateCode || 33,
              toGstin: payload.toGstin || "URP",
              toTrdName: payload.toTrdName || "Customer",
              toPlace: payload.toPlace || "Destination",
              toPincode: payload.toPincode || 623501,
              toStateCode: payload.toStateCode || 33,
              totalValue: String(payload.totalValue || "0.00"),
              totInvValue: String(payload.totInvValue || "0.00"),
              transDistance: Number(payload.transDistance || 50),
              vehicleNo: vehicleNo,
              itemList: payload.itemList || []
            });
          }

          if (billId && !billId.startsWith("inv-")) {
            try {
              await tx.update(bills).set({
                ewayBillNumber: ebn,
                vehicleNumber: vehicleNo || undefined
              }).where(eq(bills.id, billId));
            } catch (billErr) {
              request.log.warn({ err: billErr }, "Non-fatal: Failed to update bills table");
            }
          }

          try {
            await tx.insert(ewayBillLogs).values({
              id: uuidv4(),
              ewayBillId: ewayId,
              action: "EBN_GENERATED_GSP",
              details: `Generated official EBN #${ebn} via GSP API Gateway. Vehicle: ${vehicleNo || "N/A"}.`
            });
          } catch (logErr) {
            request.log.warn({ err: logErr }, "Non-fatal: Failed to log eway action");
          }
        });

        return reply.code(200).send({
          success: true,
          message: "Official E-Way Bill Generated Successfully via Government GSP Gateway!",
          ewayBillNumber: ebn,
          ewayBillDate: ebnDate,
          validUntil: validUntil
        });
      }

      return reply.code(400).send({
        success: false,
        status: gspResult.status || "GSP_NOT_CONFIGURED",
        error: gspResult.error || "GSP API credentials are not configured. Please configure an authorized GSP connection.",
        details: gspResult.details
      });
    } catch (e: any) {
      request.log.error(e);
      return reply.code(500).send({ error: "Failed to process GSP generation", details: e.message });
    }
  });
  // 1. GET / - List all e-Way Bills with filter and search
  fastify.get("/", async (request: any, reply) => {
    try {
      const { status, search, vehicleNo, fromDocDate, toDocDate, fromEbnDate, toEbnDate } = request.query || {};

      let query = db.select({
        eway: ewayBills,
        bill: {
          id: bills.id,
          billNumber: bills.billNumber,
          date: bills.date,
          type: bills.type,
          billClass: bills.billClass,
          totalAmount: bills.totalAmount,
          partyName: bills.partyName
        }
      })
      .from(ewayBills)
      .leftJoin(bills, eq(ewayBills.billId, bills.id))
      .orderBy(desc(ewayBills.createdAt));

      const conditions: any[] = [];
      const now = new Date();

      if (status && status !== "all") {
        if (status === "ready") {
          conditions.push(eq(ewayBills.status, "prepared"));
        } else if (status === "draft") {
          conditions.push(or(
            eq(ewayBills.status, "draft"),
            and(
              eq(ewayBills.status, "generated"),
              or(sql`${ewayBills.ewayBillNumber} IS NULL`, sql`${ewayBills.ewayBillNumber} = ''`)
            )
          ));
        } else if (status === "generated") {
          conditions.push(and(
            eq(ewayBills.status, "generated"),
            sql`${ewayBills.ewayBillNumber} IS NOT NULL`,
            sql`${ewayBills.ewayBillNumber} != ''`
          ));
        } else if (status === "cancelled") {
          conditions.push(eq(ewayBills.status, "cancelled"));
        } else if (status === "expiring_soon") {
          const in48Hours = new Date(now.getTime() + 48 * 60 * 60 * 1000);
          conditions.push(and(
            eq(ewayBills.status, "generated"),
            sql`${ewayBills.ewayBillNumber} IS NOT NULL`,
            sql`${ewayBills.ewayBillNumber} != ''`,
            sql`${ewayBills.validUntil} IS NOT NULL`,
            sql`${ewayBills.validUntil} > ${now}`,
            sql`${ewayBills.validUntil} <= ${in48Hours}`
          ));
        } else if (status === "expired") {
          conditions.push(and(
            eq(ewayBills.status, "generated"),
            sql`${ewayBills.ewayBillNumber} IS NOT NULL`,
            sql`${ewayBills.ewayBillNumber} != ''`,
            sql`${ewayBills.validUntil} IS NOT NULL`,
            sql`${ewayBills.validUntil} < ${now}`
          ));
        } else {
          conditions.push(eq(ewayBills.status, status));
        }
      }

      if (vehicleNo && vehicleNo.trim()) {
        const v = `%${vehicleNo.trim().toUpperCase().replace(/[^A-Z0-9]/g, "")}%`;
        conditions.push(like(ewayBills.vehicleNo, v));
      }

      if (fromDocDate) {
        conditions.push(sql`${ewayBills.docDate} >= ${new Date(fromDocDate)}`);
      }
      if (toDocDate) {
        const toD = new Date(toDocDate);
        toD.setHours(23, 59, 59, 999);
        conditions.push(sql`${ewayBills.docDate} <= ${toD}`);
      }

      if (fromEbnDate) {
        conditions.push(sql`${ewayBills.ewayBillDate} >= ${new Date(fromEbnDate)}`);
      }
      if (toEbnDate) {
        const toD = new Date(toEbnDate);
        toD.setHours(23, 59, 59, 999);
        conditions.push(sql`${ewayBills.ewayBillDate} <= ${toD}`);
      }

      if (search && search.trim()) {
        const s = `%${search.trim()}%`;
        conditions.push(or(
          like(ewayBills.ewayBillNumber, s),
          like(ewayBills.docNo, s),
          like(ewayBills.toTrdName, s),
          like(ewayBills.toGstin, s),
          like(ewayBills.vehicleNo, s),
          like(ewayBills.transporterName, s),
          like(ewayBills.transporterId, s)
        ));
      }

      const rows = conditions.length > 0
        ? await query.where(and(...conditions))
        : await query;

      return rows.map(r => ({
        ...r.eway,
        bill: r.bill
      }));
    } catch (e: any) {
      request.log.error(e);
      return reply.code(500).send({ error: "Failed to get e-Way bills", details: e.message });
    }
  });

  // 2. GET /stats - E-Way Bill overview metrics
  fastify.get("/stats", async (request, reply) => {
    try {
      const now = new Date();
      const in48Hours = new Date(now.getTime() + 48 * 60 * 60 * 1000);

      const all = await db.select({
        id: ewayBills.id,
        status: ewayBills.status,
        validUntil: ewayBills.validUntil,
        ewayBillNumber: ewayBills.ewayBillNumber
      }).from(ewayBills);

      const isConfirmedEbn = (r: any) => r.status === "generated" && Boolean(r.ewayBillNumber && String(r.ewayBillNumber).trim().length >= 10);

      const total = all.length;
      const draft = all.filter(r => r.status === "draft" || (r.status === "generated" && !isConfirmedEbn(r))).length;
      const ready = all.filter(r => r.status === "prepared").length;
      const generated = all.filter(r => isConfirmedEbn(r)).length;
      const cancelled = all.filter(r => r.status === "cancelled").length;
      const expiringSoon = all.filter(r => {
        if (!isConfirmedEbn(r) || !r.validUntil) return false;
        const vu = new Date(r.validUntil);
        return vu > now && vu <= in48Hours;
      }).length;
      const expired = all.filter(r => {
        if (!isConfirmedEbn(r) || !r.validUntil) return false;
        const vu = new Date(r.validUntil);
        return vu < now;
      }).length;
      const incomplete = draft;

      const highValBills = await db.select({
        id: bills.id,
        ewayBillNumber: bills.ewayBillNumber,
        totalAmount: bills.totalAmount
      })
      .from(bills)
      .where(and(
        eq(bills.type, "sale"),
        eq(bills.billClass, "tax"),
        sql`CAST(${bills.totalAmount} AS DECIMAL(12,2)) >= 50000.00`
      ));

      const pendingSales = highValBills.filter(b => !b.ewayBillNumber || b.ewayBillNumber.trim() === "").length;

      return {
        total,
        draft,
        ready,
        generated,
        expiringSoon,
        expired,
        cancelled,
        pendingSales,
        incomplete
      };
    } catch (e: any) {
      request.log.error(e);
      return reply.code(500).send({ error: "Failed to get e-Way bill stats" });
    }
  });

  // 3. GET /by-bill/:billId - Get e-Way bill for invoice or prepare draft
  fastify.get("/by-bill/:billId", async (request: any, reply) => {
    try {
      const { billId } = request.params;
      if (!billId) return reply.code(400).send({ error: "billId is required" });

      const existing = await db.query.ewayBills.findFirst({
        where: or(eq(ewayBills.billId, billId), eq(ewayBills.id, billId)),
        with: {
          logs: {
            orderBy: [desc(ewayBillLogs.createdAt)]
          }
        }
      });

      if (existing) {
        return {
          exists: true,
          data: existing,
          logs: existing.logs || []
        };
      }

      const [rawSale] = await db.select().from(bills).where(eq(bills.id, billId)).limit(1);
      let sale: any = null;
      if (rawSale) {
        const [partyList, taxList, items] = await Promise.all([
          rawSale.partyId ? db.select().from(parties).where(eq(parties.id, rawSale.partyId)).limit(1) : Promise.resolve([]),
          db.select().from(taxDetails).where(eq(taxDetails.billId, billId)),
          db.select().from(billItems).where(eq(billItems.billId, billId)).orderBy(asc(billItems.displayOrder), asc(billItems.createdAt))
        ]);
        sale = {
          ...rawSale,
          party: partyList[0] || null,
          taxDetails: taxList,
          items
        };
      }

      const profileSetting = await db.query.settings.findFirst({
        where: eq(settings.key, "business_profile")
      });
      const bProfile = profileSetting ? (typeof profileSetting.value === "string" ? JSON.parse(profileSetting.value) : profileSetting.value) : {};

      if (!sale) {
        if (billId.startsWith("inv-")) {
          return {
            exists: false,
            preparedDraft: {
              billId,
              status: "draft",
              supplyType: "O",
              subSupplyType: "1",
              docType: "INV",
              docNo: "INV-NEW",
              docDate: new Date(),
              fromGstin: (bProfile.gstin || "").trim(),
              fromTrdName: (bProfile.companyName || bProfile.name || "Supplier").trim(),
              fromAddr1: (bProfile.address || "").trim(),
              fromPlace: "Ramanathapuram",
              fromPincode: extractPincode(bProfile.address) || 623510,
              fromStateCode: getStateCodeFromGstin(bProfile.gstin) || 33,
              actFromStateCode: getStateCodeFromGstin(bProfile.gstin) || 33,
              toGstin: "URP",
              toTrdName: "Customer",
              toAddr1: "",
              toPlace: "Destination",
              toPincode: 623501,
              toStateCode: 33,
              actToStateCode: 33,
              transactionType: 1,
              totalValue: 0,
              cgstValue: 0,
              sgstValue: 0,
              igstValue: 0,
              cessValue: 0,
              otherValue: 0,
              totInvValue: 0,
              transMode: "1",
              transDistance: 50,
              vehicleType: "R",
              itemList: []
            }
          };
        }
        return reply.code(404).send({ error: "Original invoice not found" });
      }

      const supplierGstin = (bProfile.gstin || "").trim();
      const supplierName = (bProfile.companyName || bProfile.name || "Supplier").trim();
      const supplierAddress = (bProfile.address || "").trim();
      const supplierStateCode = getStateCodeFromGstin(supplierGstin) || 33;
      const supplierPincode = extractPincode(supplierAddress) || 623510;

      const recipientGstin = (sale.shippingGstin || sale.party?.gstin || "URP").trim();
      const recipientName = (sale.shippingName || sale.partyName || sale.party?.name || "Customer").trim();
      const recipientAddress = (sale.shippingAddress || sale.partyAddress || sale.party?.address || "").trim();
      const recipientStateCode = getStateCodeFromGstin(recipientGstin) || supplierStateCode;
      const recipientPincode = extractPincode(recipientAddress) || null;

      let totalTaxable = 0;
      let totalCgst = 0;
      let totalSgst = 0;
      let totalIgst = 0;
      const isInterState = supplierStateCode !== recipientStateCode;

      const itemsList = (sale.items || []).map((item, idx) => {
        const qty = Number(item.quantity || 0);
        const rate = Number(item.unitPrice || 0);
        const taxable = qty * rate;
        const taxRate = Number(item.taxRate || 0);
        let cgstRate = 0;
        let sgstRate = 0;
        let igstRate = 0;

        if (isInterState) {
          igstRate = taxRate;
          totalIgst += taxable * (taxRate / 100);
        } else {
          cgstRate = taxRate / 2;
          sgstRate = taxRate / 2;
          totalCgst += taxable * (cgstRate / 100);
          totalSgst += taxable * (sgstRate / 100);
        }
        totalTaxable += taxable;

        const rawHsn = (item.hsnCode || "").replace(/\D/g, "");
        const hsnCodeNum = rawHsn ? parseInt(rawHsn, 10) : 7204;

        return {
          itemNo: idx + 1,
          productName: item.itemName,
          productDesc: item.itemName,
          hsnCode: hsnCodeNum,
          quantity: qty,
          qtyUnit: normalizeUnit(item.unit),
          cgstRate: Number(cgstRate.toFixed(2)),
          sgstRate: Number(sgstRate.toFixed(2)),
          igstRate: Number(igstRate.toFixed(2)),
          cessRate: 0,
          cessNonadvol: 0,
          taxableAmount: Number(taxable.toFixed(2))
        };
      });

      const hasCustomDispatch = Boolean(sale.dispatchFromName || sale.dispatchFromAddress);
      const hasCustomShipping = Boolean(sale.shippingName || sale.shippingAddress);
      let transactionType = 1;
      if (hasCustomShipping && hasCustomDispatch) transactionType = 4;
      else if (hasCustomShipping) transactionType = 2;
      else if (hasCustomDispatch) transactionType = 3;

      const preparedDraft = {
        billId: sale.id,
        status: "draft",
        supplyType: "O",
        subSupplyType: "1",
        docType: sale.billClass === "tax" ? "INV" : "BIL",
        docNo: sale.billNumber,
        fromGstin: supplierGstin,
        fromTrdName: supplierName,
        fromAddr1: supplierAddress.split("\n")[0] || supplierAddress,
        fromAddr2: supplierAddress.split("\n").slice(1).join(" ") || "",
        fromPlace: "Ramanathapuram",
        fromPincode: supplierPincode,
        fromStateCode: supplierStateCode,
        actFromStateCode: supplierStateCode,
        toGstin: recipientGstin || "URP",
        toTrdName: recipientName,
        toAddr1: recipientAddress.split("\n")[0] || recipientAddress || "Address Line 1",
        toAddr2: recipientAddress.split("\n").slice(1).join(" ") || "",
        toPlace: "Delivery Destination",
        toPincode: recipientPincode || 623501,
        toStateCode: recipientStateCode,
        actToStateCode: recipientStateCode,
        transactionType,
        dispatchFromName: sale.dispatchFromName || null,
        dispatchFromAddress: sale.dispatchFromAddress || null,
        shippingName: sale.shippingName || null,
        shippingAddress: sale.shippingAddress || null,
        shippingGstin: sale.shippingGstin || null,
        totalValue: Number(totalTaxable.toFixed(2)),
        cgstValue: Number(totalCgst.toFixed(2)),
        sgstValue: Number(totalSgst.toFixed(2)),
        igstValue: Number(totalIgst.toFixed(2)),
        cessValue: 0.00,
        otherValue: Number((Number(sale.roundOff || 0)).toFixed(2)),
        totInvValue: Number(sale.totalAmount),
        transporterId: "",
        transporterName: "",
        transDocNo: "",
        transDocDate: "",
        transMode: "1",
        transDistance: 50,
        vehicleNo: (sale.vehicleNumber || "").toUpperCase().replace(/[^A-Z0-9]/g, ""),
        vehicleType: "R",
        itemList: itemsList,
        officialPdfUrl: null
      };

      return {
        exists: false,
        preparedDraft
      };
    } catch (e: any) {
      request.log.error(e);
      return reply.code(500).send({ error: "Failed to get invoice for e-Way bill preparation", details: e.message });
    }
  });

  // 4. GET /:id - Single e-Way Bill
  fastify.get("/:id", async (request: any, reply) => {
    try {
      const { id } = request.params;
      const [eway] = await db.select().from(ewayBills).where(or(eq(ewayBills.id, id), eq(ewayBills.billId, id))).limit(1);
      if (!eway) return reply.code(404).send({ error: "e-Way Bill not found" });

      const [billList, logs] = await Promise.all([
        eway.billId ? db.select().from(bills).where(eq(bills.id, eway.billId)).limit(1) : Promise.resolve([]),
        db.select().from(ewayBillLogs).where(eq(ewayBillLogs.ewayBillId, eway.id)).orderBy(desc(ewayBillLogs.createdAt))
      ]);

      return {
        ...eway,
        bill: billList[0] || null,
        logs: logs || []
      };
    } catch (e: any) {
      request.log.error(e);
      return reply.code(500).send({ error: "Failed to fetch e-Way bill" });
    }
  });

  // 4.5. POST /extract-invoice - Upload and extract structured details from PDF / Image invoice
  fastify.post("/extract-invoice", async (request: any, reply) => {
    let targetPath: string | null = null;
    try {
      const fileData = await request.file();
      if (!fileData) {
        return reply.code(400).send({ error: "No invoice file uploaded" });
      }

      if (fileData.file?.truncated) {
        return reply.code(413).send({
          error: "Invoice file exceeds maximum upload size (25MB). Please upload a smaller file."
        });
      }

      const ext = path.extname(fileData.filename).toLowerCase();
      const allowedExts = [".pdf", ".jpg", ".jpeg", ".png"];
      if (!allowedExts.includes(ext)) {
        return reply.code(400).send({
          error: "Invalid file format. Please upload a PDF, JPG, JPEG, or PNG invoice file."
        });
      }

      const defaultUploadsPath = path.join(process.cwd(), "public", "uploads");
      const candidateUploadsPaths = [
        defaultUploadsPath,
        path.join(__dirname, "..", "..", "public", "uploads"),
        path.join(__dirname, "public", "uploads"),
        path.join(process.cwd(), "uploads")
      ];
      const baseUploadsPath = candidateUploadsPaths.find(p => fs.existsSync(p)) || defaultUploadsPath;
      const uploadsDir = path.join(baseUploadsPath, "eway-invoices");
      if (!fs.existsSync(uploadsDir)) {
        try {
          fs.mkdirSync(uploadsDir, { recursive: true });
        } catch {
          // ignore directory creation error
        }
      }

      const safeName = `INV_${Date.now()}_${fileData.filename.replace(/[^A-Za-z0-9_.-]/g, "_")}`;
      targetPath = path.join(uploadsDir, safeName);
      const buffer = await fileData.toBuffer();
      if (!buffer || buffer.length === 0) {
        return reply.code(400).send({ error: "Uploaded invoice file is empty" });
      }

      try {
        fs.writeFileSync(targetPath, buffer);
      } catch (writeErr: any) {
        request.log.warn({ err: writeErr.message }, "Could not write invoice file to uploads dir, proceeding in-memory");
      }

      const attachmentUrl = `/uploads/eway-invoices/${safeName}`;

      let defaultSupplier = {
        gstin: "",
        name: "Panthanathammal Scrap",
        address: "Ramanathapuram",
        pincode: 623504,
        stateCode: 33
      };

      try {
        const profileSetting = await db.query.settings.findFirst({
          where: eq(settings.key, "business_profile")
        });
        const bProfile = profileSetting ? (typeof profileSetting.value === "string" ? JSON.parse(profileSetting.value) : profileSetting.value) : {};
        if (bProfile.gstin) defaultSupplier.gstin = bProfile.gstin;
        if (bProfile.companyName || bProfile.name) defaultSupplier.name = bProfile.companyName || bProfile.name;
        if (bProfile.address) defaultSupplier.address = bProfile.address;
        const pin = extractPincode(bProfile.address);
        if (pin) defaultSupplier.pincode = pin;
        const stCode = getStateCodeFromGstin(bProfile.gstin);
        if (stCode) defaultSupplier.stateCode = stCode;
      } catch (dbErr: any) {
        request.log.warn({ err: dbErr.message }, "Could not fetch business profile for defaults");
      }

      const result = await extractInvoiceFromFile(buffer, ext, defaultSupplier, attachmentUrl);

      if (result.extractedData?.toGstin && result.extractedData.toGstin !== "URP") {
        try {
          const matchingParty = await db.query.parties.findFirst({
            where: eq(parties.gstin, result.extractedData.toGstin)
          });
          if (matchingParty) {
            if (!result.extractedData.toTrdName || result.confidence.toTrdName !== "high") {
              result.extractedData.toTrdName = matchingParty.name;
              result.confidence.toTrdName = "high";
            }
            if (!result.extractedData.toAddr1) {
              result.extractedData.toAddr1 = matchingParty.address || "";
            }
            const partyPin = extractPincode(matchingParty.address);
            if ((!result.extractedData.toPincode || result.confidence.toPincode !== "high") && partyPin) {
              result.extractedData.toPincode = String(partyPin);
              result.confidence.toPincode = "high";
            }
          }
        } catch {
          // non-critical party lookup
        }
      }

      return reply.code(200).send(result);
    } catch (e: any) {
      request.log.error({ err: e.message }, "Invoice extraction pipeline failure");
      if (targetPath && fs.existsSync(targetPath)) {
        try { fs.unlinkSync(targetPath); } catch {}
      }
      return reply.code(500).send({
        error: "Failed to extract invoice data. The document could not be processed.",
        details: e.message || "Unknown processing error"
      });
    }
  });

  // 5. POST /prepare - Create or update draft e-Way bill
  fastify.post("/prepare", async (request: any, reply) => {
    try {
      const payload = request.body || {};
      const billId = payload.billId || (payload.id ? `inv-${payload.id}` : `inv-${Date.now().toString(36)}`);

      let existing = null;
      if (payload.id) {
        existing = await db.query.ewayBills.findFirst({
          where: eq(ewayBills.id, payload.id)
        });
      }
      if (!existing && billId) {
        existing = await db.query.ewayBills.findFirst({
          where: eq(ewayBills.billId, billId)
        });
      }

      const ewayId = existing?.id || (payload.id && typeof payload.id === "string" && payload.id.length === 36 ? payload.id : uuidv4());
      const isUpdate = Boolean(existing);

      let safeItemList: any[] = [];
      if (Array.isArray(payload.itemList)) {
        safeItemList = payload.itemList.map((it: any, idx: number) => ({
          itemNo: idx + 1,
          productName: cleanString(it.productName, 255) || `Item ${idx + 1}`,
          productDesc: cleanString(it.productDesc || it.productName, 255) || "Goods",
          hsnCode: cleanInt(String(it.hsnCode).replace(/\D/g, ""), 7204) || 7204,
          quantity: cleanDecimal(it.quantity, "1.00"),
          qtyUnit: normalizeUnit(it.qtyUnit),
          cgstRate: cleanDecimal(it.cgstRate, "0.00"),
          sgstRate: cleanDecimal(it.sgstRate, "0.00"),
          igstRate: cleanDecimal(it.igstRate, "0.00"),
          cessRate: cleanDecimal(it.cessRate, "0.00"),
          taxableAmount: cleanDecimal(it.taxableAmount, "0.00"),
        }));
      }

      const cleanEbn = payload.ewayBillNumber ? String(payload.ewayBillNumber).trim().replace(/\D/g, "") : null;
      const hasOfficialEbn = Boolean(cleanEbn && cleanEbn.length >= 10);

      let resolvedStatus: "draft" | "prepared" | "generated" | "cancelled" = "draft";
      if (payload.status === "cancelled") {
        resolvedStatus = "cancelled";
      } else if (payload.status === "generated" && hasOfficialEbn) {
        resolvedStatus = "generated";
      } else if (payload.status === "prepared") {
        resolvedStatus = "prepared";
      } else {
        resolvedStatus = "draft";
      }

      const valuesToSave = {
        billId: billId,
        status: resolvedStatus,
        ewayBillNumber: hasOfficialEbn ? cleanEbn : (existing?.ewayBillNumber || null),
        ewayBillDate: hasOfficialEbn && payload.ewayBillDate ? safeOptionalDate(payload.ewayBillDate) : (existing?.ewayBillDate || null),
        validUntil: hasOfficialEbn && payload.validUntil ? safeOptionalDate(payload.validUntil) : (existing?.validUntil || null),
        supplyType: cleanString(payload.supplyType, 5, "O"),
        subSupplyType: cleanString(payload.subSupplyType, 50, "1"),
        docType: cleanString(payload.docType, 10, "INV"),
        docNo: cleanString(payload.docNo, 50, "INV-001"),
        docDate: safeDate(payload.docDate),
        fromGstin: cleanString(payload.fromGstin, 15).toUpperCase() || "33AAACB2212P1Z0",
        fromTrdName: cleanString(payload.fromTrdName, 255) || "Supplier",
        fromAddr1: payload.fromAddr1 ? String(payload.fromAddr1) : "",
        fromAddr2: payload.fromAddr2 ? String(payload.fromAddr2) : "",
        fromPlace: cleanString(payload.fromPlace, 100, "Ramanathapuram"),
        fromPincode: cleanInt(payload.fromPincode, null),
        fromStateCode: cleanInt(payload.fromStateCode, 33) || 33,
        actFromStateCode: cleanInt(payload.actFromStateCode, 33) || 33,
        toGstin: cleanString(payload.toGstin, 15).toUpperCase() || "URP",
        toTrdName: cleanString(payload.toTrdName, 255) || "Customer",
        toAddr1: payload.toAddr1 ? String(payload.toAddr1) : "",
        toAddr2: payload.toAddr2 ? String(payload.toAddr2) : "",
        toPlace: cleanString(payload.toPlace, 100, "Destination"),
        toPincode: cleanInt(payload.toPincode, null),
        toStateCode: cleanInt(payload.toStateCode, 33) || 33,
        actToStateCode: cleanInt(payload.actToStateCode, 33) || 33,
        transactionType: cleanInt(payload.transactionType, 1) || 1,
        dispatchFromName: cleanString(payload.dispatchFromName, 255) || null,
        dispatchFromAddress: payload.dispatchFromAddress ? String(payload.dispatchFromAddress) : null,
        shippingName: cleanString(payload.shippingName, 255) || null,
        shippingAddress: payload.shippingAddress ? String(payload.shippingAddress) : null,
        shippingGstin: cleanString(payload.shippingGstin, 15).toUpperCase() || null,
        totalValue: cleanDecimal(payload.totalValue, "0.00"),
        cgstValue: cleanDecimal(payload.cgstValue, "0.00"),
        sgstValue: cleanDecimal(payload.sgstValue, "0.00"),
        igstValue: cleanDecimal(payload.igstValue, "0.00"),
        cessValue: cleanDecimal(payload.cessValue, "0.00"),
        otherValue: cleanDecimal(payload.otherValue, "0.00"),
        totInvValue: cleanDecimal(payload.totInvValue, "0.00"),
        transporterId: cleanString(payload.transporterId, 50).toUpperCase() || null,
        transporterName: cleanString(payload.transporterName, 255) || null,
        transDocNo: cleanString(payload.transDocNo, 100) || null,
        transDocDate: cleanString(payload.transDocDate, 50) || null,
        transMode: cleanString(payload.transMode, 5, "1"),
        transDistance: cleanInt(payload.transDistance, 0) || 0,
        vehicleNo: cleanString(payload.vehicleNo, 20).toUpperCase().replace(/[^A-Z0-9]/g, "") || null,
        vehicleType: cleanString(payload.vehicleType, 5, "R"),
        itemList: safeItemList,
        invoiceAttachmentUrl: payload.invoiceAttachmentUrl ? String(payload.invoiceAttachmentUrl) : null,
        extractedMetadata: payload.extractedMetadata ? (typeof payload.extractedMetadata === "object" ? payload.extractedMetadata : null) : null
      };

      await db.transaction(async (tx) => {
        if (isUpdate) {
          await tx.update(ewayBills).set(valuesToSave).where(eq(ewayBills.id, ewayId));
        } else {
          await tx.insert(ewayBills).values({
            id: ewayId,
            ...valuesToSave
          });
        }

        try {
          await tx.insert(ewayBillLogs).values({
            id: uuidv4(),
            ewayBillId: ewayId,
            action: isUpdate ? "DRAFT_UPDATED" : "DRAFT_CREATED",
            details: isUpdate ? "Updated e-Way Bill preparation draft." : "Prepared initial e-Way Bill draft from invoice."
          });
        } catch (logErr) {
          request.log.warn({ err: logErr }, "Non-fatal: Failed to write to eway_bill_logs");
        }

        if (valuesToSave.vehicleNo && billId && !billId.startsWith("inv-")) {
          try {
            await tx.update(bills).set({ vehicleNumber: valuesToSave.vehicleNo }).where(eq(bills.id, billId));
          } catch (billUpdateErr) {
            request.log.warn({ err: billUpdateErr }, "Non-fatal: Failed to update bills.vehicleNumber");
          }
        }
      });

      let updated: any = null;
      try {
        updated = await db.query.ewayBills.findFirst({
          where: eq(ewayBills.id, ewayId),
          with: { logs: true }
        });
      } catch (e) {
        updated = { id: ewayId, ...valuesToSave, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
      }

      return reply.code(200).send({ success: true, id: ewayId, data: updated });
    } catch (e: any) {
      request.log.error(e);
      const errorDetail = e.sqlMessage || e.message || "Database persistence error";
      return reply.code(500).send({ error: "Failed to save e-Way bill draft", details: errorDetail });
    }
  });

  // 5.5. POST /record-ebn - Record official Government EBN (by id, docNo or billId)
  fastify.post("/record-ebn", async (request: any, reply) => {
    try {
      const { id, billId, docNo, ewayBillNumber, ewayBillDate, validUntil, vehicleNo, transporterName } = request.body || {};

      if (!ewayBillNumber || !String(ewayBillNumber).trim()) {
        return reply.code(400).send({ error: "Please enter a valid 12-digit EBN." });
      }

      const cleanEbn = String(ewayBillNumber).trim().replace(/\D/g, "");
      if (cleanEbn.length !== 12) {
        return reply.code(400).send({
          error: "Please enter a valid 12-digit EBN."
        });
      }

      if (!validUntil || !String(validUntil).trim()) {
        return reply.code(400).send({ error: "Please select the validity date." });
      }

      function parseValidityDate(val: any): Date | null {
        if (!val) return null;
        if (val instanceof Date && !isNaN(val.getTime())) return val;
        const str = String(val).trim();
        const dmy = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
        if (dmy) {
          const d = parseInt(dmy[1], 10);
          const m = parseInt(dmy[2], 10) - 1;
          const y = parseInt(dmy[3], 10);
          if (m >= 0 && m <= 11 && d >= 1 && d <= 31) {
            const dt = new Date(y, m, d, 23, 59, 59);
            if (!isNaN(dt.getTime())) return dt;
          }
          return null;
        }
        const parsed = new Date(str);
        return !isNaN(parsed.getTime()) ? parsed : null;
      }

      const validityDate = parseValidityDate(validUntil);
      if (!validityDate) {
        return reply.code(400).send({ error: "Please enter a valid date (DD/MM/YYYY)." });
      }

      // Verify if target invoice exists in bills table
      let targetBill: any = null;
      if (billId) {
        targetBill = await db.query.bills.findFirst({ where: eq(bills.id, billId) });
      }
      if (!targetBill && docNo) {
        targetBill = await db.query.bills.findFirst({ where: eq(bills.billNumber, docNo) });
      }

      let eway: any = null;
      if (id) {
        eway = await db.query.ewayBills.findFirst({ where: eq(ewayBills.id, id) });
      }
      if (!eway && (billId || targetBill?.id)) {
        eway = await db.query.ewayBills.findFirst({ where: eq(ewayBills.billId, targetBill?.id || billId) });
      }
      if (!eway && (docNo || targetBill?.billNumber)) {
        eway = await db.query.ewayBills.findFirst({ where: eq(ewayBills.docNo, targetBill?.billNumber || docNo) });
      }

      const resolvedBillId = targetBill ? targetBill.id : (billId || null);
      const resolvedDocNo = targetBill ? targetBill.billNumber : (docNo || "INV");

      // Check for duplicate EBN on other bills
      const existingEbn = await db.query.ewayBills.findFirst({
        where: eq(ewayBills.ewayBillNumber, cleanEbn)
      });
      if (existingEbn && (!eway || existingEbn.id !== eway.id) && (existingEbn.docNo !== resolvedDocNo && existingEbn.billId !== resolvedBillId)) {
        return reply.code(400).send({
          error: "This EBN is already registered."
        });
      }

      const ebnDate = ewayBillDate ? parseValidityDate(ewayBillDate) || new Date() : new Date();
      const finalVehicle = vehicleNo ? String(vehicleNo).trim().toUpperCase().replace(/[^A-Z0-9]/g, "") : (targetBill?.vehicleNumber || eway?.vehicleNo || "TN65E1265");
      const finalTransporter = transporterName ? String(transporterName).trim() : (eway?.transporterName || "Sri Balaji Transport");

      let targetId = eway?.id || uuidv4();

      await db.transaction(async (tx) => {
        if (eway) {
          await tx.update(ewayBills).set({
            status: "generated",
            ewayBillNumber: cleanEbn,
            ewayBillDate: ebnDate,
            validUntil: validityDate,
            vehicleNo: finalVehicle,
            transporterName: finalTransporter,
            updatedAt: new Date()
          }).where(eq(ewayBills.id, eway.id));
        } else {
          await tx.insert(ewayBills).values({
            id: targetId,
            billId: resolvedBillId || `inv-${Date.now().toString(36)}`,
            status: "generated",
            ewayBillNumber: cleanEbn,
            ewayBillDate: ebnDate,
            validUntil: validityDate,
            supplyType: "O",
            subSupplyType: "1",
            docType: "INV",
            docNo: resolvedDocNo,
            docDate: targetBill?.date ? (targetBill.date instanceof Date ? targetBill.date : new Date(targetBill.date)) : ebnDate,
            fromGstin: "33AAACB2212P1Z0",
            fromTrdName: "Panthanathammal Scrap",
            fromPlace: "Ramanathapuram",
            fromPincode: 623504,
            fromStateCode: 33,
            toGstin: targetBill?.shippingGstin || "33AICPA1863H1ZS",
            toTrdName: targetBill?.partyName || targetBill?.shippingName || "Customer",
            toPlace: "Ramanathapuram",
            toPincode: 623501,
            toStateCode: 33,
            totalValue: String(targetBill?.subTotal || targetBill?.totalAmount || "0.00"),
            totInvValue: String(targetBill?.totalAmount || "0.00"),
            transDistance: 50,
            vehicleNo: finalVehicle,
            transporterName: finalTransporter,
            transporterId: "33AABCT1332L1Z1",
            itemList: []
          });
        }

        if (resolvedBillId && !String(resolvedBillId).startsWith("inv-")) {
          try {
            await tx.update(bills).set({
              ewayBillNumber: cleanEbn,
              vehicleNumber: finalVehicle || undefined
            }).where(eq(bills.id, resolvedBillId));
          } catch (billUpdateErr) {
            request.log.warn({ err: billUpdateErr }, "Non-fatal: Failed to update bills table for EBN");
          }
        }

        try {
          await tx.insert(ewayBillLogs).values({
            id: uuidv4(),
            ewayBillId: targetId,
            action: "EBN_RECORDED",
            details: `Recorded official Government EBN #${cleanEbn} for Invoice #${resolvedDocNo}. Valid until: ${validityDate.toISOString().split("T")[0]}. Vehicle: ${finalVehicle}.`
          });
        } catch (logErr) {
          request.log.warn({ err: logErr }, "Non-fatal: Failed to write eway_bill_logs for EBN");
        }
      });

      return reply.code(200).send({
        success: true,
        message: "✓ E-Way Bill details saved successfully!",
        ewayBillNumber: cleanEbn,
        validUntil: validityDate.toISOString(),
        docNo: resolvedDocNo,
        billId: resolvedBillId
      });
    } catch (e: any) {
      request.log.error(e);
      return reply.code(500).send({ error: "Unable to save EBN. Please try again.", details: e.message });
    }
  });

  // 6. POST /:id/record-ebn - Record official Government EBN
  fastify.post("/:id/record-ebn", async (request: any, reply) => {
    try {
      const { id } = request.params;
      const { ewayBillNumber, ewayBillDate, validUntil, vehicleNo } = request.body || {};

      if (!ewayBillNumber || !String(ewayBillNumber).trim()) {
        return reply.code(400).send({ error: "Please enter a valid 12-digit EBN." });
      }

      const cleanEbn = String(ewayBillNumber).trim().replace(/\D/g, "");
      if (cleanEbn.length !== 12) {
        return reply.code(400).send({
          error: "Please enter a valid 12-digit EBN."
        });
      }

      function parseValidityDate(val: any): Date | null {
        if (!val) return null;
        if (val instanceof Date && !isNaN(val.getTime())) return val;
        const str = String(val).trim();
        const dmy = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
        if (dmy) {
          const d = parseInt(dmy[1], 10);
          const m = parseInt(dmy[2], 10) - 1;
          const y = parseInt(dmy[3], 10);
          if (m >= 0 && m <= 11 && d >= 1 && d <= 31) {
            const dt = new Date(y, m, d, 23, 59, 59);
            if (!isNaN(dt.getTime())) return dt;
          }
          return null;
        }
        const parsed = new Date(str);
        return !isNaN(parsed.getTime()) ? parsed : null;
      }

      const eway = await db.query.ewayBills.findFirst({
        where: or(eq(ewayBills.id, id), eq(ewayBills.billId, id))
      });
      if (!eway) return reply.code(404).send({ error: "e-Way Bill record not found" });

      const ebnDate = ewayBillDate ? parseValidityDate(ewayBillDate) || new Date() : new Date();
      const validityDate = validUntil ? parseValidityDate(validUntil) : null;
      const finalVehicle = vehicleNo ? String(vehicleNo).trim().toUpperCase().replace(/[^A-Z0-9]/g, "") : (eway.vehicleNo || "");

      // Check for duplicate EBN on other bills
      const existingEbn = await db.query.ewayBills.findFirst({
        where: eq(ewayBills.ewayBillNumber, cleanEbn)
      });
      if (existingEbn && existingEbn.id !== eway.id) {
        return reply.code(400).send({
          error: "This EBN is already registered."
        });
      }

      await db.transaction(async (tx) => {
        await tx.update(ewayBills).set({
          status: "generated",
          ewayBillNumber: cleanEbn,
          ewayBillDate: ebnDate,
          validUntil: validityDate,
          vehicleNo: finalVehicle
        }).where(eq(ewayBills.id, eway.id));

        if (eway.billId && !eway.billId.startsWith("inv-")) {
          try {
            await tx.update(bills).set({
              ewayBillNumber: cleanEbn,
              vehicleNumber: finalVehicle || undefined
            }).where(eq(bills.id, eway.billId));
          } catch (billUpdateErr) {
            request.log.warn({ err: billUpdateErr }, "Non-fatal: Failed to update bills table for EBN");
          }
        }

        try {
          await tx.insert(ewayBillLogs).values({
            id: uuidv4(),
            ewayBillId: eway.id,
            action: "EBN_RECORDED",
            details: `Recorded official Government EBN: ${cleanEbn}. Validity: ${validityDate ? validityDate.toLocaleString() : 'N/A'}.`
          });
        } catch (logErr) {
          request.log.warn({ err: logErr }, "Non-fatal: Failed to write eway_bill_logs for EBN");
        }
      });

      const updated = await db.query.ewayBills.findFirst({
        where: eq(ewayBills.id, eway.id),
        with: { logs: true }
      });

      return reply.code(200).send({
        success: true,
        message: "✓ E-Way Bill details saved successfully!",
        data: updated
      });
    } catch (e: any) {
      request.log.error(e);
      return reply.code(500).send({ error: "Unable to save EBN. Please try again.", details: e.message });
    }
  });

  // 7. POST /:id/upload-pdf - Attach official Government PDF
  fastify.post("/:id/upload-pdf", async (request: any, reply) => {
    try {
      const { id } = request.params;
      const eway = await db.query.ewayBills.findFirst({ where: eq(ewayBills.id, id) });
      if (!eway) return reply.code(404).send({ error: "e-Way Bill record not found" });

      const fileData = await request.file();
      if (!fileData) {
        return reply.code(400).send({ error: "No PDF file uploaded" });
      }

      const ext = path.extname(fileData.filename).toLowerCase();
      if (ext !== ".pdf") {
        return reply.code(400).send({ error: "Only official PDF files (.pdf) are allowed" });
      }

      const uploadsDir = path.join(process.cwd(), "public", "uploads", "eway-bills");
      if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
      }

      const safeName = `EWB_${eway.ewayBillNumber || eway.docNo}_${Date.now()}.pdf`;
      const targetPath = path.join(uploadsDir, safeName);
      const buffer = await fileData.toBuffer();
      fs.writeFileSync(targetPath, buffer);

      const fileUrl = `/uploads/eway-bills/${safeName}`;

      await db.transaction(async (tx) => {
        await tx.update(ewayBills).set({ officialPdfUrl: fileUrl }).where(eq(ewayBills.id, id));
        await tx.insert(ewayBillLogs).values({
          id: uuidv4(),
          ewayBillId: id,
          action: "OFFICIAL_PDF_ATTACHED",
          details: `Attached official Government PDF document: ${safeName}`
        });
      });

      return reply.code(200).send({ success: true, url: fileUrl });
    } catch (e: any) {
      request.log.error(e);
      return reply.code(500).send({ error: "Failed to upload official PDF", details: e.message });
    }
  });

  // 8. POST /:id/cancel - Mark e-Way Bill cancelled on Government Portal
  fastify.post("/:id/cancel", async (request: any, reply) => {
    try {
      const { id } = request.params;
      const { cancelReason } = request.body || {};
      if (!cancelReason || !cancelReason.trim()) {
        return reply.code(400).send({ error: "Cancellation reason is required" });
      }

      const eway = await db.query.ewayBills.findFirst({
        where: or(eq(ewayBills.id, id), eq(ewayBills.billId, id), eq(ewayBills.docNo, id))
      });
      if (!eway) return reply.code(404).send({ error: "e-Way Bill not found" });

      await db.transaction(async (tx) => {
        await tx.update(ewayBills).set({
          status: "cancelled",
          cancelReason: cancelReason.trim(),
          cancelDate: new Date()
        }).where(eq(ewayBills.id, eway.id));

        await tx.insert(ewayBillLogs).values({
          id: uuidv4(),
          ewayBillId: eway.id,
          action: "CANCELLED",
          details: `Cancelled on portal. Reason: ${cancelReason.trim()}`
        });
      });

      return reply.code(200).send({ success: true });
    } catch (e: any) {
      request.log.error(e);
      return reply.code(500).send({ error: "Failed to cancel e-Way bill" });
    }
  });

  // 8.5. POST /:id/update-part-b - Record official Part-B transport update
  fastify.post("/:id/update-part-b", async (request: any, reply) => {
    try {
      const { id } = request.params;
      const { vehicleNo, fromPlace, fromStateCode, transMode, transDocNo, transDocDate, reasonCode, reasonRemarks } = request.body || {};

      if (!vehicleNo || !vehicleNo.trim()) {
        return reply.code(400).send({ error: "Vehicle number is required for Part-B update." });
      }

      const cleanVehicle = vehicleNo.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
      const eway = await db.query.ewayBills.findFirst({ where: eq(ewayBills.id, id) });
      if (!eway) return reply.code(404).send({ error: "e-Way Bill record not found" });

      const reasonText = reasonRemarks ? `${reasonCode || 'Update'}: ${reasonRemarks.trim()}` : (reasonCode || "Vehicle updated for transport");
      const finalTransMode = String(transMode || eway.transMode || "1");

      await db.transaction(async (tx) => {
        await tx.update(ewayBills).set({
          vehicleNo: cleanVehicle,
          transMode: finalTransMode,
          transDocNo: transDocNo ? String(transDocNo).trim() : eway.transDocNo,
          transDocDate: transDocDate ? String(transDocDate).trim() : eway.transDocDate,
          fromPlace: fromPlace ? String(fromPlace).trim() : eway.fromPlace,
          fromStateCode: fromStateCode ? Number(fromStateCode) : eway.fromStateCode
        }).where(eq(ewayBills.id, id));

        if (eway.billId && !eway.billId.startsWith("inv-")) {
          try {
            await tx.update(bills).set({
              vehicleNumber: cleanVehicle
            }).where(eq(bills.id, eway.billId));
          } catch (billUpdateErr) {
            request.log.warn({ err: billUpdateErr }, "Non-fatal: Failed to update bills.vehicleNumber");
          }
        }

        try {
          await tx.insert(ewayBillLogs).values({
            id: uuidv4(),
            ewayBillId: id,
            action: "PART_B_UPDATED",
            details: `Updated Part-B Transport. New Vehicle: ${cleanVehicle}. Reason: ${reasonText}.`
          });
        } catch (logErr) {
          request.log.warn({ err: logErr }, "Non-fatal: Failed to write to eway_bill_logs for Part-B");
        }
      });

      const updated = await db.query.ewayBills.findFirst({
        where: eq(ewayBills.id, id),
        with: { logs: true }
      });

      return reply.code(200).send({ success: true, data: updated });
    } catch (e: any) {
      request.log.error(e);
      return reply.code(500).send({ error: "Failed to update Part-B details", details: e.message });
    }
  });

  // 8.6. DELETE /:id - Delete local e-Way bill record
  fastify.delete("/:id", { preHandler: requireDeletePassword }, async (request: any, reply) => {
    try {
      const { id } = request.params;
      if (!id || typeof id !== "string" || id.trim() === "") {
        return reply.code(400).send({ error: "Valid E-Way Bill ID is required" });
      }

      const cleanId = id.trim();
      const eway = await db.query.ewayBills.findFirst({
        where: or(eq(ewayBills.id, cleanId), eq(ewayBills.billId, cleanId), eq(ewayBills.docNo, cleanId))
      });

      if (!eway) {
        const standaloneBill = await db.query.bills.findFirst({
          where: and(eq(bills.id, cleanId), eq(bills.billClass, "eway"))
        });
        if (standaloneBill) {
          await db.transaction(async (tx) => {
            await tx.delete(partyLedgers).where(eq(partyLedgers.referenceId, standaloneBill.id));
            await tx.delete(payments).where(eq(payments.billId, standaloneBill.id));
            await tx.delete(billItems).where(eq(billItems.billId, standaloneBill.id));
            await tx.delete(taxDetails).where(eq(taxDetails.billId, standaloneBill.id));
            await tx.delete(bills).where(eq(bills.id, standaloneBill.id));
          });
          return reply.code(200).send({
            success: true,
            message: "E-Way Bill record deleted successfully.",
            deletedId: standaloneBill.id
          });
        }
        return reply.code(404).send({ error: "E-Way Bill record not found" });
      }

      await db.transaction(async (tx) => {
        await tx.delete(ewayBillLogs).where(eq(ewayBillLogs.ewayBillId, eway.id));
        await tx.delete(ewayBills).where(eq(ewayBills.id, eway.id));

        const billIdentifiers = [eway.billId, cleanId].filter(Boolean);
        const billConditions: any[] = [];
        if (billIdentifiers.length > 0) {
          billConditions.push(inArray(bills.id, billIdentifiers));
        }
        if (eway.docNo) {
          billConditions.push(eq(bills.billNumber, eway.docNo));
        }

        if (billConditions.length > 0) {
          const matchingBills = await tx.select().from(bills).where(or(...billConditions));
          for (const mb of matchingBills) {
            if (mb.billClass === "eway") {
              await tx.delete(partyLedgers).where(eq(partyLedgers.referenceId, mb.id));
              await tx.delete(payments).where(eq(payments.billId, mb.id));
              await tx.delete(billItems).where(eq(billItems.billId, mb.id));
              await tx.delete(taxDetails).where(eq(taxDetails.billId, mb.id));
              await tx.delete(bills).where(eq(bills.id, mb.id));
            } else {
              await tx.update(bills).set({ ewayBillNumber: null }).where(eq(bills.id, mb.id));
            }
          }
        }
      });

      return reply.code(200).send({
        success: true,
        message: "E-Way Bill record deleted successfully.",
        deletedId: eway.id
      });
    } catch (e: any) {
      request.log.error(e);
      return reply.code(500).send({ error: "Failed to delete E-Way Bill record", details: e.message });
    }
  });

  // 9. GET /:id/json - Export compliant official NIC Bulk Generation JSON format
  fastify.get("/:id/json", async (request: any, reply) => {
    try {
      const { id } = request.params;
      const eway = await db.query.ewayBills.findFirst({ where: eq(ewayBills.id, id) });
      if (!eway) return reply.code(404).send({ error: "e-Way Bill not found" });

      const d = new Date(eway.docDate);
      const day = String(d.getDate()).padStart(2, "0");
      const month = String(d.getMonth() + 1).padStart(2, "0");
      const year = d.getFullYear();
      const formattedDocDate = `${day}/${month}/${year}`;
      const items = (Array.isArray(eway.itemList) ? eway.itemList : []) as any[];

      const nicBill = {
        userGstin: eway.fromGstin,
        supplyType: eway.supplyType || "O",
        subSupplyType: String(eway.subSupplyType || "1"),
        subSupplyDesc: "",
        docType: eway.docType || "INV",
        docNo: eway.docNo,
        docDate: formattedDocDate,
        fromGstin: eway.fromGstin,
        fromTrdName: eway.fromTrdName,
        fromAddr1: eway.fromAddr1 || "",
        fromAddr2: eway.fromAddr2 || "",
        fromPlace: eway.fromPlace || "Place",
        fromPincode: eway.fromPincode || 623510,
        fromStateCode: eway.fromStateCode || 33,
        actFromStateCode: eway.actFromStateCode || eway.fromStateCode || 33,
        toGstin: eway.toGstin || "URP",
        toTrdName: eway.toTrdName,
        toAddr1: eway.toAddr1 || "",
        toAddr2: eway.toAddr2 || "",
        toPlace: eway.toPlace || "Destination",
        toPincode: eway.toPincode || 623501,
        toStateCode: eway.toStateCode || 33,
        actToStateCode: eway.actToStateCode || eway.toStateCode || 33,
        transactionType: eway.transactionType || 1,
        dispatchFromName: eway.dispatchFromName || "",
        dispatchFromAddress: eway.dispatchFromAddress || "",
        shippingName: eway.shippingName || "",
        shippingAddress: eway.shippingAddress || "",
        shippingGstin: eway.shippingGstin || "",
        totalValue: Number(eway.totalValue),
        cgstValue: Number(eway.cgstValue || 0),
        sgstValue: Number(eway.sgstValue || 0),
        igstValue: Number(eway.igstValue || 0),
        cessValue: Number(eway.cessValue || 0),
        cessNonAdvolValue: 0,
        otherValue: Number(eway.otherValue || 0),
        totInvValue: Number(eway.totInvValue),
        transporterId: eway.transporterId || "",
        transporterName: eway.transporterName || "",
        transDocNo: eway.transDocNo || "",
        transDocDate: eway.transDocDate || "",
        transMode: String(eway.transMode || "1"),
        transDistance: String(eway.transDistance || 50),
        vehicleNo: eway.vehicleNo || "",
        vehicleType: eway.vehicleType || "R",
        itemList: items.map((i, idx) => ({
          itemNo: idx + 1,
          productName: i.productName || "Item",
          productDesc: i.productDesc || i.productName || "Goods",
          hsnCode: Number(String(i.hsnCode).replace(/\D/g, "") || 7204),
          quantity: Number(i.quantity || 1),
          qtyUnit: normalizeUnit(i.qtyUnit),
          cgstRate: Number(i.cgstRate || 0),
          sgstRate: Number(i.sgstRate || 0),
          igstRate: Number(i.igstRate || 0),
          cessRate: Number(i.cessRate || 0),
          cessNonadvol: 0,
          taxableAmount: Number(i.taxableAmount || 0)
        }))
      };

      const nicPayload = {
        version: "1.0.1118",
        billLists: [nicBill]
      };

      await db.insert(ewayBillLogs).values({
        id: uuidv4(),
        ewayBillId: id,
        action: "JSON_EXPORTED",
        details: "Exported official NIC Bulk Generation JSON file."
      });

      reply.header("Content-Type", "application/json");
      reply.header("Content-Disposition", `attachment; filename="EWB_${eway.docNo.replace(/[^A-Za-z0-9_-]/g, "_")}.json"`);
      return nicPayload;
    } catch (e: any) {
      request.log.error(e);
      return reply.code(500).send({ error: "Failed to generate JSON file" });
    }
  });
};
