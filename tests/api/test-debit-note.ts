import { db } from './packages/server/src/db/connection.js';
import { bills } from './packages/server/src/db/schema.js';
import { eq, desc } from 'drizzle-orm';

async function run() {
  const latestBills = await db.query.bills.findMany({
    orderBy: [desc(bills.createdAt)],
    limit: 5
  });
  console.log('Latest bills:', latestBills.map(b => ({ id: b.id, billNumber: b.billNumber, type: b.type, billClass: b.billClass })));
  process.exit(0);
}
run();