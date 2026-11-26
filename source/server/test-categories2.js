import { db } from "./src/db/connection.js";
import { inventoryCategories } from "./src/db/schema.js";
import { asc } from "drizzle-orm";

async function run() {
  try {
    const q = db.query.inventoryCategories.findMany({
      orderBy: [asc(inventoryCategories.sortOrder), asc(inventoryCategories.name)]
    });
    console.log(q.toSQL());
  } catch (err) {
    console.error("Error direct:", err);
  }
  
  try {
    const q2 = db.query.inventoryCategories.findMany({
      orderBy: (categories, { asc }) => [asc(categories.sortOrder), asc(categories.name)]
    });
    console.log(q2.toSQL());
  } catch(err) {
    console.error("Error function:", err);
  }
}
run();
