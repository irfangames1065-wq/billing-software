const mysql = require('mysql2/promise');
require('dotenv').config({ path: 'packages/server/.env' });

async function check() {
  const connection = await mysql.createConnection(process.env.MYSQL_URL || process.env.DATABASE_URL || 'mysql://root:root@localhost:3306/billing_app');
  try {
    const [rows] = await connection.execute("SHOW TABLES LIKE 'quotations'");
    console.log("Quotations table exists:", rows.length > 0);
  } catch (err) {
    console.error(err);
  }
  await connection.end();
}
check();
