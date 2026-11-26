import type { FastifyPluginAsync } from "fastify"
import { db } from "../db/connection.js"
import { quotations, parties, settings } from "../db/schema.js"
import { eq, desc, like } from "drizzle-orm"
import { v4 as uuidv4 } from "uuid"
import { requireDeletePassword } from "../plugins/auth.js"
import { getCurrentFinancialYear } from "../utils/billNumbering.js"
import { withIdempotency } from "../utils/idempotency.js"

export async function getNextQuotationNumber(dateInput?: string | Date): Promise<string> {
  const dateObj = dateInput ? new Date(dateInput) : new Date();
  const fy = getCurrentFinancialYear(dateObj)
  let prefix = "QUO"

  const settingRows = await db.select().from(settings).where(eq(settings.key, "bill_sequence_quotation")).limit(1)
  if (settingRows.length > 0 && settingRows[0]?.value) {
    let val: any = settingRows[0].value
    if (typeof val === "string") {
      try { val = JSON.parse(val) } catch {}
    }
    if (val && typeof val.prefix === "string" && val.prefix.trim()) {
      prefix = val.prefix.trim()
    }
  }

  const fullPrefix = `${prefix}/${fy}/`

  // 1. Fetch all existing quotations with this financial year prefix
  const existingList = await db.select({ quotationNo: quotations.quotationNo })
    .from(quotations)
    .where(like(quotations.quotationNo, `${fullPrefix}%`))

  const existingSet = new Set<string>()
  let maxSeq = 0
  for (const item of existingList) {
    if (!item.quotationNo) continue
    existingSet.add(item.quotationNo)
    const parts = item.quotationNo.split("/")
    const lastPart = parts[parts.length - 1]
    if (lastPart) {
      const parsed = parseInt(lastPart, 10)
      if (!isNaN(parsed) && parsed > maxSeq) {
        maxSeq = parsed
      }
    }
  }

  // 2. Also check settings table for persisted sequence counter
  let savedCounter = 0
  if (settingRows.length > 0 && settingRows[0]?.value) {
    let val: any = settingRows[0].value
    if (typeof val === "string") {
      try { val = JSON.parse(val) } catch {}
    }
    if (val && typeof val === "object" && val.currentFinancialYear === fy && typeof val.counter === "number") {
      savedCounter = val.counter
    }
  }

  // 3. Increment sequence and ensure uniqueness
  let nextSeq = Math.max(maxSeq, savedCounter) + 1
  let nextNumber = `${fullPrefix}${String(nextSeq).padStart(3, "0")}`
  while (existingSet.has(nextNumber)) {
    nextSeq++
    nextNumber = `${fullPrefix}${String(nextSeq).padStart(3, "0")}`
  }

  return nextNumber
}

