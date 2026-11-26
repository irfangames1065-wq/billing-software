const fs = require('fs');

const files = [
  'c:/Users/Founder Desk/Videos/Billing software current/billing-app/packages/client/src/modules/sales/entry.tsx',
  'c:/Users/Founder Desk/Videos/Billing software current/billing-app/packages/client/src/modules/purchases/entry.tsx',
  'c:/Users/Founder Desk/Videos/Billing software current/billing-app/packages/client/src/modules/taxes/entry.tsx'
];

files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');

  // Fix TransliterationInput that became Input but had label/multiline
  // Example: 
  // <Input variant="unstyled" englishMode={englishMode}
  //   variant="standard"
  //   label=""
  // In taxes/entry.tsx, it might be in one line.
  
  content = content.replace(/<Input\s*variant="unstyled"\s*englishMode=\{englishMode\}\s*(variant="standard"\s*)?label="([^"]*)"/g, '<FloatingInput englishMode={englishMode} variant="standard" label="$2"');

  // Any remaining 'variant="unstyled" englishMode={englishMode} variant="standard"' should just be variant="unstyled" englishMode={englishMode}
  content = content.replace(/variant="unstyled"\s*englishMode=\{englishMode\}\s*variant="standard"/g, 'variant="unstyled" englishMode={englishMode}');

  // Also fix `<Input ... label=... multiline=...` which had line breaks
  // e.g. <Input variant="unstyled" englishMode={englishMode} \n variant="standard"\n label="Dispatch From Address"
  content = content.replace(/<Input\s+variant="unstyled"\s+englishMode=\{englishMode\}\s*variant="standard"\s*label="/g, '<FloatingInput englishMode={englishMode} variant="standard" label="');
  content = content.replace(/<Input\s+variant="unstyled"\s+englishMode=\{englishMode\}\s*label="/g, '<FloatingInput englishMode={englishMode} variant="standard" label="');

  // The type of `onChange` for multiline inputs (textarea) is React.ChangeEvent<HTMLTextAreaElement>
  // But FloatingInput accepts it. If it complains about `onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => ...}` on `Input`, we already changed it to FloatingInput which accepts it.
  // Wait! FloatingInput forwards to both `input` and `textarea`. Its onChange is typed for both.

  // Remove duplicate imports of Input
  content = content.replace(/(import\s*\{\s*Input\s*\}\s*from\s*"@\/components\/ui\/input"\r?\n)+/g, 'import { Input } from "@/components/ui/input"\n');

  // Fix PartySelector Props error: it complains `englishMode` does not exist on `PartySelectorProps`
  // We will fix PartySelectorProps manually in a separate file.

  fs.writeFileSync(file, content);
});

// Fix expenses/page.tsx
let expFile = 'c:/Users/Founder Desk/Videos/Billing software current/billing-app/packages/client/src/modules/expenses/page.tsx';
let exp = fs.readFileSync(expFile, 'utf8');
exp = exp.replace(/import \{ TransliterationInput \} from "@\/components\/ui\/transliteration-input"/g, 'import { FloatingInput } from "@/components/ui/floating-input"\nimport { Input } from "@/components/ui/input"');
exp = exp.replace(/const \[tamilMode, setTamilMode\] = useState\(false\)/g, 'const [englishMode, setEnglishMode] = useState(false)');
exp = exp.replace(/tamilMode=\{tamilMode\}/g, 'englishMode={englishMode}');
exp = exp.replace(/id="tamil-mode"/g, 'id="english-mode"');
exp = exp.replace(/checked=\{tamilMode\}/g, 'checked={englishMode}');
exp = exp.replace(/onCheckedChange=\{setTamilMode\}/g, 'onCheckedChange={setEnglishMode}');
exp = exp.replace(/Tamil \(Alt\+T\)/g, 'English Mode');
exp = exp.replace(/tamilMode \? "Description \(Tamil\)" : "Description"/g, 'englishMode ? "Description" : "Description (Tamil)"');
exp = exp.replace(/tamilMode:/g, 'englishMode:');
exp = exp.replace(/\{ tamilMode \}/g, '{ englishMode }');
exp = exp.replace(/<TransliterationInput/g, '<FloatingInput');
fs.writeFileSync(expFile, exp);

// Fix inventory/page.tsx
let invFile = 'c:/Users/Founder Desk/Videos/Billing software current/billing-app/packages/client/src/modules/inventory/page.tsx';
let inv = fs.readFileSync(invFile, 'utf8');
inv = inv.replace(/import \{ TransliterationInput \} from "@\/components\/ui\/transliteration-input"/g, 'import { FloatingInput } from "@/components/ui/floating-input"\nimport { Input } from "@/components/ui/input"');
inv = inv.replace(/const \[tamilMode, setTamilMode\] = useState\(false\)/g, 'const [englishMode, setEnglishMode] = useState(false)');
inv = inv.replace(/tamilMode=\{tamilMode\}/g, 'englishMode={englishMode}');
inv = inv.replace(/id="tamil-mode-inv"/g, 'id="english-mode-inv"');
inv = inv.replace(/checked=\{tamilMode\}/g, 'checked={englishMode}');
inv = inv.replace(/onCheckedChange=\{setTamilMode\}/g, 'onCheckedChange={setEnglishMode}');
inv = inv.replace(/Tamil \(Alt\+T\)/g, 'English Mode');
inv = inv.replace(/tamilMode:/g, 'englishMode:');
inv = inv.replace(/\{ tamilMode \}/g, '{ englishMode }');
inv = inv.replace(/<TransliterationInput/g, '<FloatingInput');
fs.writeFileSync(invFile, inv);

console.log('done');
