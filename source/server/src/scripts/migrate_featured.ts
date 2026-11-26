import { db } from "../db/connection.js";
import { sql } from "drizzle-orm";

async function run() {
  try {
    await db.execute(sql.raw('ALTER TABLE inventory_items ADD COLUMN is_featured BOOLEAN DEFAULT FALSE;'));
    console.log("Done");
  } catch(e: any) {
    if (e.message.includes("Duplicate column name")) {
      console.log("Column already exists");
    } else {
      console.error(e);
    }
  } finally {
    process.exit(0);
  }
}
run();
