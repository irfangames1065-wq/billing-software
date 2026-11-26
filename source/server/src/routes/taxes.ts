import type { FastifyPluginAsync } from "fastify"
import { db } from "../db/connection.js"
import { bills, billItems, taxDetails, parties, ewayBills, ewayBillLogs, partyLedgers, payments } from "../db/schema.js"
import { createBillPayloadSchema } from "../shared/schema.js"
import { eq, desc, asc, isNotNull, or, like, inArray, not, and } from "drizzle-orm"
import { v4 as uuidv4 } from "uuid"
import { getAndIncrementBillNumberByType, type BillSequenceType } from "../utils/billNumbering.js"
import { withIdempotency } from "../utils/idempotency.js"
import { requireDeletePassword } from "../plugins/auth.js"

export const taxRoutes: FastifyPluginAsync = async (fastify, opts) => {
  // GET all e-way/tax bills / debit notes / credit notes
  fastify.get("/bills", async (request: any, reply) => {
    try {
      const queryType = request.query?.type
      const whereCondition = queryType === "debit_note" 
        ? or(eq(bills.billClass, "debit_note"), like(bills.billNumber, "DN%"))
        : queryType === "credit_note"
        ? or(eq(bills.billClass, "credit_note"), like(bills.billNumber, "CN%"))
        : isNotNull(bills.ewayBillNumber)

      const taxBills = await db.select().from(bills)
        .where(whereCondition)
        .orderBy(desc(bills.createdAt))
        .limit(100)

      if (taxBills.length === 0) return []
      
      const billIds = taxBills.map(b => b.id)
      const partyIds = taxBills.map(b => b.partyId).filter(Boolean) as string[]

      const [items, allTaxDetails, allParties] = await Promise.all([
        db.select().from(billItems)
          .where(inArray(billItems.billId, billIds))
          .orderBy(asc(billItems.displayOrder), asc(billItems.createdAt)),
        db.select().from(taxDetails).where(inArray(taxDetails.billId, billIds)),
        partyIds.length > 0 ? db.select().from(parties).where(inArray(parties.id, partyIds)) : []
      ])

      return taxBills.map(bill => {
        const partyObj = allParties.find(p => p.id === bill.partyId) || null
        return {
          ...bill,
          partyName: bill.partyName || partyObj?.name || null,
          partyAddress: bill.partyAddress || partyObj?.address || null,
          items: items.filter(i => i.billId === bill.id),
          taxDetails: allTaxDetails.filter(t => t.billId === bill.id),
          party: partyObj
        }
      })
    } catch (e: any) {
      request.log.error(e)
      return reply.code(500).send({ error: "Failed to get tax bills" })
    }
  })

  // POST create tax / debit note / credit note / eway bill
  fastify.post("/bills", async (request: any, reply) => {
    try {
      const payload = createBillPayloadSchema.parse(request.body)
      const queryType = (request.query as any)?.type || (payload.bill.billClass as string) || "tax"
      const idempotencyKey = (request.headers["x-idempotency-key"] as string) || payload.idempotencyKey

      const result = await withIdempotency(
        idempotencyKey,
        "tax",
        async () => {
          const billId = uuidv4()
          let finalBillNumber = payload.bill.billNumber
          
          await db.transaction(async (tx: any) => {
            if (!finalBillNumber || finalBillNumber === "AUTO" || finalBillNumber === "PENDING") {
              finalBillNumber = await getAndIncrementBillNumberByType(tx, queryType as BillSequenceType)
            }

            const { paymentMode, ...billData } = payload.bill

            let partyName = billData.partyName || null
            let partyAddress = billData.partyAddress || null
            if (billData.partyId && !partyName) {
              const party = await tx.query.parties.findFirst({
                where: eq(parties.id, billData.partyId),
              })
              if (party) {
                partyName = party.name
                partyAddress = party.address
              }
            }
            
            // 1. Insert Bill
            await tx.insert(bills).values({
              id: billId,
              ...billData,
              partyName,
              partyAddress,
              paymentMode: paymentMode || "Cash",
              billNumber: finalBillNumber,
              type: queryType === "credit_note" ? "purchase" : "sale",
              billClass: queryType === "debit_note" 
                ? "debit_note" 
                : queryType === "credit_note" 
                ? "credit_note" 
                : (payload.bill.billClass || "tax"),
            })

            // 2. Insert Items with displayOrder
            if (payload.items.length > 0) {
              const itemsToInsert = payload.items.map((item, idx) => ({
                id: uuidv4(),
                billId,
                ...item,
                displayOrder: typeof item.displayOrder === "number" ? item.displayOrder : idx,
                sortOrder: typeof item.sortOrder === "number" ? item.sortOrder : idx,
              }))
              await tx.insert(billItems).values(itemsToInsert)
            }

            // 3. Insert Tax Details
            if (payload.taxDetails && payload.taxDetails.length > 0) {
              const taxesToInsert = payload.taxDetails.map(tax => ({
                id: uuidv4(),
                billId,
                ...tax,
              }))
              await tx.insert(taxDetails).values(taxesToInsert)
            }
          })

          return {
            statusCode: 201,
            body: { success: true, billId, billNumber: finalBillNumber },
            billId,
            billNumber: finalBillNumber,
          }
        }
      )

      return reply.code(result.statusCode).send(result.body)
    } catch (error: any) {
      request.log.error(error)
      return reply.code(400).send({ error: error.message || "Invalid payload for tax bill" })
    }
  })

  // PUT update tax / debit note / credit note bill
  fastify.put("/bills/:id", async (request: any, reply) => {
    try {
      const billId = request.params.id
      if (!billId || billId.length !== 36) return reply.code(400).send({ error: "Invalid bill ID format" })

      const payload = createBillPayloadSchema.parse(request.body)

      await db.transaction(async (tx: any) => {
        const existingBill = await tx.query.bills.findFirst({
          where: eq(bills.id, billId),
        })
        if (!existingBill) throw new Error("Bill not found")

        // 1. Delete old items and tax details
        await tx.delete(billItems).where(eq(billItems.billId, billId))
        await tx.delete(taxDetails).where(eq(taxDetails.billId, billId))

        // 2. Update Bill details (Retain billNumber & id)
        const { paymentMode, ...billData } = payload.bill

        let partyName = billData.partyName || null
        let partyAddress = billData.partyAddress || null
        if (billData.partyId && !partyName) {
          const party = await tx.query.parties.findFirst({
            where: eq(parties.id, billData.partyId),
          })
          if (party) {
            partyName = party.name
            partyAddress = party.address
          }
        }

        await tx.update(bills)
          .set({
            ...billData,
            partyName,
            partyAddress,
            paymentMode: paymentMode || "Cash",
            billNumber: existingBill.billNumber,
            updatedAt: new Date(),
          })
          .where(eq(bills.id, billId))

        // 3. Insert new items
        if (payload.items.length > 0) {
          const itemsToInsert = payload.items.map((item, idx) => ({
            id: uuidv4(),
            billId,
            ...item,
            displayOrder: typeof item.displayOrder === "number" ? item.displayOrder : idx,
            sortOrder: typeof item.sortOrder === "number" ? item.sortOrder : idx,
          }))
          await tx.insert(billItems).values(itemsToInsert)
        }

        // 4. Insert new tax details
        if (payload.taxDetails && payload.taxDetails.length > 0) {
          const taxesToInsert = payload.taxDetails.map(tax => ({
            id: uuidv4(),
            billId,
            ...tax,
          }))
          await tx.insert(taxDetails).values(taxesToInsert)
        }
      })

      return reply.code(200).send({ success: true, billId })
    } catch (error: any) {
      request.log.error(error)
      if (error.message === "Bill not found") {
        return reply.code(404).send({ error: "Bill not found" })
      }
      return reply.code(400).send({ error: error.message || "Failed to update bill" })
    }
  })

  // GET single tax bill
  fastify.get("/bills/:id", async (request: any, reply) => {
    try {
      const billId = (request.params.id || "").trim()
      if (!billId || billId.length !== 36) return reply.code(400).header("Content-Type", "application/json; charset=utf-8").send({ error: "Invalid bill ID format" })

      const [taxBill] = await db.select().from(bills).where(eq(bills.id, billId)).limit(1)
      if (!taxBill) return reply.code(404).header("Content-Type", "application/json; charset=utf-8").send({ error: "Bill not found" })

      const [partyList, taxList, items] = await Promise.all([
        taxBill.partyId ? db.select().from(parties).where(eq(parties.id, taxBill.partyId)).limit(1) : Promise.resolve([]),
        db.select().from(taxDetails).where(eq(taxDetails.billId, billId)),
        db.select().from(billItems)
          .where(eq(billItems.billId, billId))
          .orderBy(asc(billItems.displayOrder), asc(billItems.createdAt))
      ])

      const party = partyList[0] || null

      return reply.code(200).header("Content-Type", "application/json; charset=utf-8").send({
        ...taxBill,
        partyName: taxBill.partyName || party?.name || null,
        partyAddress: taxBill.partyAddress || party?.address || null,
        party,
        items,
        taxDetails: taxList,
      })
    } catch (error) {
      request.log.error(error)
      return reply.code(500).header("Content-Type", "application/json; charset=utf-8").send({ error: "Failed to get bill" })
    }
  })

  // DELETE all tax / e-way / debit / credit notes
  const deleteAllTaxBillsHandler = async (request: any, reply: any) => {
    try {
      const queryType = request.query?.type || request.params?.type || "eway"
      const whereCondition = queryType === "debit_note"
        ? or(eq(bills.billClass, "debit_note"), like(bills.billNumber, "DN%"))
        : queryType === "credit_note"
          ? or(eq(bills.billClass, "credit_note"), like(bills.billNumber, "CN%"))
          : and(
              or(
                eq(bills.billClass, "eway"),
                like(bills.billNumber, "EWB%"),
                and(
                  isNotNull(bills.ewayBillNumber),
                  not(inArray(bills.billClass, ["debit_note", "credit_note", "rough"])),
                  not(eq(bills.type, "purchase")),
                  not(like(bills.billNumber, "INV%"))
                )
              ),
              not(inArray(bills.billClass, ["debit_note", "credit_note"]))
            )

      await db.transaction(async (tx: any) => {
        const matchingBills = await tx.select({ id: bills.id }).from(bills).where(whereCondition)
        if (!matchingBills || matchingBills.length === 0) {
          return
        }
        const billIds = matchingBills.map((b: any) => b.id)
        const chunkArray = (arr: any[], size: number) => {
          const chunks = []
          for (let i = 0; i < arr.length; i += size) {
            chunks.push(arr.slice(i, i + size))
          }
          return chunks
        }
        const billIdChunks = chunkArray(billIds, 100)
        for (const chunk of billIdChunks) {
          const linkedEwb = await tx.select({ id: ewayBills.id }).from(ewayBills).where(inArray(ewayBills.billId, chunk))
          if (linkedEwb.length > 0) {
            const ewbIds = linkedEwb.map((e: any) => e.id)
            await tx.delete(ewayBillLogs).where(inArray(ewayBillLogs.ewayBillId, ewbIds))
            await tx.delete(ewayBills).where(inArray(ewayBills.billId, chunk))
          }
          await tx.delete(partyLedgers).where(inArray(partyLedgers.referenceId, chunk))
          await tx.delete(payments).where(inArray(payments.billId, chunk))
          await tx.delete(billItems).where(inArray(billItems.billId, chunk))
          await tx.delete(taxDetails).where(inArray(taxDetails.billId, chunk))
          await tx.delete(bills).where(inArray(bills.id, chunk))
        }
      })
      return reply.code(200).send({
        success: true,
        message: `All ${queryType.replace('_', ' ')} records deleted successfully`
      })
    } catch (error) {
      request.log.error(error)
      return reply.code(500).send({ error: "Failed to delete records" })
    }
  }

  fastify.delete("/bills/all", { preHandler: requireDeletePassword }, deleteAllTaxBillsHandler)
  fastify.delete("/bills/all/:type", { preHandler: requireDeletePassword }, deleteAllTaxBillsHandler)

  // DELETE tax bill
  fastify.delete("/bills/:id", { preHandler: requireDeletePassword }, async (request: any, reply) => {
    try {
      const billId = (request.params.id || "").trim()
      await db.transaction(async (tx: any) => {
        const [target] = await tx.select({ id: bills.id, billNumber: bills.billNumber })
          .from(bills)
          .where(or(eq(bills.id, billId), eq(bills.billNumber, billId)))
          .limit(1)
        const targetId = target?.id || billId
        const targetNumber = target?.billNumber || billId

        const linkedEwb = await tx.select({ id: ewayBills.id }).from(ewayBills)
          .where(or(eq(ewayBills.billId, targetId), eq(ewayBills.id, targetId), eq(ewayBills.docNo, targetNumber)))
        if (linkedEwb.length > 0) {
          const ewbIds = linkedEwb.map((e: any) => e.id)
          await tx.delete(ewayBillLogs).where(inArray(ewayBillLogs.ewayBillId, ewbIds))
          await tx.delete(ewayBills).where(inArray(ewayBills.id, ewbIds))
        }
        await tx.delete(partyLedgers).where(or(eq(partyLedgers.referenceId, targetId), eq(partyLedgers.description, `Sales Bill ${targetNumber}`)))
        await tx.delete(payments).where(eq(payments.billId, targetId))
        await tx.delete(billItems).where(eq(billItems.billId, targetId))
        await tx.delete(taxDetails).where(eq(taxDetails.billId, targetId))
        await tx.delete(bills).where(or(eq(bills.id, targetId), eq(bills.billNumber, targetNumber)))
      })
      return reply.code(200).send({ success: true })
    } catch (error) {
      request.log.error(error)
      return reply.code(500).send({ error: "Failed to delete tax bill" })
    }
  })
}
