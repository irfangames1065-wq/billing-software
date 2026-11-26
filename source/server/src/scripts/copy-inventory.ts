import { db } from "../db/connection.js"
import { inventoryItems } from "../db/schema.js"
import { eq } from "drizzle-orm"
import { v4 as uuidv4 } from "uuid"

async function copyInventory() {
  console.log("Starting inventory migration...")
  
  try {
    // 1. Fetch all existing purchase items
    const purchaseItems = await db.query.inventoryItems.findMany({
      where: eq(inventoryItems.itemType, "purchase")
    })
    
    console.log(`Found ${purchaseItems.length} purchase items to migrate.`)
    
    if (purchaseItems.length === 0) {
      console.log("No items found. Exiting.")
      process.exit(0)
    }

    // 2. Map to sales items with new IDs and 0 wholesale price
    const salesItems = purchaseItems.map(item => ({
      id: uuidv4(),
      categoryId: item.categoryId,
      itemType: "sale" as const,
      name: item.name,
      nameTamil: item.nameTamil,
      tags: item.tags,
      barcode: item.barcode,
      hsnCode: item.hsnCode,
      unit: item.unit,
      purchasePrice: item.purchasePrice,
      isFeatured: item.isFeatured,
      retailPrice: item.retailPrice,
      wholesalePrice: "0.00", // Force to 0 for Sales Inventory
      stockQuantity: item.stockQuantity,
      lowStockAlert: item.lowStockAlert,
      taxRate: item.taxRate,
      createdAt: new Date(),
      updatedAt: new Date()
    }))

    // 3. Insert into db
    console.log(`Inserting ${salesItems.length} sales items...`)
    await db.insert(inventoryItems).values(salesItems)
    
    console.log("Migration completed successfully!")
    process.exit(0)
  } catch (error) {
    console.error("Migration failed:", error)
    process.exit(1)
  }
}

copyInventory()
