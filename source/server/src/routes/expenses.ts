import type { FastifyPluginAsync } from "fastify"
import { db } from "../db/connection.js"
import { expenses, expenseCategories } from "../db/schema.js"
import { insertExpenseSchema } from "../shared/schema.js"
import { desc, sql, eq, isNull, and, isNotNull, ne } from "drizzle-orm"
import { v4 as uuidv4 } from "uuid"
import { requireDeletePassword } from "../plugins/auth.js"

export const expenseRoutes: FastifyPluginAsync = async (fastify, opts) => {
  // GET all expenses
  fastify.get("/", async (request, reply) => {
    const rawExpenses = await db
      .select({
        id: expenses.id,
        categoryId: expenses.categoryId,
        date: expenses.date,
        amount: expenses.amount,
        paymentMode: expenses.paymentMode,
        description: expenses.description,
        createdAt: expenses.createdAt,
        category: {
          id: expenseCategories.id,
          name: expenseCategories.name,
          nameTamil: expenseCategories.nameTamil
        }
      })
      .from(expenses)
      .leftJoin(expenseCategories, eq(expenses.categoryId, expenseCategories.id))
      .where(isNull(expenses.deletedAt))
      .orderBy(desc(expenses.date))
      .limit(100);
      
    return rawExpenses;
  })

  // GET distinct expense descriptions for autocomplete
  fastify.get("/descriptions", async (request: any, reply) => {
    try {
      const q = typeof request.query?.q === "string" ? request.query.q.trim().toLowerCase() : ""
      const allExpenses = await db
        .select({ description: expenses.description })
        .from(expenses)
        .where(isNull(expenses.deletedAt))
        .orderBy(desc(expenses.createdAt))
        .limit(250)

      const seen = new Set<string>()
      const results: string[] = []

      for (const item of allExpenses) {
        if (!item.description) continue
        const trimmed = item.description.trim()
        if (!trimmed) continue
        const lower = trimmed.toLowerCase()
        if (q && !lower.includes(q)) continue
        if (!seen.has(lower)) {
          seen.add(lower)
          results.push(trimmed)
        }
        if (results.length >= 50) break
      }

      return results
    } catch (e: any) {
      request.log.error(e)
      return reply.code(500).send({ error: "Failed to fetch descriptions" })
    }
  })

  // POST create expense
  fastify.post("/", async (request, reply) => {
    try {
      const body: any = request.body;
      if (body.date) {
        body.date = new Date(body.date);
      }
      const payload = insertExpenseSchema.omit({ id: true, createdAt: true, updatedAt: true, deletedAt: true } as any).parse(body)
      
      await db.insert(expenses).values({
        id: uuidv4(),
        ...payload,
      } as any)
      
      return reply.code(201).send({ success: true })
    } catch (error: any) {
      request.log.error(error)
      return reply.code(400).send({ error: "Invalid payload", details: error.errors || error.message })
    }
  })

  // GET all expense categories
  fastify.get("/categories", async (request, reply) => {
    const rawCategories = await db
      .select({
        id: expenseCategories.id,
        name: expenseCategories.name,
        nameTamil: expenseCategories.nameTamil,
      })
      .from(expenseCategories)
      .where(isNull(expenseCategories.deletedAt))
      .orderBy(expenseCategories.name);

    const seen = new Set<string>();
    const uniqueCategories: any[] = [];
    for (const cat of rawCategories) {
      const key = (cat.name || "").trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      uniqueCategories.push(cat);
    }

    // Optimized: Only seed default categories if the table is completely empty
    if (uniqueCategories.length === 0) {
      const defaultCats = [
        { id: "e1a10000-0000-0000-0000-000000000005", name: "Miscellaneous", nameTamil: "இதர" },
        { id: "e1a10000-0000-0000-0000-000000000001", name: "Rent", nameTamil: "வாடகை" },
        { id: "e1a10000-0000-0000-0000-000000000002", name: "Salary", nameTamil: "சம்பளம்" },
        { id: "e1a10000-0000-0000-0000-000000000003", name: "Transport", nameTamil: "போக்குவரத்து" },
        { id: "e1a10000-0000-0000-0000-000000000004", name: "Utilities", nameTamil: "பயன்பாடுகள்" },
      ];

      for (const def of defaultCats) {
        try {
          await db.insert(expenseCategories).values({
            id: def.id,
            name: def.name,
            nameTamil: def.nameTamil,
          });
          uniqueCategories.push({
            id: def.id,
            name: def.name,
            nameTamil: def.nameTamil,
          });
        } catch (e) {
          // Ignore if exists
        }
      }
    }

    const defaultOrder = ["miscellaneous", "rent", "salary", "transport", "utilities"];
    uniqueCategories.sort((a, b) => {
      const aDef = defaultOrder.indexOf((a.name || "").toLowerCase());
      const bDef = defaultOrder.indexOf((b.name || "").toLowerCase());
      if (aDef !== -1 && bDef !== -1) return aDef - bDef;
      if (aDef !== -1) return -1;
      if (bDef !== -1) return 1;
      return (a.name || "").localeCompare(b.name || "");
    });

    return uniqueCategories;
  })

  // POST create custom expense category
  fastify.post("/categories", async (request: any, reply) => {
    try {
      const body = request.body || {};
      const rawName = (body.name || "").trim();
      if (!rawName) {
        return reply.code(400).send({ error: "Category name is required" });
      }

      const DEFAULT_NAMES = ["miscellaneous", "rent", "salary", "transport", "utilities"];
      if (DEFAULT_NAMES.includes(rawName.toLowerCase())) {
        return reply.code(400).send({ error: "Category name already exists" });
      }

      const existing = await db
        .select({
          id: expenseCategories.id,
          name: expenseCategories.name,
          nameTamil: expenseCategories.nameTamil,
        })
        .from(expenseCategories)
        .where(sql`LOWER(TRIM(${expenseCategories.name})) = LOWER(TRIM(${rawName}))`)
        .limit(1);

      if (existing.length > 0) {
        return reply.code(400).send({ error: "Category name already exists" });
      }

      const newId = uuidv4();
      await db.insert(expenseCategories).values({
        id: newId,
        name: rawName,
        nameTamil: body.nameTamil?.trim() || null,
      });

      return reply.code(201).send({ id: newId, name: rawName, nameTamil: body.nameTamil?.trim() || null });
    } catch (error) {
      request.log.error(error);
      return reply.code(500).send({ error: "Failed to create category" });
    }
  })

  // GET usage count for an expense category
  fastify.get("/categories/:id/usage", async (request: any, reply) => {
    try {
      const categoryId = request.params.id;
      const category = await db.query.expenseCategories.findFirst({
        where: eq(expenseCategories.id, categoryId)
      });
      if (!category) {
        return reply.code(404).send({ error: "Category not found" });
      }
      const DEFAULT_NAMES = ["miscellaneous", "rent", "salary", "transport", "utilities"];
      const isDefault = DEFAULT_NAMES.includes((category.name || "").toLowerCase());
      const [usageResult] = await db
        .select({ count: sql`count(*)` })
        .from(expenses)
        .where(and(eq(expenses.categoryId, categoryId), isNull(expenses.deletedAt)));
      const count = Number((usageResult as any)?.count || 0);

      return reply.code(200).send({
        id: categoryId,
        name: category.name,
        nameTamil: category.nameTamil,
        inUse: count > 0,
        count,
        isDefault,
        type: "expenses"
      });
    } catch (error) {
      request.log.error(error);
      return reply.code(500).send({ error: "Failed to check category usage" });
    }
  })

  // PUT update expense category
  fastify.put("/categories/:id", async (request: any, reply) => {
    try {
      const categoryId = request.params.id;
      const body = request.body || {};
      const rawName = (body.name || "").trim();
      const nameTamil = body.nameTamil !== undefined ? (body.nameTamil ? String(body.nameTamil).trim() : null) : undefined;
      if (!rawName) {
        return reply.code(400).send({ error: "Category name is required" });
      }
      const existingCat = await db.query.expenseCategories.findFirst({
        where: eq(expenseCategories.id, categoryId)
      });
      if (!existingCat) {
        return reply.code(404).send({ error: "Category not found" });
      }

      const duplicate = await db
        .select({ id: expenseCategories.id })
        .from(expenseCategories)
        .where(and(sql`LOWER(TRIM(${expenseCategories.name})) = LOWER(TRIM(${rawName}))`, sql`${expenseCategories.id} != ${categoryId}`, isNull(expenseCategories.deletedAt)))
        .limit(1);
      if (duplicate.length > 0) {
        return reply.code(400).send({ error: "Category name already exists" });
      }

      const updateData: any = {
        name: rawName,
        updatedAt: new Date()
      };
      if (nameTamil !== undefined) {
        updateData.nameTamil = nameTamil;
      }

      await db
        .update(expenseCategories)
        .set(updateData)
        .where(eq(expenseCategories.id, categoryId));

      return reply.code(200).send({
        success: true,
        id: categoryId,
        name: rawName,
        nameTamil: nameTamil !== undefined ? nameTamil : existingCat.nameTamil
      });
    } catch (error) {
      request.log.error(error);
      return reply.code(500).send({ error: "Failed to update category" });
    }
  })

  // DELETE expense category
  fastify.delete("/categories/:id", async (request: any, reply) => {
    try {
      const categoryId = request.params.id;
      const body = request.body || {};
      const reassignToId = (body.reassignToId || request.query?.reassignToId || "").trim();
      const category = await db.query.expenseCategories.findFirst({
        where: eq(expenseCategories.id, categoryId)
      });
      if (!category) {
        return reply.code(404).send({ error: "Category not found" });
      }

      const DEFAULT_NAMES = ["miscellaneous", "rent", "salary", "transport", "utilities"];
      if (DEFAULT_NAMES.includes((category.name || "").toLowerCase())) {
        return reply.code(400).send({ error: "Default system categories cannot be deleted." });
      }

      const [usageResult] = await db
        .select({ count: sql`count(*)` })
        .from(expenses)
        .where(and(eq(expenses.categoryId, categoryId), isNull(expenses.deletedAt)));
      const count = Number((usageResult as any)?.count || 0);

      if (count > 0) {
        if (reassignToId && reassignToId !== categoryId) {
          const targetCategory = await db.query.expenseCategories.findFirst({
            where: and(eq(expenseCategories.id, reassignToId), isNull(expenseCategories.deletedAt))
          });
          if (!targetCategory) {
            return reply.code(400).send({ error: "Reassignment target category not found" });
          }

          await db
            .update(expenses)
            .set({ categoryId: reassignToId, updatedAt: new Date() })
            .where(and(eq(expenses.categoryId, categoryId), isNull(expenses.deletedAt)));

          await db.delete(expenseCategories).where(eq(expenseCategories.id, categoryId));
          return reply.code(200).send({
            success: true,
            reassigned: true,
            reassignedCount: count,
            message: `Category deleted and ${count} expense(s) reassigned to '${targetCategory.name}'.`
          });
        }
        return reply.code(400).send({
          error: `Category is currently in use by ${count} expense record(s). Please reassign or delete them first.`,
          inUse: true,
          count
        });
      }

      await db.delete(expenseCategories).where(eq(expenseCategories.id, categoryId));
      return reply.code(200).send({ success: true, message: "Category deleted successfully" });
    } catch (error) {
      request.log.error(error);
      return reply.code(500).send({ error: "Failed to delete category" });
    }
  })

  // GET summary by category
  fastify.get("/summary/category", async (request, reply) => {
    const summary = await db
      .select({
        category: expenses.categoryId,
        totalAmount: sql<number>`SUM(${expenses.amount})`,
        count: sql<number>`COUNT(*)`,
      })
      .from(expenses)
      .groupBy(expenses.categoryId)
      .orderBy(desc(sql`SUM(${expenses.amount})`))

    return summary
  })

  // GET summary by month
  fastify.get("/summary/month", async (request, reply) => {
    const summary = await db
      .select({
        month: sql<string>`DATE_FORMAT(${expenses.date}, '%Y-%m')`,
        totalAmount: sql<number>`SUM(${expenses.amount})`,
        count: sql<number>`COUNT(*)`,
      })
      .from(expenses)
      .groupBy(sql`DATE_FORMAT(${expenses.date}, '%Y-%m')`)
      .orderBy(desc(sql`DATE_FORMAT(${expenses.date}, '%Y-%m')`))

    return summary
  })

  // PUT update expense
  fastify.put("/:id", async (request: any, reply) => {
    try {
      const expenseId = request.params.id
      const body: any = request.body;
      if (body.date) {
        body.date = new Date(body.date);
      }
      const payload = insertExpenseSchema.omit({ id: true, createdAt: true, updatedAt: true, deletedAt: true } as any).parse(body)
      
      await db.update(expenses)
        .set({ ...payload, updatedAt: new Date() })
        .where(eq(expenses.id, expenseId))
        
      return reply.code(200).send({ success: true })
    } catch (error: any) {
      request.log.error(error)
      return reply.code(400).send({ error: "Invalid payload", details: error.errors || error.message })
    }
  })

  // DELETE all expenses
  const deleteAllExpensesHandler = async (request: any, reply: any) => {
    try {
      await db.transaction(async (tx: any) => {
        await tx.delete(expenses)
      })
      return reply.code(200).send({ success: true, message: "All expense records deleted successfully" })
    } catch (error) {
      request.log.error(error)
      return reply.code(500).send({ error: "Failed to delete all expenses" })
    }
  }

  fastify.delete("/all", { preHandler: requireDeletePassword }, deleteAllExpensesHandler)
  fastify.delete("/", { preHandler: requireDeletePassword }, deleteAllExpensesHandler)

  // DELETE expense
  fastify.delete("/:id", { preHandler: requireDeletePassword }, async (request: any, reply) => {
    try {
      const expenseId = request.params.id
      await db.delete(expenses).where(eq(expenses.id, expenseId))
      return reply.code(200).send({ success: true })
    } catch (error) {
      request.log.error(error)
      return reply.code(500).send({ error: "Failed to delete expense" })
    }
  })
}
