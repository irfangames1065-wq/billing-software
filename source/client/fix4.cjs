const fs = require('fs');

function fixFile(path) {
  let content = fs.readFileSync(path, 'utf8');

  // Fix duplicate imports
  content = content.replace(/(import\s*\{\s*FloatingInput\s*\}\s*from\s*"@\/components\/ui\/floating-input"\r?\n)+/g, 'import { FloatingInput } from "@/components/ui/floating-input"\n');
  content = content.replace(/(import\s*\{\s*Input\s*\}\s*from\s*"@\/components\/ui\/input"\r?\n)+/g, 'import { Input } from "@/components/ui/input"\n');

  // Fix TS2339 / TS2304 in expenses & inventory
  content = content.replace(/tamilMode:\s*boolean/g, 'englishMode: boolean');
  content = content.replace(/tamilMode\?:/g, 'englishMode?:');
  content = content.replace(/\{ expense, tamilMode \}/g, '{ expense, englishMode }');
  content = content.replace(/\{ item, tamilMode \}/g, '{ item, englishMode }');
  content = content.replace(/\{ item, trigger, activeTab, tamilMode = false \}/g, '{ item, trigger, activeTab, englishMode = false }');
  content = content.replace(/tamilMode=\{tamilMode\}/g, 'englishMode={englishMode}');

  // In expenses/page.tsx, I replaced `tamilMode` with `englishMode` but maybe missed it in some component signatures.
  // E.g. function ExpenseActions({ expense, tamilMode }: { expense: any, tamilMode: boolean }) => it should be englishMode
  content = content.replace(/function ExpenseActions\(\{ expense, tamilMode \}/g, 'function ExpenseActions({ expense, englishMode }');
  content = content.replace(/function EditExpenseDialog\(\{ expense, tamilMode \}/g, 'function EditExpenseDialog({ expense, englishMode }');

  // Fix JSX elements cannot have multiple attributes with the same name.
  // For `englishMode={englishMode}`
  content = content.replace(/(englishMode=\{englishMode\}\s*){2,}/g, 'englishMode={englishMode} ');
  
  // For `variant="..."`
  // E.g., <FloatingInput englishMode={englishMode} variant="standard" variant="standard" ...
  content = content.replace(/variant="standard"\s+variant="standard"/g, 'variant="standard"');
  content = content.replace(/variant="unstyled"\s+variant="standard"/g, 'variant="unstyled"');
  
  // Fix 'onValueChange' does not exist on FloatingInputProps (it belonged to TransliterationInput)
  content = content.replace(/\s*onValueChange=\{[^}]+\}/g, '');

  // Fix taxes/entry.tsx line 536: `<Input ... label=...>` which should be `<FloatingInput>`
  // Also placeholder={tamilMode ? ...} where tamilMode wasn't replaced
  content = content.replace(/<Input([^>]*?)label=([^>]*?)>/g, '<FloatingInput$1label=$2>');
  content = content.replace(/tamilMode \? "Address \(Tamil\)" : "Address"/g, 'englishMode ? "Address" : "Address (Tamil)"');
  
  fs.writeFileSync(path, content);
}

const files = [
  'c:/Users/Founder Desk/Videos/Billing software current/billing-app/packages/client/src/modules/sales/entry.tsx',
  'c:/Users/Founder Desk/Videos/Billing software current/billing-app/packages/client/src/modules/purchases/entry.tsx',
  'c:/Users/Founder Desk/Videos/Billing software current/billing-app/packages/client/src/modules/taxes/entry.tsx',
  'c:/Users/Founder Desk/Videos/Billing software current/billing-app/packages/client/src/modules/expenses/page.tsx',
  'c:/Users/Founder Desk/Videos/Billing software current/billing-app/packages/client/src/modules/inventory/page.tsx'
];

files.forEach(fixFile);
console.log('done');
