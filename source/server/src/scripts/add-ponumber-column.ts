import mysql from 'mysql2/promise';
import * as dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import path from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });

async function run() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || "localhost",
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    port: parseInt(process.env.DB_PORT || "3306"),
    database: process.env.DB_NAME || "billing_db"
  });

  try {
    await connection.query('ALTER TABLE bills ADD COLUMN po_number VARCHAR(100)');
    console.log('Added po_number column');
  } catch(e: any) {
    console.log('po_number column might already exist', e.message);
  }

  await connection.end();
}

run();
