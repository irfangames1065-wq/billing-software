import type { FastifyPluginAsync } from "fastify"
import { db } from "../db/connection.js"
import { bills, billItems, taxDetails, inventoryItems, partyLedgers, payments, parties, ewayBills, ewayBillLogs } from "../db/schema.js"
import { getAndIncrementBillNumber } from "../utils/billNumbering.js"
import { createBillPayloadSchema } from "../shared/schema.js"
import { withIdempotency } from "../utils/idempotency.js"
import { requireDeletePassword } from "../plugins/auth.js"
import { eq, desc, asc, inArray, and } from "drizzle-orm"
import { v4 as uuidv4 } from "uuid"

export const salesRoutes: FastifyPluginAsync = async (fastify, opts) => {
  // GET all sales
  fastify.get("/", async (request: any, reply) => {
    try {
      const page = parseInt(request.query.page) || 1
      const limit = parseInt(request.query.limit) || 1000
      const offset = (page - 1) * limit
      
      const allSales = await db.select().from(bills)
        .where(
          and(
            eq(bills.type, "sale"),
            inArray(bills.billClass, ["tax", "rough"])
          )
        )
        .orderBy(desc(bills.createdAt))
        .limit(limit)
        .offset(offset)

      if (allSales.length === 0) {
        return reply.code(200).header("Content-Type", "application/json; charset=utf-8").send([])
      }

      const billIds = allSales.map(b => b.id)
      const partyIds = allSales.map(b => b.partyId).filter(Boolean) as string[]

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

      const result = allSales.map(sale => {
        const partyObj = allParties.find(p => p.id === sale.partyId) || null
        let safeBankDetails = sale.bankDetails
        if (typeof safeBankDetails === "string") {
          try {
            safeBankDetails = JSON.parse(safeBankDetails)
          } catch {
            safeBankDetails = null
          }
        }
        return {
          ...sale,
          bankDetails: safeBankDetails,
          // Snapshot party details if available, otherwise fallback to party master
          partyName: sale.partyName || partyObj?.name || null,
          partyAddress: sale.partyAddress || partyObj?.address || null,
          party: partyObj,
          items: items.filter(i => i.billId === sale.id),
          taxDetails: allTaxDetails.filter(t => t.billId === sale.id)
        }
      })
      return reply.code(200).header("Content-Type", "application/json; charset=utf-8").send(result)
    } catch (e) {
      request.log.error(e)
      return reply.code(500).header("Content-Type", "application/json; charset=utf-8").send({ error: "Failed to get sales", data: [] })
    }
  })

  // POST create sale (With idempotency support to prevent duplicate bill creation)
  fastify.post("/", async (request: any, reply) => {
    try {
      const payload = createBillPayloadSchema.parse(request.body)
      const idempotencyKey = (request.headers["x-idempotency-key"] as string) || payload.idempotencyKey

      const result = await withIdempotency(
        idempotencyKey,
        "sale",
        async () => {
          const billId = uuidv4()
          let finalBillNum = payload.bill.billNumber

          await db.transaction(async (tx: any) => {
            if (!finalBillNum || finalBillNum === "AUTO") {
              finalBillNum = await getAndIncrementBillNumber(tx, "sale", payload.bill.billClass)
            }

            const { paymentMode, ...billData } = payload.bill

            // If partyId is provided but partyName not specified in bill, retrieve it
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
              type: "sale",
            })

            // 2. Insert Items (Preserving exact display order) & Deduct Stock
            if (payload.items.length > 0) {
              const itemsToInsert = payload.items.map((item, idx) => ({
                id: uuidv4(),
                billId,
                ...item,
                displayOrder: typeof item.displayOrder === "number" ? item.displayOrder : idx,
                sortOrder: typeof item.sortOrder === "number" ? item.sortOrder : idx,
              }))
              
              await tx.insert(billItems).values(itemsToInsert)

              // Deduct Stock (Batch optimized: 1 SELECT instead of N)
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
                  const qtyToDeduct = stockDeltas.get(currentItem.id) || 0
                  const newQty = Number(currentItem.stockQuantity) - qtyToDeduct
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
                  type: "sale",
                  referenceId: billId,
                  debit: dueAmount.toString(),
                  balance: newBalance.toString(),
                  description: `Sales Bill ${finalBillNum}`,
                })
              }
            }

            // 5. Insert Payment if advance paid
            if (payload.bill.partyId && Number(payload.bill.amountPaid || 0) > 0) {
              await tx.insert(payments).values({
                id: uuidv4(),
                billId,
                partyId: payload.bill.partyId,
                type: "in",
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
        return reply.code(400).header("Content-Type", "application/json; charset=utf-8").send({ error: "Validation failed", details })
      }
      return reply.code(400).header("Content-Type", "application/json; charset=utf-8").send({ error: error.message || "Invalid payload or database error" })
    }
  })

  // PUT update existing sale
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

        // 2. Revert previous stock deductions for old items (Batch optimized)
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
            const qtyToAdd = oldStockDeltas.get(currentItem.id) || 0
            const revertedQty = Number(currentItem.stockQuantity) + qtyToAdd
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
            billNumber: existingBill.billNumber, // Retain original bill number
            type: "sale",
            updatedAt: new Date(),
          })
          .where(eq(bills.id, billId))

        // 5. Insert New Items & Deduct New Stock
        if (payload.items.length > 0) {
          const itemsToInsert = payload.items.map((item, idx) => ({
            id: uuidv4(),
            billId,
            ...item,
            displayOrder: typeof item.displayOrder === "number" ? item.displayOrder : idx,
            sortOrder: typeof item.sortOrder === "number" ? item.sortOrder : idx,
          }))
          
          await tx.insert(billItems).values(itemsToInsert)

          // Deduct New Stock (Batch optimized)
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
              const qtyToDeduct = newStockDeltas.get(currentItem.id) || 0
              const newQty = Number(currentItem.stockQuantity) - qtyToDeduct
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
              type: "sale",
              referenceId: billId,
              debit: dueAmount.toString(),
              balance: newBalance.toString(),
              description: `Sales Bill ${existingBill.billNumber} (Updated)`,
            })
          }
        }

        // 8. Insert New Payment if advance paid
        if (payload.bill.partyId && Number(payload.bill.amountPaid || 0) > 0) {
          await tx.insert(payments).values({
            id: uuidv4(),
            billId,
            partyId: payload.bill.partyId,
            type: "in",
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
      return reply.code(400).send({ error: error.message || "Failed to update bill" })
    }
  })

  // GET single sale
  fastify.get("/:id", async (request: any, reply) => {
    try {
      const billId = (request.params.id || "").trim()
      if (!billId || billId.length !== 36) return reply.code(400).header("Content-Type", "application/json; charset=utf-8").send({ error: "Invalid bill ID format" })
      
      const [sale] = await db.select().from(bills).where(eq(bills.id, billId)).limit(1)
      if (!sale) return reply.code(404).header("Content-Type", "application/json; charset=utf-8").send({ error: "Bill not found" })

      const [partyList, taxList, paymentList, rawItems] = await Promise.all([
        sale.partyId ? db.select().from(parties).where(eq(parties.id, sale.partyId)).limit(1) : Promise.resolve([]),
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

      let safeBankDetails = sale.bankDetails
      if (typeof safeBankDetails === "string") {
        try {
          safeBankDetails = JSON.parse(safeBankDetails)
        } catch {
          safeBankDetails = null
        }
      }

      return reply.code(200).header("Content-Type", "application/json; charset=utf-8").send({
        ...sale,
        bankDetails: safeBankDetails,
        partyName: sale.partyName || party?.name || null,
        partyAddress: sale.partyAddress || party?.address || null,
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

  // DELETE sale
  fastify.delete("/:id", async (request: any, reply) => {
    try {
      const billId = (request.params.id || "").trim()
      if (!billId || billId.length !== 36) return reply.code(400).send({ error: "Invalid bill ID format" })
      
      await db.transaction(async (tx: any) => {
        const [bill] = await tx.select().from(bills).where(eq(bills.id, billId)).limit(1)
        if (bill) {
          const items = await tx.select().from(billItems).where(eq(billItems.billId, billId))
          // Re-add stock (Batch optimized)
          const revertDeltas = new Map<string, number>()
          for (const item of items) {
            if (item.itemId && item.quantity) {
              const prev = revertDeltas.get(item.itemId) || 0
              revertDeltas.set(item.itemId, prev + Number(item.quantity))
            }
          }
          const revertItemIds = Array.from(revertDeltas.keys())
          if (revertItemIds.length > 0) {
            const currentItems = await tx.select({
              id: inventoryItems.id,
              stockQuantity: inventoryItems.stockQuantity
            })
            .from(inventoryItems)
            .where(inArray(inventoryItems.id, revertItemIds))

            for (const currentItem of currentItems) {
              const qtyToAdd = revertDeltas.get(currentItem.id) || 0
              const newQty = Number(currentItem.stockQuantity) + qtyToAdd
              await tx.update(inventoryItems).set({ stockQuantity: newQty.toString(), updatedAt: new Date() }).where(eq(inventoryItems.id, currentItem.id))
            }
          }
          await tx.delete(partyLedgers).where(eq(partyLedgers.referenceId, billId))
          await tx.delete(payments).where(eq(payments.billId, billId))
        }

        await tx.delete(billItems).where(eq(billItems.billId, billId))
        await tx.delete(taxDetails).where(eq(taxDetails.billId, billId))
        await tx.delete(bills).where(eq(bills.id, billId))
      })
      
      return reply.code(200).send({ success: true })
    } catch (error) {
      request.log.error(error)
      return reply.code(500).send({ error: "Failed to delete sale" })
    }
  })
}
