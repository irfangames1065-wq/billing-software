import type { FastifyPluginAsync } from "fastify"
import { db } from "../db/connection.js"
import { bills, billItems, taxDetails, inventoryItems, partyLedgers, payments, parties } from "../db/schema.js"
import { getAndIncrementBillNumber } from "../utils/billNumbering.js"
import { createBillPayloadSchema } from "../shared/schema.js"
import { withIdempotency } from "../utils/idempotency.js"
import { requireDeletePassword } from "../plugins/auth.js"
import { eq, desc, asc, inArray, and } from "drizzle-orm"
import { v4 as uuidv4 } from "uuid"

export const purchaseRoutes: FastifyPluginAsync = async (fastify, opts) => {
  // GET all purchases
  fastify.get("/", async (request: any, reply) => {
    try {
      const page = parseInt(request.query.page) || 1
      const limit = parseInt(request.query.limit) || 1000
      const offset = (page - 1) * limit
      
      const allPurchases = await db.select().from(bills)
        .where(
          and(
            eq(bills.type, "purchase"),
            inArray(bills.billClass, ["tax", "rough"])
          )
        )
        .orderBy(desc(bills.createdAt))
        .limit(limit)
        .offset(offset)

      if (allPurchases.length === 0) {
        return reply.code(200).header("Content-Type", "application/json; charset=utf-8").send([])
      }

      const billIds = allPurchases.map(b => b.id)
      const partyIds = allPurchases.map(b => b.partyId).filter(Boolean) as string[]

      const [rawItems, allParties, allTaxDetails] = await Promise.all([
        db.select().from(billItems)
          .where(inArray(billItems.billId, billIds))
          .orderBy(asc(billItems.displayOrder), asc(billItems.createdAt)),
        partyIds.length > 0 ? db.select().from(parties).where(inArray(parties.id, partyIds)) : [],
        db.select().from(taxDetails).where(inArray(taxDetails.billId, billIds))
      ])

      const itemIds = Array.from(new Set(rawItems.map(i => i.itemId).filter(Boolean))) as string[]
      const itemsInfo = itemIds.length > 0 ? await db.select({ id: inventoryItems.id, nameTamil: inventoryItems.nameTamil }).from(inventoryItems).where(inArray(inventoryItems.id, itemIds)) : []
      const items = rawItems.map(ri => ({
        ...ri,
        itemNameTamil: itemsInfo.find(ii => ii.id === ri.itemId)?.nameTamil || null
      }))

      const partyMap = new Map<string, any>()
      for (const p of allParties) {
        partyMap.set(p.id, p)
      }

      const itemsMap = new Map<string, any[]>()
      for (const item of items) {
        let arr = itemsMap.get(item.billId)
        if (!arr) {
          arr = []
          itemsMap.set(item.billId, arr)
        }
        arr.push(item)
      }

      const taxMap = new Map<string, any[]>()
      for (const t of allTaxDetails) {
        let arr = taxMap.get(t.billId)
        if (!arr) {
          arr = []
          taxMap.set(t.billId, arr)
        }
        arr.push(t)
      }

      const result = allPurchases.map(purchase => {
        const partyObj = purchase.partyId ? partyMap.get(purchase.partyId) || null : null
        let safeBankDetails = purchase.bankDetails
        if (typeof safeBankDetails === "string") {
          try {
            safeBankDetails = JSON.parse(safeBankDetails)
          } catch {
            safeBankDetails = null
          }
        }
        return {
          ...purchase,
          bankDetails: safeBankDetails,
          partyName: purchase.partyName || partyObj?.name || null,
          partyAddress: purchase.partyAddress || partyObj?.address || null,
          party: partyObj,
          items: itemsMap.get(purchase.id) || [],
          taxDetails: taxMap.get(purchase.id) || []
        }
      })
      return reply.code(200).header("Content-Type", "application/json; charset=utf-8").send(result)
    } catch (e) {
      request.log.error(e)
      return reply.code(500).header("Content-Type", "application/json; charset=utf-8").send({ error: "Failed to get purchases", data: [] })
    }
  })

  // POST create purchase (With idempotency support)
  fastify.post("/", async (request: any, reply) => {
    try {
      const payload = createBillPayloadSchema.parse(request.body)
      const idempotencyKey = (request.headers["x-idempotency-key"] as string) || payload.idempotencyKey

      const result = await withIdempotency(
        idempotencyKey,
        "purchase",
        async () => {
          const billId = uuidv4()
          let finalBillNum = payload.bill.billNumber

          await db.transaction(async (tx: any) => {
            if (!finalBillNum || finalBillNum === "AUTO") {
              finalBillNum = await getAndIncrementBillNumber(tx, "purchase", payload.bill.billClass)
            }

            const { paymentMode, ...billData } = payload.bill

            // Resolve supplier name and details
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
              billNumber: finalBillNum,
              type: "purchase",
            })

            // 2. Insert Items & Add Stock
            if (payload.items.length > 0) {
              const itemsToInsert = payload.items.map((item, idx) => ({
                id: uuidv4(),
                billId,
                ...item,
                displayOrder: typeof item.displayOrder === "number" ? item.displayOrder : idx,
                sortOrder: typeof item.sortOrder === "number" ? item.sortOrder : idx,
              }))
              
              await tx.insert(billItems).values(itemsToInsert)

              // Update Stock (Batch optimized: 1 SELECT instead of N)
              const stockDeltas = new Map<string, number>()
              for (const item of payload.items) {
                if (item.itemId && item.quantity) {
                  const prev = stockDeltas.get(item.itemId) || 0
                  stockDeltas.set(item.itemId, prev + Number(item.quantity))
                }
              }
              const itemIdsToUpdate = Array.from(stockDeltas.keys())
              if (itemIdsToUpdate.length > 0) {
                const currentItems = await tx.select({
                  id: inventoryItems.id,
                  stockQuantity: inventoryItems.stockQuantity
                })
                .from(inventoryItems)
                .where(inArray(inventoryItems.id, itemIdsToUpdate))

                for (const currentItem of currentItems) {
                  const qtyToAdd = stockDeltas.get(currentItem.id) || 0
                  const newQty = Number(currentItem.stockQuantity) + qtyToAdd
                  await tx.update(inventoryItems)
                    .set({ stockQuantity: newQty.toString(), updatedAt: new Date() })
                    .where(eq(inventoryItems.id, currentItem.id))
                }
              }
            }

            // 3. Insert Tax Details
            if (payload.taxDetails && payload.taxDetails.length > 0) {
              const taxesToInsert = payload.taxDetails.map(tax => ({
                id: uuidv4(),
                billId,
                ...tax
              }))
              await tx.insert(taxDetails).values(taxesToInsert)
            }

            // 4. Update Party Ledger if credit/due
            if (payload.bill.partyId && payload.bill.status !== "paid") {
              const dueAmount = Number(payload.bill.totalAmount) - Number(payload.bill.amountPaid || 0)
              if (dueAmount > 0) {
                const lastLedger = await tx.query.partyLedgers.findFirst({
                  where: eq(partyLedgers.partyId, payload.bill.partyId),
                  orderBy: [desc(partyLedgers.transactionDate)],
                })
                const currentBalance = lastLedger ? Number(lastLedger.balance) : 0
                const newBalance = currentBalance + dueAmount

                await tx.insert(partyLedgers).values({
                  id: uuidv4(),
                  partyId: payload.bill.partyId,
                  transactionDate: payload.bill.date,
                  type: "purchase",
                  referenceId: billId,
                  credit: dueAmount.toString(),
                  balance: newBalance.toString(),
                  description: `Purchase Bill ${finalBillNum}`,
                })
              }
            }

            // 5. Insert Payment if advance paid
            if (payload.bill.partyId && Number(payload.bill.amountPaid || 0) > 0) {
              await tx.insert(payments).values({
                id: uuidv4(),
                billId,
                partyId: payload.bill.partyId,
                type: "out",
                date: payload.bill.date,
                amount: String(payload.bill.amountPaid),
                paymentMode: paymentMode || "Cash",
                notes: `Advance for Bill ${finalBillNum}`,
              })
            }
          })

          return {
            statusCode: 201,
            body: { success: true, billId, billNumber: finalBillNum },
            billId,
            billNumber: finalBillNum,
          }
        }
      )

      return reply.code(result.statusCode).send(result.body)
    } catch (error: any) {
      request.log.error(error)
      if (error instanceof Error && error.name === 'ZodError') {
        let details: any = error.message
        try {
          details = JSON.parse(error.message)
        } catch {
          details = error.message
        }
        return reply.code(400).send({ error: "Validation failed", details })
      }
      return reply.code(400).send({ error: error.message || "Invalid payload or database error" })
    }
  })

  // PUT update existing purchase
  fastify.put("/:id", async (request: any, reply) => {
    try {
      const billId = (request.params.id || "").trim()
      if (!billId || billId.length !== 36) return reply.code(400).header("Content-Type", "application/json; charset=utf-8").send({ error: "Invalid bill ID format" })

      const payload = createBillPayloadSchema.parse(request.body)

      await db.transaction(async (tx: any) => {
        // 1. Fetch existing bill with items using standard select (MariaDB compatible, no LATERAL joins)
        const [existingBill] = await tx.select().from(bills).where(eq(bills.id, billId)).limit(1)

        if (!existingBill) {
          throw new Error("Bill not found")
        }

        const existingItems = await tx.select().from(billItems).where(eq(billItems.billId, billId))

        // 2. Revert previous stock additions for old items (Batch optimized)
        const oldStockDeltas = new Map<string, number>()
        for (const oldItem of existingItems) {
          if (oldItem.itemId && oldItem.quantity) {
            const prev = oldStockDeltas.get(oldItem.itemId) || 0
            oldStockDeltas.set(oldItem.itemId, prev + Number(oldItem.quantity))
          }
        }
        const oldItemIds = Array.from(oldStockDeltas.keys())
        if (oldItemIds.length > 0) {
          const currentOldItems = await tx.select({
            id: inventoryItems.id,
            stockQuantity: inventoryItems.stockQuantity
          })
          .from(inventoryItems)
          .where(inArray(inventoryItems.id, oldItemIds))

          for (const currentItem of currentOldItems) {
            const qtyToSubtract = oldStockDeltas.get(currentItem.id) || 0
            const revertedQty = Number(currentItem.stockQuantity) - qtyToSubtract
            await tx.update(inventoryItems)
              .set({ stockQuantity: revertedQty.toString(), updatedAt: new Date() })
              .where(eq(inventoryItems.id, currentItem.id))
          }
        }

        // 3. Delete old items, taxDetails, payments, and ledger entries for this bill
        await tx.delete(billItems).where(eq(billItems.billId, billId))
        await tx.delete(taxDetails).where(eq(taxDetails.billId, billId))
        await tx.delete(payments).where(eq(payments.billId, billId))
        await tx.delete(partyLedgers).where(eq(partyLedgers.referenceId, billId))

        // 4. Update Bill details (Retain original billNumber & id)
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
            type: "purchase",
            updatedAt: new Date(),
          })
          .where(eq(bills.id, billId))

        // 5. Insert New Items & Add New Stock
        if (payload.items.length > 0) {
          const itemsToInsert = payload.items.map((item, idx) => ({
            id: uuidv4(),
            billId,
            ...item,
            displayOrder: typeof item.displayOrder === "number" ? item.displayOrder : idx,
            sortOrder: typeof item.sortOrder === "number" ? item.sortOrder : idx,
          }))
          
          await tx.insert(billItems).values(itemsToInsert)

          // Add New Stock (Batch optimized)
          const newStockDeltas = new Map<string, number>()
          for (const item of payload.items) {
            if (item.itemId && item.quantity) {
              const prev = newStockDeltas.get(item.itemId) || 0
              newStockDeltas.set(item.itemId, prev + Number(item.quantity))
            }
          }
          const newItemIds = Array.from(newStockDeltas.keys())
          if (newItemIds.length > 0) {
            const currentNewItems = await tx.select({
              id: inventoryItems.id,
              stockQuantity: inventoryItems.stockQuantity
            })
            .from(inventoryItems)
            .where(inArray(inventoryItems.id, newItemIds))

            for (const currentItem of currentNewItems) {
              const qtyToAdd = newStockDeltas.get(currentItem.id) || 0
              const newQty = Number(currentItem.stockQuantity) + qtyToAdd
              await tx.update(inventoryItems)
                .set({ stockQuantity: newQty.toString(), updatedAt: new Date() })
                .where(eq(inventoryItems.id, currentItem.id))
            }
          }
        }

        // 6. Insert New Tax Details
        if (payload.taxDetails && payload.taxDetails.length > 0) {
          const taxesToInsert = payload.taxDetails.map(tax => ({
            id: uuidv4(),
            billId,
            ...tax
          }))
          await tx.insert(taxDetails).values(taxesToInsert)
        }

        // 7. Update Party Ledger for updated due amount
        if (payload.bill.partyId && payload.bill.status !== "paid") {
          const dueAmount = Number(payload.bill.totalAmount) - Number(payload.bill.amountPaid || 0)
          if (dueAmount > 0) {
            const lastLedger = await tx.query.partyLedgers.findFirst({
              where: eq(partyLedgers.partyId, payload.bill.partyId),
              orderBy: [desc(partyLedgers.transactionDate)],
            })
            const currentBalance = lastLedger ? Number(lastLedger.balance) : 0
            const newBalance = currentBalance + dueAmount

            await tx.insert(partyLedgers).values({
              id: uuidv4(),
              partyId: payload.bill.partyId,
              transactionDate: payload.bill.date,
              type: "purchase",
              referenceId: billId,
              credit: dueAmount.toString(),
              balance: newBalance.toString(),
              description: `Purchase Bill ${existingBill.billNumber} (Updated)`,
            })
          }
        }

        // 8. Insert New Payment if advance paid
        if (payload.bill.partyId && Number(payload.bill.amountPaid || 0) > 0) {
          await tx.insert(payments).values({
            id: uuidv4(),
            billId,
            partyId: payload.bill.partyId,
            type: "out",
            date: payload.bill.date,
            amount: String(payload.bill.amountPaid),
            paymentMode: paymentMode || "Cash",
            notes: `Advance for Bill ${existingBill.billNumber}`,
          })
        }
      })

      return reply.code(200).send({ success: true, billId })
    } catch (error: any) {
      request.log.error(error)
      if (error.message === "Bill not found") {
        return reply.code(404).send({ error: "Bill not found" })
      }
      return reply.code(400).send({ error: error.message || "Failed to update purchase" })
    }
  })

  // GET single purchase
  fastify.get("/:id", async (request: any, reply) => {
    try {
      const billId = (request.params.id || "").trim()
      if (!billId || billId.length !== 36) return reply.code(400).header("Content-Type", "application/json; charset=utf-8").send({ error: "Invalid bill ID format" })

      const [purchase] = await db.select().from(bills).where(eq(bills.id, billId)).limit(1)
      if (!purchase) return reply.code(404).header("Content-Type", "application/json; charset=utf-8").send({ error: "Bill not found" })

      const [partyList, taxList, paymentList, rawItems] = await Promise.all([
        purchase.partyId ? db.select().from(parties).where(eq(parties.id, purchase.partyId)).limit(1) : Promise.resolve([]),
        db.select().from(taxDetails).where(eq(taxDetails.billId, billId)),
        db.select().from(payments).where(eq(payments.billId, billId)),
        db.select().from(billItems)
          .where(eq(billItems.billId, billId))
          .orderBy(asc(billItems.displayOrder), asc(billItems.createdAt)),
      ])

      const party = partyList[0] || null

      const itemIds = Array.from(new Set(rawItems.map(i => i.itemId).filter(Boolean))) as string[]
      const itemsInfo = itemIds.length > 0 ? await db.select({ id: inventoryItems.id, nameTamil: inventoryItems.nameTamil }).from(inventoryItems).where(inArray(inventoryItems.id, itemIds)) : []
      const items = rawItems.map(ri => ({
        ...ri,
        itemNameTamil: itemsInfo.find(ii => ii.id === ri.itemId)?.nameTamil || null
      }))

      let safeBankDetails = purchase.bankDetails
      if (typeof safeBankDetails === "string") {
        try {
          safeBankDetails = JSON.parse(safeBankDetails)
        } catch {
          safeBankDetails = null
        }
      }

      return reply.code(200).header("Content-Type", "application/json; charset=utf-8").send({
        ...purchase,
        bankDetails: safeBankDetails,
        partyName: purchase.partyName || party?.name || null,
        partyAddress: purchase.partyAddress || party?.address || null,
        party,
        items,
        taxDetails: taxList,
        payments: paymentList,
      })
    } catch (error) {
      request.log.error(error)
      return reply.code(500).header("Content-Type", "application/json; charset=utf-8").send({ error: "Failed to get bill" })
    }
  })

  // DELETE all purchases
  const deleteAllPurchasesHandler = async (request: any, reply: any) => {
    try {
      await db.transaction(async (tx: any) => {
        const purchaseBills = await tx.select({ id: bills.id }).from(bills)
          .where(and(eq(bills.type, "purchase"), inArray(bills.billClass, ["tax", "rough"])))
        if (!purchaseBills || purchaseBills.length === 0) {
          return
        }
        const billIds = purchaseBills.map((b: any) => b.id)
        const chunkArray = (arr: any[], size: number) => {
          const chunks = []
          for (let i = 0; i < arr.length; i += size) {
            chunks.push(arr.slice(i, i + size))
          }
          return chunks
        }
        const billIdChunks = chunkArray(billIds, 100)
        // Revert inventory stock
        for (const chunk of billIdChunks) {
          const items = await tx.select().from(billItems).where(inArray(billItems.billId, chunk))
          const stockDeltas = new Map<string, number>()
          for (const item of items) {
            if (item.itemId && item.quantity) {
              const prev = stockDeltas.get(item.itemId) || 0
              stockDeltas.set(item.itemId, prev + Number(item.quantity))
            }
          }
          for (const [itemId, qtyToDeduct] of stockDeltas.entries()) {
            const [currentItem] = await tx.select().from(inventoryItems).where(eq(inventoryItems.id, itemId))
            if (currentItem) {
              const newQty = Math.max(0, Number(currentItem.stockQuantity) - qtyToDeduct)
              await tx.update(inventoryItems)
                .set({ stockQuantity: newQty.toString(), updatedAt: new Date() })
                .where(eq(inventoryItems.id, itemId))
            }
          }
          // Delete related records for this chunk
          await tx.delete(partyLedgers).where(inArray(partyLedgers.referenceId, chunk))
          await tx.delete(payments).where(inArray(payments.billId, chunk))
          await tx.delete(billItems).where(inArray(billItems.billId, chunk))
          await tx.delete(taxDetails).where(inArray(taxDetails.billId, chunk))
          await tx.delete(bills).where(inArray(bills.id, chunk))
        }
      })
      return reply.code(200).send({ success: true, message: "All purchase records deleted successfully" })
    } catch (error: any) {
      request.log.error(error)
      return reply.code(500).send({ error: "Failed to delete all purchases" })
    }
  }

  fastify.delete("/all", { preHandler: requireDeletePassword }, deleteAllPurchasesHandler)
  fastify.delete("/", { preHandler: requireDeletePassword }, deleteAllPurchasesHandler)

  // DELETE purchase
  fastify.delete("/:id", { preHandler: requireDeletePassword }, async (request: any, reply) => {
    try {
      const billId = (request.params.id || "").trim()
      if (!billId) return reply.code(400).send({ error: "Invalid bill ID format" })
      let billFound = false
      await db.transaction(async (tx: any) => {
        const [bill] = await tx.select().from(bills).where(and(eq(bills.id, billId), eq(bills.type, "purchase")))
        if (!bill) {
          return
        }
        billFound = true
        const items = await tx.select().from(billItems).where(eq(billItems.billId, billId))
        const deltas = new Map<string, number>()
        for (const item of items) {
          if (item.itemId && item.quantity) {
            const prev = deltas.get(item.itemId) || 0
            deltas.set(item.itemId, prev + Number(item.quantity))
          }
        }
        const deltaIds = Array.from(deltas.keys())
        if (deltaIds.length > 0) {
          const currentItems = await tx.select({
            id: inventoryItems.id,
            stockQuantity: inventoryItems.stockQuantity
          })
          .from(inventoryItems)
          .where(inArray(inventoryItems.id, deltaIds))

          for (const currentItem of currentItems) {
            const qtyToSubtract = deltas.get(currentItem.id) || 0
            const newQty = Number(currentItem.stockQuantity) - qtyToSubtract
            await tx.update(inventoryItems).set({ stockQuantity: newQty.toString(), updatedAt: new Date() }).where(eq(inventoryItems.id, currentItem.id))
          }
        }
        await tx.delete(partyLedgers).where(eq(partyLedgers.referenceId, billId))
        await tx.delete(payments).where(eq(payments.billId, billId))
        await tx.delete(billItems).where(eq(billItems.billId, billId))
        await tx.delete(taxDetails).where(eq(taxDetails.billId, billId))
        await tx.delete(bills).where(eq(bills.id, billId))
      })
      if (!billFound) {
        return reply.code(404).send({ error: "Purchase bill not found" })
      }
      return reply.code(200).send({ success: true, message: "Purchase bill deleted successfully" })
    } catch (error: any) {
      request.log.error(error)
      return reply.code(500).send({ error: error?.message || "Failed to delete purchase" })
    }
  })
}
