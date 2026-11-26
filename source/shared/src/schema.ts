import { createInsertSchema, createSelectSchema } from "drizzle-zod"
import { z } from "zod"
import * as schema from "../../server/src/db/schema"

// --- Auth & Settings ---
export const insertUserSchema = createInsertSchema(schema.users)
export const selectUserSchema = createSelectSchema(schema.users)

export const insertSessionSchema = createInsertSchema(schema.sessions)
export const selectSessionSchema = createSelectSchema(schema.sessions)

export const insertSettingSchema = createInsertSchema(schema.settings)
export const selectSettingSchema = createSelectSchema(schema.settings)

export const insertPrintTemplateSchema = createInsertSchema(schema.printTemplates)
export const selectPrintTemplateSchema = createSelectSchema(schema.printTemplates)

// --- Masters: Parties & Inventory ---
export const insertPartySchema = createInsertSchema(schema.parties)
export const selectPartySchema = createSelectSchema(schema.parties)

export const insertPartyLedgerSchema = createInsertSchema(schema.partyLedgers)
export const selectPartyLedgerSchema = createSelectSchema(schema.partyLedgers)

export const insertInventoryCategorySchema = createInsertSchema(schema.inventoryCategories)
export const selectInventoryCategorySchema = createSelectSchema(schema.inventoryCategories)

export const insertInventoryItemSchema = createInsertSchema(schema.inventoryItems)
export const selectInventoryItemSchema = createSelectSchema(schema.inventoryItems)

// --- Transactions: Bills & Payments ---
export const insertBillSchema = createInsertSchema(schema.bills)
export const selectBillSchema = createSelectSchema(schema.bills)

export const insertBillItemSchema = createInsertSchema(schema.billItems)
export const selectBillItemSchema = createSelectSchema(schema.billItems)

export const insertPaymentSchema = createInsertSchema(schema.payments)
export const selectPaymentSchema = createSelectSchema(schema.payments)

export const insertTaxDetailSchema = createInsertSchema(schema.taxDetails)
export const selectTaxDetailSchema = createSelectSchema(schema.taxDetails)

// --- Taxes & Expenses ---
export const insertTaxSchema = createInsertSchema(schema.taxes)
export const selectTaxSchema = createSelectSchema(schema.taxes)

export const insertExpenseCategorySchema = createInsertSchema(schema.expenseCategories)
export const selectExpenseCategorySchema = createSelectSchema(schema.expenseCategories)

export const insertExpenseSchema = createInsertSchema(schema.expenses)
export const selectExpenseSchema = createSelectSchema(schema.expenses)

// --- E-Way Bills ---
export const insertEwayBillSchema = createInsertSchema(schema.ewayBills)
export const selectEwayBillSchema = createSelectSchema(schema.ewayBills)

export const insertEwayBillLogSchema = createInsertSchema(schema.ewayBillLogs)
export const selectEwayBillLogSchema = createSelectSchema(schema.ewayBillLogs)

// --- Composed API Payloads ---

export const createBillPayloadSchema = z.object({
  idempotencyKey: z.string().optional(),
  bill: insertBillSchema.omit({ id: true, createdAt: true, updatedAt: true, deletedAt: true }).extend({
    billNumber: z.string().optional(),
    partyId: z.string().nullable().optional(),
    date: z.coerce.date(),
    paymentMode: z.string().optional(),
    advanceAmount: z.union([z.string(), z.number()]).optional(),
    onlinePaymentAmount: z.union([z.string(), z.number()]).optional(),
    partyName: z.string().nullable().optional(),
    partyAddress: z.string().nullable().optional(),
    partyPhone: z.string().nullable().optional(),
    partyGstin: z.string().nullable().optional(),
    dispatchFromName: z.string().nullable().optional(),
    dispatchFromAddress: z.string().nullable().optional(),
    shippingName: z.string().nullable().optional(),
    shippingAddress: z.string().nullable().optional(),
    shippingGstin: z.string().nullable().optional(),
    shippingPhone: z.string().nullable().optional(),
    notes: z.string().nullable().optional(),
    showBankDetails: z.boolean().optional(),
    bankDetails: z.any().optional(),
    showDeclaration: z.boolean().optional(),
    declaration: z.string().nullable().optional(),
    showTerms: z.boolean().optional(),
    termsOfDelivery: z.string().nullable().optional(),
    showFooterMessage: z.boolean().optional(),
    footerMessageEnglish: z.string().nullable().optional(),
    footerMessageTamil: z.string().nullable().optional(),
    language: z.enum(["ta", "en"]).optional(),
    supplierType: z.enum(["retailer", "wholesaler"]).optional(),
  }),
  items: z.array(insertBillItemSchema.omit({ id: true, billId: true, createdAt: true, updatedAt: true, deletedAt: true }).extend({
    itemId: z.string().nullable().optional(),
    hsnCode: z.string().nullable().optional(),
    unit: z.string().nullable().optional(),
    discountPercent: z.union([z.string(), z.number()]).optional(),
    taxRate: z.union([z.string(), z.number()]).optional(),
    displayOrder: z.number().optional(),
    sortOrder: z.number().optional(),
  })),
  taxDetails: z.array(insertTaxDetailSchema.omit({ id: true, billId: true })).optional(),
})

export const updateBillPayloadSchema = createBillPayloadSchema.partial()
