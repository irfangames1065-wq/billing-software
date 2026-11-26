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
    await connection.query('ALTER TABLE bills ADD COLUMN shipping_name VARCHAR(255)');
    console.log('Added shipping_name column');
  } catch(e: any) {
    console.log('shipping_name column might already exist', e.message);
  }

  try {
    await connection.query('ALTER TABLE bills ADD COLUMN shipping_address TEXT');
    console.log('Added shipping_address column');
  } catch(e: any) {
    console.log('shipping_address column might already exist', e.message);
  }

  try {
    await connection.query('ALTER TABLE bills ADD COLUMN shipping_gstin VARCHAR(15)');
    console.log('Added shipping_gstin column');
  } catch(e: any) {
    console.log('shipping_gstin column might already exist', e.message);
  }

  try {
    await connection.query('ALTER TABLE bills ADD COLUMN shipping_phone VARCHAR(20)');
    console.log('Added shipping_phone column');
  } catch(e: any) {
    console.log('shipping_phone column might already exist', e.message);
  }
  
  await connection.end();
}

run();
