const fs = require('fs');
const path = require('path');

// Read PNG header to get dimensions
const file = path.join(__dirname, '..', 'public', 'quotation-bg.png');
const buf = fs.readFileSync(file);

// PNG signature check
if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47) {
  // IHDR chunk starts at offset 8, width at 16, height at 20 (big-endian 4 bytes)
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  console.log(`Image dimensions: ${width} x ${height}`);
  console.log(`Aspect ratio: ${(width/height).toFixed(4)}`);
  console.log(`A4 ratio (210/297): ${(210/297).toFixed(4)}`);
} else {
  console.log('Not a valid PNG file');
}
