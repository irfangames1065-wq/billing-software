import { db } from './src/db/connection.js';
import { sql } from 'drizzle-orm';
async function run() {
  try {
    await db.execute(sql`ALTER TABLE quotations MODIFY html_content text NULL`);
    await db.execute(sql`ALTER TABLE quotations ADD COLUMN structured_data JSON`);
    console.log('Columns added/modified successfully');
  } catch (err: any) {
    if (err.message.includes('Duplicate column')) {
      console.log('Columns already exist');
    } else {
      console.error(err);
    }
  }
}
run().finally(() => process.exit(0));
