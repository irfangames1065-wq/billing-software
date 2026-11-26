import type { FastifyPluginAsync } from "fastify"
import { db } from "../db/connection.js"
import { inventoryItems, inventoryCategories, billItems, users, settings } from "../db/schema.js"
import { insertInventoryItemSchema, insertInventoryCategorySchema } from "../shared/schema.js"
import { eq, asc, desc, sql, inArray, and, isNull } from "drizzle-orm"
import { v4 as uuidv4 } from "uuid"
import { authenticate, requireDeletePassword } from "../plugins/auth.js"
import bcrypt from "bcryptjs"

async function verifyStockPassword(request: any, reply: any, actionName: string = "modify"): Promise<boolean> {
  await authenticate(request, reply)
  if (reply.sent) return false

  let password = request.body?.password
  if (!password && request.headers["x-stock-password"]) {
    try {
      password = decodeURIComponent(String(request.headers["x-stock-password"]))
    } catch {
      password = String(request.headers["x-stock-password"])
    }
  }
  if (!password && request.headers["x-user-password"]) {
    password = String(request.headers["x-user-password"])
  }

  if (!password || typeof password !== "string" || !password.trim()) {
    reply.status(403).send({
      error: `Password verification is required to ${actionName} Opening Stock.`,
      code: "PASSWORD_REQUIRED_FOR_STOCK"
    })
    return false
  }

  const passwordHash = request.user?.passwordHash
  if (!passwordHash) {
    reply.status(401).send({
      error: "Authenticated user not found or session invalid.",
      code: "USER_NOT_FOUND"
    })
    return false
  }

  const isValid = await bcrypt.compare(password.trim(), passwordHash)
  if (!isValid) {
    reply.status(403).send({
      error: `Incorrect password. Opening Stock ${actionName} rejected.`,
      code: "INVALID_STOCK_PASSWORD"
    })
    return false
  }

  return true
}

export async function cleanupDuplicateCategories() {
  try {
    const allCategories = await db.query.inventoryCategories.findMany({
      orderBy: [asc(inventoryCategories.sortOrder), asc(inventoryCategories.createdAt)]
    })

    const grouped = new Map<string, any[]>()
    for (const cat of allCategories) {
      const nameKey = (cat.name || "").trim().toLowerCase()
      if (!nameKey) continue
      if (!grouped.has(nameKey)) {
        grouped.set(nameKey, [])
      }
      grouped.get(nameKey)!.push(cat)
    }

    for (const [nameKey, catList] of grouped.entries()) {
      if (catList.length > 1) {
        const firstCat = catList[0]
        if (!firstCat) continue

        let canonical = firstCat
        if (nameKey === "general") {
          const seedGeneral = catList.find((c: any) => c.id === "8723e8bf-5656-4104-8527-e35a43bdb859")
          if (seedGeneral) canonical = seedGeneral
        }

        const duplicateIds = catList.filter((c: any) => c.id !== canonical.id).map((c: any) => c.id)
        for (const dupId of duplicateIds) {
          await db.update(inventoryItems)
            .set({ categoryId: canonical.id })
            .where(eq(inventoryItems.categoryId, dupId))
          await db.delete(inventoryCategories).where(eq(inventoryCategories.id, dupId))
        }
      }
    }

    const generalCat = await db.query.inventoryCategories.findFirst({
      where: sql`LOWER(TRIM(${inventoryCategories.name})) = 'general'`
    })
    if (generalCat) {
      await db.update(inventoryItems)
        .set({ categoryId: generalCat.id })
        .where(eq(inventoryItems.categoryId, "general"))
    }
  } catch (err) {
    console.warn("Category deduplication note:", err)
  }
}

