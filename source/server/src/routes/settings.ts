import type { FastifyPluginAsync } from "fastify"
import https from "https"
import { db } from "../db/connection.js"
import { settings, users } from "../db/schema.js"
import { getNextBillNumberData } from "../utils/billNumbering.js"
import type { BillSequenceType } from "../utils/billNumbering.js"
import { eq } from "drizzle-orm"
import { v4 as uuidv4 } from "uuid"
import fs from "fs"
import path from "path"
import bcrypt from "bcryptjs"
import { authenticate } from "../plugins/auth.js"

export const settingsRoutes: FastifyPluginAsync = async (fastify, opts) => {
  // Get all settings
  fastify.get("/", async (request, reply) => {
    const allSettings = await db.select().from(settings)
    const settingsMap = allSettings.reduce((acc: Record<string, any>, curr: any) => {
      try {
        acc[curr.key] = typeof curr.value === "string" ? JSON.parse(curr.value) : curr.value
      } catch {
        acc[curr.key] = curr.value
      }
      return acc
    }, {} as Record<string, any>)
    return settingsMap
  })

  // Batch update settings
  fastify.post("/", async (request: any, reply) => {
    const updates = request.body as Record<string, any>
    
    // Process each setting
    for (const [key, value] of Object.entries(updates)) {
      const existing = await db.select().from(settings).where(eq(settings.key, key)).limit(1)
      if (existing.length === 0) {
        await db.insert(settings).values({
          id: uuidv4(),
          key,
          value
        })
      } else {
        let parsedExisting: any = existing[0]!.value
        if (typeof parsedExisting === "string") {
          try {
            parsedExisting = JSON.parse(parsedExisting)
          } catch {
            // keep as string
          }
        }
        const mergedValue = (typeof parsedExisting === "object" && parsedExisting !== null)
          ? { ...parsedExisting, ...value }
          : value
        await db.update(settings).set({ value: mergedValue }).where(eq(settings.key, key))
      }
    }
    return { success: true }
  })

  // Upload logo
  fastify.post("/logo", async (request: any, reply) => {
    const data = await request.file()
    if (!data) {
      return reply.status(400).send({ error: "No file uploaded" })
    }

    // Save file
    const ext = path.extname(data.filename) || '.png'
    const filename = `logo${ext}`
    const uploadsPath = path.join(process.cwd(), 'public', 'uploads')
    const filePath = path.join(uploadsPath, filename)
    
    if (!fs.existsSync(uploadsPath)) {
      fs.mkdirSync(uploadsPath, { recursive: true })
    }
    
    const buffer = await data.toBuffer()
    fs.writeFileSync(filePath, buffer)
    
    const logoUrl = `/uploads/${filename}?t=${Date.now()}`

    // Update DB
    const key = "store_logo"
    const existing = await db.select().from(settings).where(eq(settings.key, key)).limit(1)
    if (existing.length === 0) {
      await db.insert(settings).values({
        id: uuidv4(),
        key,
        value: logoUrl
      })
    } else {
      await db.update(settings).set({ value: logoUrl }).where(eq(settings.key, key))
    }

    return { success: true, url: logoUrl }
  })

  // Get next bill number for a specific module
  fastify.get("/bill-number/:type", async (request: any, reply) => {
    const { type } = request.params
    if (!['sales_tax', 'sales_rough', 'purchase', 'eway', 'debit_note', 'credit_note', 'quotation'].includes(type)) {
      return reply.status(400).send({ error: "Invalid bill type" })
    }
    
    const date = request.query?.date
    const { number } = await getNextBillNumberData(type as any)
    return { number }
  })

  // Proxy Google Input Tools (Bypass CORS)
  fastify.get("/transliterate", async (request: any, reply) => {
    const text = request.query.text as string
    if (!text) return reply.send([])
    
    return new Promise((resolve, reject) => {
      const url = `https://inputtools.google.com/request?text=${encodeURIComponent(text)}&itc=ta-t-i0-und&num=5&cp=0&cs=1&ie=utf-8&oe=utf-8&app=demopage`;
      
      https.get(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'
        }
      }, (res: any) => {
        let data = '';
        res.on('data', (chunk: string) => { data += chunk; });
        res.on('end', () => {
          try {
            const parsed = JSON.parse(data);
            resolve(reply.send(parsed));
          } catch (e) {
            resolve(reply.code(500).send({ error: "Parse error" }));
          }
        });
      }).on('error', (err: any) => {
        resolve(reply.code(500).send({ error: err.message }));
      });
    });
  })

  // Change account password
  fastify.post("/change-password", { preHandler: authenticate }, async (request: any, reply) => {
    try {
      const { currentPassword, newPassword, confirmPassword } = request.body || {}
      if (!currentPassword || typeof currentPassword !== "string" || !currentPassword.trim()) {
        return reply.code(400).send({ error: "Current password is required." })
      }
      if (!newPassword || typeof newPassword !== "string" || !newPassword.trim()) {
        return reply.code(400).send({ error: "New password is required." })
      }
      if (newPassword.length < 6) {
        return reply.code(400).send({ error: "New password must be at least 6 characters long." })
      }
      if (confirmPassword !== undefined && confirmPassword !== null && newPassword !== confirmPassword) {
        return reply.code(400).send({ error: "New password and confirmation password do not match." })
      }
      if (currentPassword === newPassword) {
        return reply.code(400).send({ error: "New password must be different from current password." })
      }

      const user = await db.query.users.findFirst({
        where: eq(users.id, request.user.id)
      })
      if (!user || !user.passwordHash) {
        return reply.code(404).send({ error: "Authenticated user not found or session invalid." })
      }

      const isMatch = await bcrypt.compare(currentPassword, user.passwordHash)
      if (!isMatch) {
        return reply.code(400).send({
          error: "Current password is incorrect.",
          code: "INVALID_CURRENT_PASSWORD"
        })
      }

      const salt = await bcrypt.genSalt(10)
      const passwordHash = await bcrypt.hash(newPassword, salt)
      await db.update(users).set({ passwordHash }).where(eq(users.id, request.user.id))

      return reply.send({
        success: true,
        message: "Password updated successfully."
      })
    } catch (e) {
      fastify.log.error({ err: e }, "Password update failed in settings")
      return reply.code(500).send({ error: "Failed to update password. Please try again." })
    }
  })
}
