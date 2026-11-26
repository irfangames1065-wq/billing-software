import { db } from './src/db/connection.js';
import { sql } from 'drizzle-orm';

const createTableSql = `
CREATE TABLE IF NOT EXISTS \`quotations\` (
  \`id\` varchar(36) NOT NULL,
  \`quotation_no\` varchar(50) NOT NULL,
  \`title\` varchar(255),
  \`date\` timestamp NOT NULL,
  \`valid_until\` timestamp NULL DEFAULT NULL,
  \`customer_id\` varchar(36),
  \`status\` varchar(50) NOT NULL DEFAULT 'Draft',
  \`html_content\` text NOT NULL,
  \`total_amount\` decimal(12,2),
  \`created_at\` timestamp NOT NULL DEFAULT (now()),
  \`updated_at\` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  \`deleted_at\` timestamp NULL DEFAULT NULL,
  CONSTRAINT \`quotations_id\` PRIMARY KEY(\`id\`)
);
`;

const createIndex1 = `CREATE INDEX \`quotation_no_idx\` ON \`quotations\` (\`quotation_no\`);`;
const createIndex2 = `CREATE INDEX \`date_idx\` ON \`quotations\` (\`date\`);`;

async function run() {
  await db.execute(sql.raw(createTableSql));
  try { await db.execute(sql.raw(createIndex1)); } catch (e) {}
  try { await db.execute(sql.raw(createIndex2)); } catch (e) {}
  console.log('Done');
}

run().catch(console.error).finally(() => process.exit(0));