export const inventoryRoutes: FastifyPluginAsync = async (fastify, opts) => {
  // GET all inventory items
  fastify.get("/", async (request, reply) => {
    const items = await db.query.inventoryItems.findMany({
      orderBy: [asc(inventoryItems.sortOrder), asc(inventoryItems.name)]
    })
    return items
  })

  // POST create inventory item
  fastify.post("/", async (request: any, reply) => {
    try {
      const payload = insertInventoryItemSchema.omit({ id: true, createdAt: true, updatedAt: true, deletedAt: true } as any).parse(request.body)
      const stockQty = payload.stockQuantity !== undefined && payload.stockQuantity !== null ? Number(payload.stockQuantity) : 0
      if (stockQty > 0) {
        const verified = await verifyStockPassword(request, reply, "set")
        if (!verified || reply.sent) return
      }

      const itemId = uuidv4()
      let finalCategoryId: string | undefined = payload.categoryId
      if (finalCategoryId === "general" || !finalCategoryId) {
        const generalCat = await db.query.inventoryCategories.findFirst({
          where: sql`LOWER(TRIM(${inventoryCategories.name})) = 'general'`
        })
        if (generalCat) {
          finalCategoryId = generalCat.id
        }
      }

      let nextSortOrder: number | undefined = payload.sortOrder
      if (nextSortOrder === undefined || nextSortOrder === null) {
        const lastItem = await db.query.inventoryItems.findFirst({
          orderBy: [desc(inventoryItems.sortOrder)],
        })
        nextSortOrder = (lastItem?.sortOrder ?? 0) + 1
      }

      await db.insert(inventoryItems).values({
        id: itemId,
        ...payload,
        categoryId: finalCategoryId,
        sortOrder: nextSortOrder,
      } as any)

      // Automatically place newly added item at the end of its category in custom order setting
      try {
        const settingKey = "inventory_custom_item_order"
        const rows = await db.select().from(settings).where(eq(settings.key, settingKey)).limit(1)
        if (rows.length > 0 && rows[0]?.value) {
          let val: any = rows[0].value
          if (typeof val === "string") {
            try { val = JSON.parse(val) } catch {}
          }
          if (typeof val === "object" && val !== null) {
            let updated = false
            if (finalCategoryId && Array.isArray(val[finalCategoryId])) {
              if (!val[finalCategoryId].includes(itemId)) {
                val[finalCategoryId].push(itemId)
                updated = true
              }
            }
            if (Array.isArray(val["all"]) && !val["all"].includes(itemId)) {
              val["all"].push(itemId)
              updated = true
            }
            if (payload.isFeatured && Array.isArray(val["featured"]) && !val["featured"].includes(itemId)) {
              val["featured"].push(itemId)
              updated = true
            }
            if (updated) {
              await db.update(settings).set({ value: val }).where(eq(settings.key, settingKey))
            }
          }
        }
      } catch (_) {}

      return reply.code(201).send({ success: true, id: itemId })
    } catch (error) {
      request.log.error(error)
      return reply.code(400).send({ error: "Invalid payload" })
    }
  })

  // PUT update inventory item
  fastify.put("/:id", async (request: any, reply) => {
    try {
      const itemId = request.params.id
      const payload = insertInventoryItemSchema.omit({ id: true, createdAt: true, updatedAt: true, deletedAt: true } as any).partial().parse(request.body)
      const existingItem = await db.query.inventoryItems.findFirst({
        where: eq(inventoryItems.id, itemId)
      })
      if (!existingItem) {
        return reply.code(404).send({ error: "Item not found" })
      }

      const isStockModified = payload.stockQuantity !== undefined &&
        payload.stockQuantity !== null &&
        Number(payload.stockQuantity) !== Number(existingItem.stockQuantity)
      if (isStockModified) {
        const verified = await verifyStockPassword(request, reply, "modify")
        if (!verified || reply.sent) return
      }

      let finalCategoryId: string | undefined = payload.categoryId
      if (finalCategoryId === "general") {
        const generalCat = await db.query.inventoryCategories.findFirst({
          where: sql`LOWER(TRIM(${inventoryCategories.name})) = 'general'`
        })
        if (generalCat) {
          finalCategoryId = generalCat.id
        }
      }

      await db.update(inventoryItems)
        .set({
          ...payload,
          ...(payload.categoryId !== undefined ? { categoryId: finalCategoryId } : {}),
          updatedAt: new Date()
        })
        .where(eq(inventoryItems.id, itemId))

      return reply.code(200).send({ success: true })
    } catch (error) {
      request.log.error(error)
      return reply.code(400).send({ error: "Invalid payload" })
    }
  })

  // DELETE /all/:itemType - Bulk delete all items of a specific type (purchase | sale)
  fastify.delete("/all/:itemType", { preHandler: requireDeletePassword }, async (request: any, reply) => {
    try {
      const rawType = request.params.itemType || request.query?.itemType
      if (!rawType || typeof rawType !== "string") {
        return reply.code(400).send({ error: "Item type is required ('purchase' or 'sale')" })
      }
      const normalizedType = rawType.trim().toLowerCase()
      const targetType = normalizedType === "purchase" || normalizedType === "purchases"
        ? "purchase"
        : normalizedType === "sale" || normalizedType === "sales"
          ? "sale"
          : null
      if (!targetType) {
        return reply.code(400).send({ error: "Invalid item type. Must be 'purchase' or 'sale'." })
      }
      const targetLabel = targetType === "sale" ? "Sales Items" : "Purchase Items"

      const targetItems = await db.select({ id: inventoryItems.id })
        .from(inventoryItems)
        .where(eq(inventoryItems.itemType, targetType))

      if (targetItems.length === 0) {
        return reply.code(200).send({
          success: true,
          count: 0,
          message: `No ${targetLabel} found to delete.`
        })
      }

      const targetIds = targetItems.map(i => i.id)

      await db.transaction(async (tx: any) => {
        if (targetIds.length > 0) {
          const chunkSize = 200
          for (let i = 0; i < targetIds.length; i += chunkSize) {
            const chunk = targetIds.slice(i, i + chunkSize)
            await tx.update(billItems)
              .set({ itemId: null })
              .where(inArray(billItems.itemId, chunk))
          }
        }
        await tx.delete(inventoryItems)
          .where(eq(inventoryItems.itemType, targetType))
      })

      return reply.code(200).send({
        success: true,
        count: targetIds.length,
        message: `All ${targetIds.length} ${targetLabel} deleted successfully.`
      })
    } catch (error: any) {
      request.log.error(error)
      return reply.code(500).send({ error: "Failed to delete items: " + (error.message || "Unknown error") })
    }
  })

  // DELETE /all - Support query parameter ?itemType=purchase|sale as well
  fastify.delete("/all", { preHandler: requireDeletePassword }, async (request: any, reply) => {
    try {
      const rawType = request.query?.itemType || request.body?.itemType
      if (!rawType || typeof rawType !== "string") {
        return reply.code(400).send({ error: "Item type is required ('purchase' or 'sale')" })
      }
      const normalizedType = rawType.trim().toLowerCase()
      const targetType = normalizedType === "purchase" || normalizedType === "purchases"
        ? "purchase"
        : normalizedType === "sale" || normalizedType === "sales"
          ? "sale"
          : null
      if (!targetType) {
        return reply.code(400).send({ error: "Invalid item type. Must be 'purchase' or 'sale'." })
      }
      const targetLabel = targetType === "sale" ? "Sales Items" : "Purchase Items"

      const targetItems = await db.select({ id: inventoryItems.id })
        .from(inventoryItems)
        .where(eq(inventoryItems.itemType, targetType))

      if (targetItems.length === 0) {
        return reply.code(200).send({
          success: true,
          count: 0,
          message: `No ${targetLabel} found to delete.`
        })
      }

      const targetIds = targetItems.map(i => i.id)

      await db.transaction(async (tx: any) => {
        if (targetIds.length > 0) {
          const chunkSize = 200
          for (let i = 0; i < targetIds.length; i += chunkSize) {
            const chunk = targetIds.slice(i, i + chunkSize)
            await tx.update(billItems)
              .set({ itemId: null })
              .where(inArray(billItems.itemId, chunk))
          }
        }
        await tx.delete(inventoryItems)
          .where(eq(inventoryItems.itemType, targetType))
      })

      return reply.code(200).send({
        success: true,
        count: targetIds.length,
        message: `All ${targetIds.length} ${targetLabel} deleted successfully.`
      })
    } catch (error: any) {
      request.log.error(error)
      return reply.code(500).send({ error: "Failed to delete items: " + (error.message || "Unknown error") })
    }
  })

  // DELETE single inventory item
  fastify.delete("/:id", { preHandler: requireDeletePassword }, async (request: any, reply) => {
    try {
      const itemId = request.params.id
      await db.transaction(async (tx: any) => {
        await tx.update(billItems).set({ itemId: null }).where(eq(billItems.itemId, itemId))
        await tx.delete(inventoryItems).where(eq(inventoryItems.id, itemId))
      })

      try {
        const settingKey = "inventory_custom_item_order"
        const rows = await db.select().from(settings).where(eq(settings.key, settingKey)).limit(1)
        if (rows.length > 0 && rows[0]?.value) {
          let val: any = rows[0].value
          if (typeof val === "string") {
            try { val = JSON.parse(val) } catch {}
          }
          if (typeof val === "object" && val !== null) {
            let changed = false
            for (const key of Object.keys(val)) {
              if (Array.isArray(val[key]) && val[key].includes(itemId)) {
                val[key] = val[key].filter((id: string) => id !== itemId)
                changed = true
              }
            }
            if (changed) {
              await db.update(settings).set({ value: val }).where(eq(settings.key, settingKey))
            }
          }
        }
      } catch (cleanupErr) {
        request.log.warn({ cleanupErr }, "Failed to clean up deleted item from custom order setting")
      }

      return reply.code(200).send({ success: true })
    } catch (error) {
      request.log.error(error)
      return reply.code(500).send({ error: "Failed to delete inventory item" })
    }
  })

  // GET custom item order across categories
  fastify.get("/custom-order", async (request, reply) => {
    try {
      const settingKey = "inventory_custom_item_order"
      const rows = await db.select().from(settings).where(eq(settings.key, settingKey)).limit(1)
      if (rows.length === 0 || !rows[0]?.value) {
        return reply.code(200).send({ order: {} })
      }
      let val: any = rows[0].value
      if (typeof val === "string") {
        try { val = JSON.parse(val) } catch {}
      }
      return reply.code(200).send({ order: typeof val === "object" && val !== null ? val : {} })
    } catch (error) {
      request.log.error(error)
      return reply.code(500).send({ error: "Failed to fetch custom item order" })
    }
  })

  // PUT custom item order for a specific category tab or all tabs
  fastify.put("/custom-order", async (request: any, reply) => {
    try {
      const { categoryTab, itemIds } = request.body
      if (!categoryTab || !Array.isArray(itemIds)) {
        return reply.code(400).send({ error: "Invalid categoryTab or itemIds" })
      }
      const settingKey = "inventory_custom_item_order"
      const rows = await db.select().from(settings).where(eq(settings.key, settingKey)).limit(1)
      let currentOrder: any = {}
      if (rows.length > 0 && rows[0]?.value) {
        let val: any = rows[0].value
        if (typeof val === "string") {
          try { val = JSON.parse(val) } catch {}
        }
        if (typeof val === "object" && val !== null) {
          currentOrder = val
        }
      }

      currentOrder[categoryTab] = itemIds
      if (rows.length === 0) {
        await db.insert(settings).values({
          id: uuidv4(),
          key: settingKey,
          value: currentOrder,
        })
      } else {
        await db.update(settings).set({ value: currentOrder }).where(eq(settings.key, settingKey))
      }

      if (Array.isArray(itemIds) && itemIds.length > 0) {
        const validIds = itemIds.filter(Boolean);
        if (validIds.length > 0) {
          await db.transaction(async (tx: any) => {
            const cases = validIds.map((id: string, i: number) => `WHEN '${id.replace(/['\\]/g, "")}' THEN ${i}`).join(' ');
            const quotedIds = validIds.map((id: string) => `'${id.replace(/['\\]/g, "")}'`).join(',');
            await tx.execute(sql.raw(`UPDATE \`inventory_items\` SET \`sort_order\` = CASE \`id\` ${cases} END, \`updated_at\` = NOW() WHERE \`id\` IN (${quotedIds})`));
          });
        }
      }

      return reply.code(200).send({ success: true, order: currentOrder })
    } catch (error) {
      request.log.error(error)
      return reply.code(500).send({ error: "Failed to update custom item order" })
    }
  })

  // PUT reorder inventory items (optimized: single atomic batch update)
  fastify.put("/reorder", async (request: any, reply) => {
    try {
      const { items } = request.body as { items: { id: string, sortOrder: number }[] }
      if (Array.isArray(items) && items.length > 0) {
        const validItems = items.filter(it => it && it.id);
        if (validItems.length > 0) {
          await db.transaction(async (tx: any) => {
            const cases = validItems.map(it => `WHEN '${it.id.replace(/['\\]/g, "")}' THEN ${Number(it.sortOrder) || 0}`).join(' ');
            const quotedIds = validItems.map(it => `'${it.id.replace(/['\\]/g, "")}'`).join(',');
            await tx.execute(sql.raw(`UPDATE \`inventory_items\` SET \`sort_order\` = CASE \`id\` ${cases} END, \`updated_at\` = NOW() WHERE \`id\` IN (${quotedIds})`));
          });
        }
      }
      return reply.code(200).send({ success: true })
    } catch (error) {
      request.log.error(error)
      return reply.code(400).send({ error: "Invalid payload" })
    }
  })

  // GET all categories (optimized: duplicate cleanup is handled once on migration)
  fastify.get("/categories", async (request, reply) => {
    const categories = await db.query.inventoryCategories.findMany({
      orderBy: [asc(inventoryCategories.sortOrder), asc(inventoryCategories.name)]
    })
    const seen = new Set<string>()
    const deduplicated = []
    for (const cat of categories) {
      const key = (cat.name || "").trim().toLowerCase()
      if (!seen.has(key)) {
        seen.add(key)
        deduplicated.push(cat)
      }
    }
    return deduplicated
  })

  // POST create category
  fastify.post("/categories", async (request: any, reply) => {
    try {
      const payload = insertInventoryCategorySchema.omit({ id: true, createdAt: true, updatedAt: true, deletedAt: true } as any).parse(request.body)
      const trimmedName = (payload.name || "").trim()
      if (!trimmedName) {
        return reply.code(400).send({ error: "Category name is required" })
      }

      const existing = await db.query.inventoryCategories.findFirst({
        where: sql`LOWER(TRIM(${inventoryCategories.name})) = LOWER(TRIM(${trimmedName}))`
      })
      if (existing) {
        return reply.code(200).send({ success: true, id: existing.id, message: "Category already exists" })
      }

      const categoryId = uuidv4()
      await db.insert(inventoryCategories).values({
        id: categoryId,
        ...payload,
        name: trimmedName,
      })
      return reply.code(201).send({ success: true, id: categoryId })
    } catch (error) {
      request.log.error(error)
      return reply.code(400).send({ error: "Invalid payload" })
    }
  })

  // GET usage count for an inventory category
  fastify.get("/categories/:id/usage", async (request: any, reply) => {
    try {
      const categoryId = request.params.id
      const category = await db.query.inventoryCategories.findFirst({
        where: eq(inventoryCategories.id, categoryId)
      })
      if (!category) {
        return reply.code(404).send({ error: "Category not found" })
      }
      const isDefault = (category.name || "").trim().toLowerCase() === "general"
      const [usageResult] = await db
        .select({ count: sql`count(*)` })
        .from(inventoryItems)
        .where(and(eq(inventoryItems.categoryId, categoryId), isNull(inventoryItems.deletedAt)))
      const count = Number((usageResult as any)?.count || 0)
      return reply.code(200).send({
        id: categoryId,
        name: category.name,
        count,
        inUse: count > 0,
        isDefault,
        canDelete: !isDefault && count === 0
      })
    } catch (error) {
      request.log.error(error)
      return reply.code(500).send({ error: "Failed to check category usage" })
    }
  })

  // PUT update category
  fastify.put("/categories/:id", async (request: any, reply) => {
    try {
      const categoryId = request.params.id
      const rawName = (request.body?.name || "").trim()
      if (!rawName) {
        return reply.code(400).send({ error: "Category name is required" })
      }
      const existingCat = await db.query.inventoryCategories.findFirst({
        where: eq(inventoryCategories.id, categoryId)
      })
      if (!existingCat) {
        return reply.code(404).send({ error: "Category not found" })
      }

      const duplicate = await db
        .select({ id: inventoryCategories.id })
        .from(inventoryCategories)
        .where(and(sql`LOWER(TRIM(${inventoryCategories.name})) = LOWER(TRIM(${rawName}))`, sql`${inventoryCategories.id} != ${categoryId}`, isNull(inventoryCategories.deletedAt)))
        .limit(1)
      if (duplicate.length > 0) {
        return reply.code(400).send({ error: "Category name already exists" })
      }

      const payload = insertInventoryCategorySchema.omit({ id: true, createdAt: true, updatedAt: true, deletedAt: true } as any).partial().parse(request.body)
      await db.update(inventoryCategories)
        .set({ ...payload, name: rawName, updatedAt: new Date() })
        .where(eq(inventoryCategories.id, categoryId))

      return reply.code(200).send({
        success: true,
        id: categoryId,
        name: rawName,
        nameTamil: payload.nameTamil !== undefined ? payload.nameTamil : existingCat.nameTamil,
        scope: payload.scope || existingCat.scope
      })
    } catch (error) {
      request.log.error(error)
      return reply.code(400).send({ error: "Invalid payload" })
    }
  })

  // DELETE category
  fastify.delete("/categories/:id", async (request: any, reply) => {
    try {
      const categoryId = request.params.id
      const body = request.body || {}
      const reassignToId = (body.reassignToId || request.query?.reassignToId || "").trim()
      const category = await db.query.inventoryCategories.findFirst({
        where: eq(inventoryCategories.id, categoryId)
      })
      if (!category) {
        return reply.code(404).send({ error: "Category not found" })
      }
      if ((category.name || "").trim().toLowerCase() === "general") {
        return reply.code(400).send({ error: "Default 'General' category cannot be deleted." })
      }
      const [usageResult] = await db
        .select({ count: sql`count(*)` })
        .from(inventoryItems)
        .where(and(eq(inventoryItems.categoryId, categoryId), isNull(inventoryItems.deletedAt)))
      const count = Number((usageResult as any)?.count || 0)
      if (count > 0) {
        if (reassignToId && reassignToId !== categoryId) {
          const targetCategory = await db.query.inventoryCategories.findFirst({
            where: and(eq(inventoryCategories.id, reassignToId), isNull(inventoryCategories.deletedAt))
          })
          if (!targetCategory) {
            return reply.code(400).send({ error: "Reassignment target category not found" })
          }
          await db
            .update(inventoryItems)
            .set({ categoryId: reassignToId, updatedAt: new Date() })
            .where(and(eq(inventoryItems.categoryId, categoryId), isNull(inventoryItems.deletedAt)))
          await db.delete(inventoryCategories).where(eq(inventoryCategories.id, categoryId))
          return reply.code(200).send({
            success: true,
            reassigned: true,
            reassignedCount: count,
            message: `Category deleted and ${count} item(s) reassigned to '${targetCategory.name}'.`
          })
        }
        return reply.code(400).send({
          error: `Category is currently in use by ${count} inventory item(s). Please reassign items or remove them first.`,
          inUse: true,
          count
        })
      }

      await db.delete(inventoryCategories).where(eq(inventoryCategories.id, categoryId))
      return reply.code(200).send({ success: true, message: "Category deleted successfully" })
    } catch (error) {
      request.log.error(error)
      return reply.code(500).send({ error: "Failed to delete category" })
    }
  })

  // PUT reorder categories
  fastify.put("/categories/reorder", async (request: any, reply) => {
    try {
      const { categories } = request.body
      for (const cat of categories) {
        await db.update(inventoryCategories)
          .set({ sortOrder: cat.sortOrder, updatedAt: new Date() })
          .where(eq(inventoryCategories.id, cat.id))
      }
      return reply.code(200).send({ success: true })
    } catch (error) {
      request.log.error(error)
      return reply.code(400).send({ error: "Invalid payload" })
    }
  })
}
