import type { FastifyPluginAsync } from "fastify"
import { db } from "../db/connection.js"
import { parties, partyLedgers, bills, quotations, payments } from "../db/schema.js"
import { insertPartySchema } from "../shared/schema.js"
import { eq, desc, inArray } from "drizzle-orm"
import { v4 as uuidv4 } from "uuid"
import { requireDeletePassword } from "../plugins/auth.js"

export const partyRoutes: FastifyPluginAsync = async (fastify, opts) => {
  // GET all parties
  fastify.get("/", async (request, reply) => {
    const allParties = await db.query.parties.findMany()
    return allParties
  })

  // POST create party
  fastify.post("/", async (request, reply) => {
    try {
      const parsed = insertPartySchema.omit({ id: true, createdAt: true, updatedAt: true, deletedAt: true } as any).parse(request.body)
      const payload = {
        ...parsed,
        name: parsed.name || (parsed.nameTamil ? "" : "Unnamed Party"),
        nameTamil: parsed.nameTamil || null,
        customerType: parsed.customerType || "retailer",
        supplierType: parsed.supplierType || "retailer",
      }
      const partyId = uuidv4()
      
      await db.transaction(async (tx: any) => {
        await tx.insert(parties).values({
          id: partyId,
          ...payload,
        })
      })
      
      return reply.code(201).send({ success: true, id: partyId })
    } catch (error) {
      request.log.error(error)
      return reply.code(400).send({ error: "Invalid payload" })
    }
  })
  
  // GET party ledger
  fastify.get("/:id/ledger", async (request: any, reply) => {
    const partyId = request.params.id
    const ledger = await db.query.partyLedgers.findMany({
      where: eq(partyLedgers.partyId, partyId),
      orderBy: [desc(partyLedgers.transactionDate)],
    })
    return ledger
  })

  // PUT update party
  fastify.put("/:id", async (request: any, reply) => {
    try {
      const partyId = request.params.id
      const parsed = insertPartySchema.omit({ id: true, createdAt: true, updatedAt: true, deletedAt: true } as any).parse(request.body)
      const payload = {
        ...parsed,
        name: parsed.name || (parsed.nameTamil ? "" : "Unnamed Party"),
        nameTamil: parsed.nameTamil || null,
        customerType: parsed.customerType || "retailer",
        supplierType: parsed.supplierType || "retailer",
      }
      
      await db.update(parties)
        .set({ ...payload, updatedAt: new Date() } as any)
        .where(eq(parties.id, partyId))
        
      return reply.code(200).send({ success: true })
    } catch (error) {
      request.log.error(error)
      return reply.code(400).send({ error: "Invalid payload" })
    }
  })

  // DELETE all parties (optionally filtered by type=customer|supplier)
  const deleteAllPartiesHandler = async (request: any, reply: any) => {
    try {
      const rawType = request.query?.type || request.params?.type || request.body?.type
      const normalizedType = rawType && typeof rawType === "string" ? rawType.trim().toLowerCase() : null
      const targetType = normalizedType === "customer" || normalizedType === "customers"
        ? "customer"
        : normalizedType === "supplier" || normalizedType === "suppliers"
          ? "supplier"
          : null
      const whereCondition = targetType ? eq(parties.type, targetType) : undefined
      const targetLabel = targetType === "customer" ? "Customers" : targetType === "supplier" ? "Suppliers" : "Parties"

      await db.transaction(async (tx: any) => {
        const matchingParties = whereCondition
          ? await tx.select({ id: parties.id }).from(parties).where(whereCondition)
          : await tx.select({ id: parties.id }).from(parties)
        if (!matchingParties || matchingParties.length === 0) {
          return
        }
        const partyIds = matchingParties.map((p: any) => p.id)
        const chunkSize = 100
        for (let i = 0; i < partyIds.length; i += chunkSize) {
          const chunk = partyIds.slice(i, i + chunkSize)
          await tx.update(bills).set({ partyId: null }).where(inArray(bills.partyId, chunk))
          await tx.update(quotations).set({ customerId: null }).where(inArray(quotations.customerId, chunk))
          await tx.update(payments).set({ partyId: null }).where(inArray(payments.partyId, chunk))
          await tx.delete(partyLedgers).where(inArray(partyLedgers.partyId, chunk))
          await tx.delete(parties).where(inArray(parties.id, chunk))
        }
      })
      return reply.code(200).send({
        success: true,
        message: `All ${targetLabel} deleted successfully`
      })
    } catch (error: any) {
      request.log.error(error)
      return reply.code(500).send({ error: "Failed to delete parties" })
    }
  }

  fastify.delete("/all", { preHandler: requireDeletePassword }, deleteAllPartiesHandler)
  fastify.delete("/all/:type", { preHandler: requireDeletePassword }, deleteAllPartiesHandler)
  fastify.delete("/", { preHandler: requireDeletePassword }, deleteAllPartiesHandler)

  // DELETE individual party
  fastify.delete("/:id", { preHandler: requireDeletePassword }, async (request: any, reply) => {
    try {
      const partyId = request.params.id
      await db.transaction(async (tx: any) => {
        await tx.update(bills).set({ partyId: null }).where(eq(bills.partyId, partyId))
        await tx.update(quotations).set({ customerId: null }).where(eq(quotations.customerId, partyId))
        await tx.update(payments).set({ partyId: null }).where(eq(payments.partyId, partyId))
        await tx.delete(partyLedgers).where(eq(partyLedgers.partyId, partyId))
        await tx.delete(parties).where(eq(parties.id, partyId))
      })
      return reply.code(200).send({ success: true, message: "Party deleted successfully" })
    } catch (error: any) {
      request.log.error(error)
      return reply.code(500).send({ error: "Failed to delete party" })
    }
  })
}
