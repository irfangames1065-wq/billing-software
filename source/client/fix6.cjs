const fs = require('fs');

const files = [
  'c:/Users/Founder Desk/Videos/Billing software current/billing-app/packages/client/src/modules/sales/entry.tsx',
  'c:/Users/Founder Desk/Videos/Billing software current/billing-app/packages/client/src/modules/purchases/entry.tsx',
  'c:/Users/Founder Desk/Videos/Billing software current/billing-app/packages/client/src/modules/taxes/entry.tsx',
  'c:/Users/Founder Desk/Videos/Billing software current/billing-app/packages/client/src/modules/expenses/page.tsx',
  'c:/Users/Founder Desk/Videos/Billing software current/billing-app/packages/client/src/modules/inventory/page.tsx'
];

files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');

  // Fix duplicate englishMode props anywhere
  content = content.replace(/englishMode=\{englishMode\}([\s\S]*?)englishMode=\{englishMode\}/g, 'englishMode={englishMode}$1');
  
  // Actually regex with wildcard is risky across lines. Let's be safer:
  // We know it looks like:
  // <FloatingInput englishMode={englishMode} variant="standard" label=""
  // placeholder="..." value="..." onChange="..." onFocus="..."
  // englishMode={englishMode}
  content = content.replace(/englishMode=\{englishMode\}([^>]*?)englishMode=\{englishMode\}/g, 'englishMode={englishMode}$1');

  // Fix FloatingInput variant="unstyled"
  content = content.replace(/<FloatingInput\s+variant="unstyled"/g, '<FloatingInput variant="standard"');

  // Remove duplicate Input imports
  content = content.replace(/import\s*\{\s*Input\s*\}\s*from\s*"@\/components\/ui\/input"\r?\nimport\s*\{\s*Input\s*\}\s*from\s*"@\/components\/ui\/input"\r?\n/g, 'import { Input } from "@/components/ui/input"\n');
  // Just to be sure, any file with multiple "import { Input }" should have only one.
  // Actually, I can just find the second occurrence and remove it, but regex `(import \{ Input \} from "@/components/ui/input"\n)+` didn't work.
  // Let's do it manually for the files.
  
  fs.writeFileSync(file, content);
});

// Since regex might fail if they are far apart, I'll remove duplicate imports using string split
files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');
  const importInput = 'import { Input } from "@/components/ui/input"';
  const parts = content.split(importInput);
  if (parts.length > 2) {
    // Keep first, replace others with empty
    content = parts[0] + importInput + parts.slice(1).join('');
  }
  fs.writeFileSync(file, content);
});

console.log('done');
