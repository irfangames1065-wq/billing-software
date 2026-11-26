import { db } from "./src/db/connection.js";
import { inventoryCategories } from "./src/db/schema.js";
import { asc } from "drizzle-orm";

async function run() {
  try {
    console.log("Fetching categories...");
    const categories = await db.query.inventoryCategories.findMany({
      orderBy: [asc(inventoryCategories.sortOrder), asc(inventoryCategories.name)]
    });
    console.log("Categories:", categories);
  } catch (err) {
    console.error("Error:", err);
  }
  process.exit();
}
run();
