const fs = require('fs');

async function run() {
  console.log("Reading local_dump.sql (UTF-16LE)...");
  let sql = fs.readFileSync('local_dump.sql', 'utf16le');
  
  // Strip BOM if present
  if (sql.charCodeAt(0) === 0xFEFF) {
    sql = sql.slice(1);
  }
  
  console.log("Sending to Railway...");
  const res = await fetch('https://billing-v3.up.railway.app/api/import-dump', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-migration-key': 'SUPER_SECRET_MIGRATION_12345'
    },
    body: JSON.stringify({ sql })
  });
  
  const text = await res.text();
  console.log("Status:", res.status);
  console.log("Response:", text);
}

run().catch(console.error);
