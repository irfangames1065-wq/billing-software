import { db } from "../src/db/connection.js"
import { inventoryItems, inventoryCategories } from "../src/db/schema.js"
import { v4 as uuidv4 } from "uuid"

async function seedSalesItems() {
  console.log("Seeding Sales Mock Data...")
  
  // First ensure there is at least a general category
  let categories = await db.query.inventoryCategories.findMany()
  let categoryId = categories[0]?.id

  if (!categoryId) {
    categoryId = uuidv4()
    await db.insert(inventoryCategories).values({
      id: categoryId,
      name: "General",
    })
  }

  const mockItems = [
    { name: "Mock Sales Item 1", retail: 150 },
    { name: "Mock Sales Item 2", retail: 220 },
    { name: "Mock Sales Item 3", retail: 75.50 },
    { name: "Premium Service Package", retail: 1200 },
    { name: "Consultation Fee", retail: 500 },
    { name: "Standard Installation", retail: 350 },
    { name: "Support Contract", retail: 2500 }
  ]

  for (const item of mockItems) {
    const id = uuidv4()
    await db.insert(inventoryItems).values({
      id: id,
      categoryId,
      itemType: "sale",
      name: item.name,
      unit: "PCS",
      purchasePrice: "0",
      retailPrice: item.retail.toString(),
      wholesalePrice: "0",
      stockQuantity: "100",
      taxRate: "18"
    })
    console.log(`Inserted Sales Item: ${item.name} with Retail Rate: ${item.retail}`)
  }
  
  console.log("Mock data seeding complete!")
  process.exit(0)
}

seedSalesItems().catch((e) => {
  console.error("Failed to seed sales data:", e)
  process.exit(1)
})
