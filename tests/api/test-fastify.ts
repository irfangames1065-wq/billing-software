import { db } from './packages/server/src/db/connection.js';
import { bills } from './packages/server/src/db/schema.js';
import { eq, desc, isNotNull, or, like } from 'drizzle-orm';

async function test() {
  try {
    const whereCondition = or(eq(bills.billClass, 'debit_note'), like(bills.billNumber, 'DN%'));
    const taxBills = await db.query.bills.findMany({
      where: whereCondition,
      with: { items: true, taxDetails: true },
      orderBy: [desc(bills.updatedAt)],
      limit: 50,
    });
    console.log('Success:', taxBills.length);
  } catch (e) {
    console.error('ERROR:', e);
  }
}
test();