export const quotationsRouter: FastifyPluginAsync = async (fastify, opts) => {
  // Get all quotations
  fastify.get("/", async (request, reply) => {
    try {
      const results = await db.select({
        id: quotations.id,
        quotationNo: quotations.quotationNo,
        title: quotations.title,
        date: quotations.date,
        validUntil: quotations.validUntil,
        status: quotations.status,
        structuredData: quotations.structuredData,
        totalAmount: quotations.totalAmount,
        customerName: parties.name,
        customerNameTamil: parties.nameTamil,
      }).from(quotations)
      .leftJoin(parties, eq(quotations.customerId, parties.id))
      .orderBy(desc(quotations.updatedAt))

      // Optimized: Only run repair if any quotation actually has AUTO or missing number
      const needsRepair = results.some(item => !item.quotationNo || item.quotationNo.toUpperCase() === "AUTO");
      if (needsRepair) {
        for (const item of results) {
          if (!item.quotationNo || item.quotationNo.toUpperCase() === "AUTO") {
            const repairedNo = await getNextQuotationNumber(item.date ? item.date.toString() : undefined)
            await db.update(quotations).set({ quotationNo: repairedNo }).where(eq(quotations.id, item.id))
            item.quotationNo = repairedNo
          }
        }
      }

      return results
    } catch (error: any) {
      fastify.log.error(error)
      return reply.code(500).send({ error: error.message })
    }
  })

  // Get next available quotation number (must be declared BEFORE /:id)
  fastify.get("/next-number", async (request: any, reply) => {
    try {
      const date = request.query?.date
      const quotationNo = await getNextQuotationNumber(date)
      return { quotationNo }
    } catch (error: any) {
      fastify.log.error(error)
      return reply.code(500).send({ error: error.message })
    }
  })

  // Get single quotation
  fastify.get("/:id", async (request: any, reply) => {
    try {
      const id = (request.params.id || "").trim()
      const [result] = await db.select().from(quotations).where(eq(quotations.id, id)).limit(1)

      if (!result) return reply.code(404).header("Content-Type", "application/json; charset=utf-8").send({ error: "Quotation not found" })

      const party = result.partyId ? (await db.select().from(parties).where(eq(parties.id, result.partyId)).limit(1))[0] || null : null

      return reply.code(200).header("Content-Type", "application/json; charset=utf-8").send({
        ...result,
        party
      })
    } catch (error: any) {
      return reply.code(500).header("Content-Type", "application/json; charset=utf-8").send({ error: error.message })
    }
  })

  // Create quotation
  fastify.post("/", async (request: any, reply) => {
    try {
      const rawKey = (request.headers["x-idempotency-key"] || request.body?.idempotencyKey) as string | undefined;
      const result = await withIdempotency(rawKey, "quotation", async () => {
        const body = request.body
        const id = uuidv4()

        let quotationNo = (body.quotationNo || "").trim()
        if (!quotationNo || quotationNo.toUpperCase() === "AUTO") {
          quotationNo = await getNextQuotationNumber(body.date)
        }

        let structuredData = body.structuredData
        if (typeof structuredData === "string") {
          try { structuredData = JSON.parse(structuredData) } catch (e) {}
        }
        if (structuredData && typeof structuredData === "object") {
          structuredData.quotationNo = quotationNo
        }

        await db.insert(quotations).values({
          id,
          quotationNo,
          title: body.title || null,
          date: body.date ? new Date(body.date) : new Date(),
          validUntil: body.validUntil ? new Date(body.validUntil) : null,
          customerId: body.customerId || null,
          status: body.status || "Draft",
          htmlContent: body.htmlContent || "",
          structuredData: structuredData || null,
          totalAmount: body.totalAmount ? body.totalAmount.toString() : null,
        })

        return {
          statusCode: 201,
          body: { id, quotationNo, message: "Quotation created successfully" },
          billId: id,
          billNumber: quotationNo,
        }
      })

      return reply.code(result.statusCode).send(result.body)
    } catch (error: any) {
      return reply.code(500).send({ error: error.message })
    }
  })

  // Update quotation
  fastify.put("/:id", async (request: any, reply) => {
    try {
      const { id } = request.params
      const body = request.body

      const updateData: any = {}
      if (body.date) updateData.date = new Date(body.date)
      if (body.validUntil !== undefined) updateData.validUntil = body.validUntil ? new Date(body.validUntil) : null
      if (body.title !== undefined) updateData.title = body.title
      if (body.customerId !== undefined) updateData.customerId = body.customerId
      if (body.status) updateData.status = body.status
      if (body.htmlContent !== undefined) updateData.htmlContent = body.htmlContent
      if (body.totalAmount !== undefined) updateData.totalAmount = body.totalAmount ? body.totalAmount.toString() : null

      if (body.quotationNo && body.quotationNo.trim() !== "" && body.quotationNo.trim().toUpperCase() !== "AUTO") {
        updateData.quotationNo = body.quotationNo.trim()
      }

      if (body.structuredData !== undefined) {
        let structuredData = body.structuredData
        if (typeof structuredData === "string") {
          try { structuredData = JSON.parse(structuredData) } catch (e) {}
        }
        if (structuredData && typeof structuredData === "object") {
          if (structuredData.quotationNo === "AUTO" || !structuredData.quotationNo) {
            delete structuredData.quotationNo
          }
        }
        updateData.structuredData = structuredData
      }

      await db.update(quotations).set(updateData).where(eq(quotations.id, id))
      return { message: "Quotation updated successfully" }
    } catch (error: any) {
      return reply.code(500).send({ error: error.message })
    }
  })

  // Delete all quotations
  const deleteAllQuotationsHandler = async (request: any, reply: any) => {
    try {
      await db.transaction(async (tx: any) => {
        await tx.delete(quotations)
      })
      return reply.code(200).send({ success: true, message: "All quotation records deleted successfully" })
    } catch (error: any) {
      return reply.code(500).send({ error: "Failed to delete all quotations" })
    }
  }

  fastify.delete("/all", { preHandler: requireDeletePassword }, deleteAllQuotationsHandler)
  fastify.delete("/", { preHandler: requireDeletePassword }, deleteAllQuotationsHandler)

  // Delete quotation
  fastify.delete("/:id", { preHandler: requireDeletePassword }, async (request: any, reply) => {
    try {
      const { id } = request.params
      await db.delete(quotations).where(eq(quotations.id, id))
      return { message: "Quotation deleted successfully" }
    } catch (error: any) {
      return reply.code(500).send({ error: error.message })
    }
  })
}
