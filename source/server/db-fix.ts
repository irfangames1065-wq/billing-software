import mysql from 'mysql2/promise';

async function run() {
  try {
    const connection = await mysql.createConnection({
      host: 'localhost',
      user: 'root',
      password: '',
      database: 'billing_app'
    });
    
    await connection.execute("ALTER TABLE bills MODIFY COLUMN bill_class ENUM('tax', 'rough', 'eway', 'debit_note', 'credit_note') NOT NULL");
    console.log('Done!');
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

run();
