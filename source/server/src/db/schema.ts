import { mysqlTable, varchar, int, timestamp, datetime, boolean, decimal, text, longtext, mysqlEnum, json, index } from "drizzle-orm/mysql-core";
import { sql, relations } from "drizzle-orm";

// --- Common Fields ---
const timestamps = {
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .onUpdateNow()
    .notNull(),
  deletedAt: datetime("deleted_at"),
};

// --- Auth & Settings ---
export const users = mysqlTable("users", {
  id: varchar("id", { length: 36 }).primaryKey(),
  username: varchar("username", { length: 255 }).notNull().unique(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  role: mysqlEnum("role", ["admin", "staff"]).default("staff").notNull(),
  ...timestamps,
});

export const sessions = mysqlTable("sessions", {
  id: varchar("id", { length: 36 }).primaryKey(),
  userId: varchar("user_id", { length: 36 }).notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  ...timestamps,
});

export const settings = mysqlTable("settings", {
  id: varchar("id", { length: 36 }).primaryKey(),
  key: varchar("key", { length: 255 }).notNull().unique(),
  value: json("value"), // Store complex settings as JSON
  ...timestamps,
});

export const printTemplates = mysqlTable("print_templates", {
  id: varchar("id", { length: 36 }).primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  content: text("content").notNull(),
  isDefault: boolean("is_default").default(false),
  ...timestamps,
});

// --- Masters: Parties & Inventory ---
export const parties = mysqlTable("parties", {
  id: varchar("id", { length: 36 }).primaryKey(),
  type: mysqlEnum("type", ["customer", "supplier"]).notNull(),
  customerType: mysqlEnum("customer_type", ["retailer", "wholesaler"]).default("retailer").notNull(),
  supplierType: mysqlEnum("supplier_type", ["retailer", "wholesaler"]).default("retailer").notNull(),
  name: varchar("name", { length: 255 }).default("").notNull(),
  nameTamil: varchar("name_tamil", { length: 255 }),
  email: varchar("email", { length: 255 }),
  phone: varchar("phone", { length: 20 }),
  address: text("address"),
  gstin: varchar("gstin", { length: 15 }),
  vehicleNumber: varchar("vehicle_number", { length: 20 }),
  ...timestamps,
});

export const partyLedgers = mysqlTable("party_ledgers", {
  id: varchar("id", { length: 36 }).primaryKey(),
  partyId: varchar("party_id", { length: 36 }).notNull(),
  transactionDate: timestamp("transaction_date").notNull(),
  type: mysqlEnum("type", ["sale", "purchase", "payment_in", "payment_out", "opening"]).notNull(),
  referenceId: varchar("reference_id", { length: 36 }), // bill_id or payment_id
  debit: decimal("debit", { precision: 12, scale: 2 }).default("0.00"),
  credit: decimal("credit", { precision: 12, scale: 2 }).default("0.00"),
  balance: decimal("balance", { precision: 12, scale: 2 }).notNull(),
  description: text("description"),
  ...timestamps,
}, (table) => ({
  partyIdx: index("party_idx").on(table.partyId),
  dateIdx: index("date_idx").on(table.transactionDate),
}));

export const inventoryCategories = mysqlTable("inventory_categories", {
  id: varchar("id", { length: 36 }).primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  nameTamil: varchar("name_tamil", { length: 255 }),
  scope: mysqlEnum("scope", ["global", "sale", "purchase"]).default("global").notNull(),
  sortOrder: int("sort_order").default(0).notNull(),
  ...timestamps,
});

export const inventoryItems = mysqlTable("inventory_items", {
  id: varchar("id", { length: 36 }).primaryKey(),
  categoryId: varchar("category_id", { length: 36 }),
  itemType: mysqlEnum("item_type", ["purchase", "sale"]).default("purchase").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  nameTamil: varchar("name_tamil", { length: 255 }),
  tags: text("tags"), // Comma-separated alternative names/labels
  barcode: varchar("barcode", { length: 255 }),
  hsnCode: varchar("hsn_code", { length: 20 }),
  unit: varchar("unit", { length: 20 }).notNull(), // PCS, KG, MTR
  purchasePrice: decimal("purchase_price", { precision: 10, scale: 2 }).notNull(),
  isFeatured: boolean("is_featured").default(false),
  retailPrice: decimal("retail_price", { precision: 10, scale: 2 }), // Sales price
  wholesalePrice: decimal("wholesale_price", { precision: 10, scale: 2 }), // Sales wholesale
  stockQuantity: decimal("stock_quantity", { precision: 10, scale: 2 }).default("0.00"),
  lowStockAlert: decimal("low_stock_alert", { precision: 10, scale: 2 }).default("0.00"),
  taxRate: decimal("tax_rate", { precision: 5, scale: 2 }).default("0.00"),
  sortOrder: int("sort_order").default(0).notNull(),
  ...timestamps,
});

// --- Transactions: Bills & Payments ---
export const bills = mysqlTable("bills", {
  id: varchar("id", { length: 36 }).primaryKey(),
  type: mysqlEnum("type", ["sale", "purchase"]).notNull(),
  billClass: mysqlEnum("bill_class", ["tax", "rough", "eway", "debit_note", "credit_note"]).notNull(), // 1. Tax Bill, 2. Rough Bill, 3. E-Way, 4. Debit Note, 5. Credit Note
  billNumber: varchar("bill_number", { length: 50 }).notNull().unique(),
  partyId: varchar("party_id", { length: 36 }),
  supplierType: mysqlEnum("supplier_type", ["retailer", "wholesaler"]).default("wholesaler"),
  language: mysqlEnum("language", ["ta", "en"]).default("en"), // Language mode the bill was created in
  partyName: varchar("party_name", { length: 255 }), // Snapshot of party name as shown at save time
  partyAddress: text("party_address"), // Snapshot of party address as shown at save time
  date: timestamp("date").notNull(),
  subTotal: decimal("sub_total", { precision: 12, scale: 2 }).notNull(),
  discountAmount: decimal("discount_amount", { precision: 12, scale: 2 }).default("0.00"),
  taxAmount: decimal("tax_amount", { precision: 12, scale: 2 }).default("0.00"),
  roundOff: decimal("round_off", { precision: 10, scale: 2 }).default("0.00"),
  totalAmount: decimal("total_amount", { precision: 12, scale: 2 }).notNull(),
  amountPaid: decimal("amount_paid", { precision: 12, scale: 2 }).default("0.00"),
  advanceAmount: decimal("advance_amount", { precision: 12, scale: 2 }).default("0.00"),
  onlinePaymentAmount: decimal("online_payment_amount", { precision: 12, scale: 2 }).default("0.00"),
  paymentMode: varchar("payment_mode", { length: 50 }),
  status: mysqlEnum("status", ["paid", "unpaid", "partial", "draft"]).notNull(),
  poNumber: varchar("po_number", { length: 100 }),
  ewayBillNumber: varchar("eway_bill_number", { length: 50 }),
  vehicleNumber: varchar("vehicle_number", { length: 20 }),
  referenceNumber: varchar("reference_number", { length: 100 }),
  referenceDate: varchar("reference_date", { length: 50 }),
  shippingName: varchar("shipping_name", { length: 255 }),
  shippingAddress: text("shipping_address"),
  shippingGstin: varchar("shipping_gstin", { length: 15 }),
  shippingPhone: varchar("shipping_phone", { length: 20 }),
  dispatchFromName: varchar("dispatch_from_name", { length: 255 }),
  dispatchFromAddress: text("dispatch_from_address"),
  notes: text("notes"),
  showBankDetails: boolean("show_bank_details").default(true),
  bankDetails: json("bank_details"),
  showDeclaration: boolean("show_declaration").default(true),
  declaration: text("declaration"),
  showTerms: boolean("show_terms").default(false),
  termsOfDelivery: text("terms_of_delivery"),
  showFooterMessage: boolean("show_footer_message").default(true),
  footerMessageEnglish: text("footer_message_english"),
  footerMessageTamil: text("footer_message_tamil"),
  ...timestamps,
}, (table) => ({
  partyIdx: index("party_idx").on(table.partyId),
  dateIdx: index("date_idx").on(table.date),
  typeIdx: index("type_idx").on(table.type),
}));

export const billItems = mysqlTable("bill_items", {
  id: varchar("id", { length: 36 }).primaryKey(),
  billId: varchar("bill_id", { length: 36 }).notNull(),
  itemId: varchar("item_id", { length: 36 }), // Nullable for free-text items
  itemName: varchar("item_name", { length: 255 }).notNull(),
  hsnCode: varchar("hsn_code", { length: 20 }),
  unit: varchar("unit", { length: 20 }),
  quantity: decimal("quantity", { precision: 10, scale: 2 }).notNull(),
  unitPrice: decimal("unit_price", { precision: 10, scale: 2 }).notNull(),
  discountPercent: decimal("discount_percent", { precision: 5, scale: 2 }).default("0.00"),
  taxRate: decimal("tax_rate", { precision: 5, scale: 2 }).default("0.00"),
  totalPrice: decimal("total_price", { precision: 12, scale: 2 }).notNull(),
  displayOrder: int("display_order").default(0).notNull(),
  sortOrder: int("sort_order").default(0).notNull(),
  ...timestamps,
}, (table) => ({
  billIdx: index("bill_idx").on(table.billId),
  itemIdx: index("item_idx").on(table.itemId),
  orderIdx: index("order_idx").on(table.billId, table.displayOrder),
}));

export const payments = mysqlTable("payments", {
  id: varchar("id", { length: 36 }).primaryKey(),
  billId: varchar("bill_id", { length: 36 }), // Optional, can be party-level advance
  partyId: varchar("party_id", { length: 36 }),
  type: mysqlEnum("type", ["in", "out"]).notNull(),
  date: timestamp("date").notNull(),
  amount: decimal("amount", { precision: 12, scale: 2 }).notNull(),
  paymentMode: varchar("payment_mode", { length: 50 }).notNull().default("Cash"),
  referenceNumber: varchar("reference_number", { length: 100 }), // UTR / Cheque No
  notes: text("notes"),
  ...timestamps,
}, (table) => ({
  partyIdx: index("party_idx").on(table.partyId),
  billIdx: index("bill_idx").on(table.billId),
}));

export const taxDetails = mysqlTable("tax_details", {
  id: varchar("id", { length: 36 }).primaryKey(),
  billId: varchar("bill_id", { length: 36 }).notNull(),
  taxType: mysqlEnum("tax_type", ["CGST", "SGST", "IGST", "CESS"]).notNull(),
  taxRate: decimal("tax_rate", { precision: 5, scale: 2 }).notNull(),
  taxableAmount: decimal("taxable_amount", { precision: 12, scale: 2 }).notNull(),
  taxAmount: decimal("tax_amount", { precision: 12, scale: 2 }).notNull(),
}, (table) => ({
  billIdx: index("bill_idx").on(table.billId),
}));

// --- Taxes & Expenses ---
export const taxes = mysqlTable("taxes", {
  id: varchar("id", { length: 36 }).primaryKey(),
  name: varchar("name", { length: 50 }).notNull(), // e.g. "GST 18%"
  rate: decimal("rate", { precision: 5, scale: 2 }).notNull(),
  ...timestamps,
});

export const expenseCategories = mysqlTable("expense_categories", {
  id: varchar("id", { length: 36 }).primaryKey(),
  name: varchar("name", { length: 255 }).notNull().unique(),
  nameTamil: varchar("name_tamil", { length: 255 }),
  ...timestamps,
});

export const expenses = mysqlTable("expenses", {
  id: varchar("id", { length: 36 }).primaryKey(),
  categoryId: varchar("category_id", { length: 36 }).notNull(),
  date: timestamp("date").notNull(),
  amount: decimal("amount", { precision: 12, scale: 2 }).notNull(),
  paymentMode: varchar("payment_mode", { length: 50 }).notNull().default("Cash"),
  description: text("description"),
  ...timestamps,
}, (table) => ({
  categoryIdx: index("category_idx").on(table.categoryId),
  dateIdx: index("date_idx").on(table.date),
}));

export const quotations = mysqlTable("quotations", {
  id: varchar("id", { length: 36 }).primaryKey(),
  quotationNo: varchar("quotation_no", { length: 50 }).notNull(),
  title: varchar("title", { length: 255 }),
  date: timestamp("date").notNull(),
  validUntil: timestamp("valid_until"),
  customerId: varchar("customer_id", { length: 36 }),
  status: varchar("status", { length: 50 }).notNull().default("Draft"),
  htmlContent: longtext("html_content"), // Optional for legacy reasons
  structuredData: json("structured_data"), // Structured data payload
  totalAmount: decimal("total_amount", { precision: 12, scale: 2 }),
  ...timestamps,
}, (table) => ({
  quotationNoIdx: index("quotation_no_idx").on(table.quotationNo),
  dateIdx: index("date_idx").on(table.date),
}));

// --- E-Way Bills & Compliance ---
export const ewayBills = mysqlTable("eway_bills", {
  id: varchar("id", { length: 36 }).primaryKey(),
  billId: varchar("bill_id", { length: 36 }).notNull(),
  status: mysqlEnum("status", ["draft", "prepared", "generated", "cancelled"]).default("draft").notNull(),
  ewayBillNumber: varchar("eway_bill_number", { length: 50 }),
  ewayBillDate: timestamp("eway_bill_date"),
  validUntil: timestamp("valid_until"),
  supplyType: varchar("supply_type", { length: 5 }).default("O").notNull(), // 'O' - Outward, 'I' - Inward
  subSupplyType: varchar("sub_supply_type", { length: 50 }).default("1").notNull(), // 1 - Supply, etc.
  docType: varchar("doc_type", { length: 10 }).default("INV").notNull(), // INV, BIL, CHL, etc.
  docNo: varchar("doc_no", { length: 50 }).notNull(),
  docDate: timestamp("doc_date").notNull(),
  fromGstin: varchar("from_gstin", { length: 15 }).notNull(),
  fromTrdName: varchar("from_trd_name", { length: 255 }).notNull(),
  fromAddr1: text("from_addr1"),
  fromAddr2: text("from_addr2"),
  fromPlace: varchar("from_place", { length: 100 }),
  fromPincode: int("from_pincode"),
  fromStateCode: int("from_state_code"),
  actFromStateCode: int("act_from_state_code"),
  toGstin: varchar("to_gstin", { length: 15 }).notNull(),
  toTrdName: varchar("to_trd_name", { length: 255 }).notNull(),
  toAddr1: text("to_addr1"),
  toAddr2: text("to_addr2"),
  toPlace: varchar("to_place", { length: 100 }),
  toPincode: int("to_pincode"),
  toStateCode: int("to_state_code"),
  actToStateCode: int("act_to_state_code"),
  transactionType: int("transaction_type").default(1).notNull(), // 1: Regular, 2: Bill to - Ship to, 3: Bill from - Dispatch from, 4: Combo
  dispatchFromName: varchar("dispatch_from_name", { length: 255 }),
  dispatchFromAddress: text("dispatch_from_address"),
  shippingName: varchar("shipping_name", { length: 255 }),
  shippingAddress: text("shipping_address"),
  shippingGstin: varchar("shipping_gstin", { length: 15 }),
  totalValue: decimal("total_value", { precision: 12, scale: 2 }).notNull(),
  cgstValue: decimal("cgst_value", { precision: 12, scale: 2 }).default("0.00"),
  sgstValue: decimal("sgst_value", { precision: 12, scale: 2 }).default("0.00"),
  igstValue: decimal("igst_value", { precision: 12, scale: 2 }).default("0.00"),
  cessValue: decimal("cess_value", { precision: 12, scale: 2 }).default("0.00"),
  otherValue: decimal("other_value", { precision: 12, scale: 2 }).default("0.00"),
  totInvValue: decimal("tot_inv_value", { precision: 12, scale: 2 }).notNull(),
  transporterId: varchar("transporter_id", { length: 50 }),
  transporterName: varchar("transporter_name", { length: 255 }),
  transDocNo: varchar("trans_doc_no", { length: 100 }),
  transDocDate: varchar("trans_doc_date", { length: 50 }),
  transMode: varchar("trans_mode", { length: 5 }).default("1"), // 1: Road, 2: Rail, 3: Air, 4: Ship
  transDistance: int("trans_distance").default(0), // Distance in KM
  vehicleNo: varchar("vehicle_no", { length: 20 }),
  vehicleType: varchar("vehicle_type", { length: 5 }).default("R"), // R: Regular, O: Over Dimensional
  itemList: json("item_list"),
  officialPdfUrl: text("official_pdf_url"),
  invoiceAttachmentUrl: text("invoice_attachment_url"),
  extractedMetadata: json("extracted_metadata"),
  cancelReason: text("cancel_reason"),
  cancelDate: timestamp("cancel_date"),
  ...timestamps,
}, (table) => ({
  billIdx: index("eway_bill_id_idx").on(table.billId),
  ewayBillNumberIdx: index("eway_bill_number_idx").on(table.ewayBillNumber),
}));

export const ewayBillLogs = mysqlTable("eway_bill_logs", {
  id: varchar("id", { length: 36 }).primaryKey(),
  ewayBillId: varchar("eway_bill_id", { length: 36 }).notNull(),
  action: varchar("action", { length: 50 }).notNull(),
  details: text("details"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  ewayBillIdx: index("eway_log_bill_idx").on(table.ewayBillId),
}));

// --- Idempotency & Concurrency Protection ---
export const idempotencyKeys = mysqlTable("idempotency_keys", {
  key: varchar("key", { length: 128 }).primaryKey(),
  resourceType: varchar("resource_type", { length: 50 }).notNull(),
  status: mysqlEnum("status", ["pending", "completed"]).default("pending").notNull(),
  responseCode: int("response_code"),
  responseBody: json("response_body"),
  billId: varchar("bill_id", { length: 36 }),
  billNumber: varchar("bill_number", { length: 50 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .onUpdateNow()
    .notNull(),
});

// --- Relations ---
export const partiesRelations = relations(parties, ({ many }) => ({
  ledgers: many(partyLedgers),
  bills: many(bills),
  payments: many(payments),
  quotations: many(quotations),
}));

export const partyLedgersRelations = relations(partyLedgers, ({ one }) => ({
  party: one(parties, {
    fields: [partyLedgers.partyId],
    references: [parties.id],
  }),
}));

export const inventoryCategoriesRelations = relations(inventoryCategories, ({ many }) => ({
  items: many(inventoryItems),
}));

export const inventoryItemsRelations = relations(inventoryItems, ({ one, many }) => ({
  category: one(inventoryCategories, {
    fields: [inventoryItems.categoryId],
    references: [inventoryCategories.id],
  }),
  billItems: many(billItems),
}));

export const billsRelations = relations(bills, ({ one, many }) => ({
  party: one(parties, {
    fields: [bills.partyId],
    references: [parties.id],
  }),
  items: many(billItems),
  taxDetails: many(taxDetails),
  payments: many(payments),
  ewayBills: many(ewayBills),
}));

export const billItemsRelations = relations(billItems, ({ one }) => ({
  bill: one(bills, {
    fields: [billItems.billId],
    references: [bills.id],
  }),
  item: one(inventoryItems, {
    fields: [billItems.itemId],
    references: [inventoryItems.id],
  }),
}));

export const taxDetailsRelations = relations(taxDetails, ({ one }) => ({
  bill: one(bills, {
    fields: [taxDetails.billId],
    references: [bills.id],
  }),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  party: one(parties, {
    fields: [payments.partyId],
    references: [parties.id],
  }),
  bill: one(bills, {
    fields: [payments.billId],
    references: [bills.id],
  }),
}));

export const expenseCategoriesRelations = relations(expenseCategories, ({ many }) => ({
  expenses: many(expenses),
}));

export const expensesRelations = relations(expenses, ({ one }) => ({
  category: one(expenseCategories, {
    fields: [expenses.categoryId],
    references: [expenseCategories.id],
  }),
}));

export const quotationsRelations = relations(quotations, ({ one }) => ({
  party: one(parties, {
    fields: [quotations.customerId],
    references: [parties.id],
  }),
}));

export const ewayBillsRelations = relations(ewayBills, ({ one, many }) => ({
  bill: one(bills, {
    fields: [ewayBills.billId],
    references: [bills.id],
  }),
  logs: many(ewayBillLogs),
}));

export const ewayBillLogsRelations = relations(ewayBillLogs, ({ one }) => ({
  ewayBill: one(ewayBills, {
    fields: [ewayBillLogs.ewayBillId],
    references: [ewayBills.id],
  }),
}));
