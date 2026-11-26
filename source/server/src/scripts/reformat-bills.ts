import { db } from "../../src/db/connection.js"
import { bills, settings } from "../../src/db/schema.js"
import { eq, asc } from "drizzle-orm"

async function run() {
  const allSales = await db.select({ id: bills.id, billNumber: bills.billNumber, date: bills.date })
    .from(bills)
    .where(eq(bills.type, 'sale'))
    .orderBy(asc(bills.date))
    
  const allPurchases = await db.select({ id: bills.id, billNumber: bills.billNumber, date: bills.date })
    .from(bills)
    .where(eq(bills.type, 'purchase'))
    .orderBy(asc(bills.date))

  console.log(`Found ${allSales.length} sales and ${allPurchases.length} purchases.`)

  function pad(n: number) {
    return n.toString().padStart(3, '0')
  }

  // Pass 1: Set temporary unique values to avoid unique constraint collisions
  for (const sale of allSales) {
    await db.update(bills).set({ billNumber: `TEMP_S_${sale.id}` }).where(eq(bills.id, sale.id))
  }
  for (const purchase of allPurchases) {
    await db.update(bills).set({ billNumber: `TEMP_P_${purchase.id}` }).where(eq(bills.id, purchase.id))
  }

  let salesCount = 1
  for (const sale of allSales) {
    const newNum = `INV/2026-27/${pad(salesCount)}`
    await db.update(bills).set({ billNumber: newNum }).where(eq(bills.id, sale.id))
    salesCount++
  }

  let purchaseCount = 1
  for (const purchase of allPurchases) {
    const newNum = `PUR/2026-27/${pad(purchaseCount)}`
    await db.update(bills).set({ billNumber: newNum }).where(eq(bills.id, purchase.id))
    purchaseCount++
  }

  // Update settings table
  await db.update(settings).set({ value: { counter: salesCount, prefix: "INV", currentFinancialYear: "2026-27" } as any }).where(eq(settings.key, 'bill_sequence_sales_tax'))
  await db.update(settings).set({ value: { counter: purchaseCount, prefix: "PUR", currentFinancialYear: "2026-27" } as any }).where(eq(settings.key, 'bill_sequence_purchase'))

  console.log("Updated all bills and synced settings!")
  process.exit(0)
}

run().catch(console.error)
