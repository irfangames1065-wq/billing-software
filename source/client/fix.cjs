const fs = require('fs');
const files = [
  'c:/Users/Founder Desk/Videos/Billing software current/billing-app/packages/client/src/modules/sales/entry.tsx',
  'c:/Users/Founder Desk/Videos/Billing software current/billing-app/packages/client/src/modules/purchases/entry.tsx',
  'c:/Users/Founder Desk/Videos/Billing software current/billing-app/packages/client/src/modules/taxes/entry.tsx'
];

files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');

  // Fix imports
  content = content.replace(
    /import \{ TransliterationInput \} from "@\/components\/ui\/transliteration-input"/g,
    'import { Input } from "@/components/ui/input"'
  );
  content = content.replace(/import \{ useTransliteration \} from "@\/hooks\/useTransliteration"\r?\n/g, '');

  // Fix toggle states
  content = content.replace(/const \[tamilMode, setTamilMode\] = useState\(false\)/g, 'const [englishMode, setEnglishMode] = useState(false)');
  content = content.replace(/const \{ handleTransliteration \} = useTransliteration\(\)\r?\n/g, '');

  // Fix UI Toggle
  content = content.replace(/id="tamil-mode"/g, 'id="english-mode"');
  content = content.replace(/checked=\{tamilMode\}/g, 'checked={englishMode}');
  content = content.replace(/onCheckedChange=\{setTamilMode\}/g, 'onCheckedChange={setEnglishMode}');
  content = content.replace(/Tamil \(Alt\+T\)/g, 'English Mode');
  
  // Fix PartySelector
  content = content.replace(/tamilMode=\{tamilMode\}/g, 'englishMode={englishMode}');

  // Fix TransliterationInput -> Input
  content = content.replace(/<TransliterationInput/g, '<Input variant="unstyled" englishMode={englishMode}');
  content = content.replace(/tamilMode=\{tamilMode\}/g, ''); // in case we missed some or it's extra prop
  content = content.replace(/placeholder=\{tamilMode \? "Item Name \(Tamil\)" : "Item Name"\}/g, 'placeholder={englishMode ? "Item Name" : "Item Name (Tamil)"}');

  // Replace native <input>
  content = content.replace(/<input /g, '<Input variant="unstyled" englishMode={englishMode} ');

  fs.writeFileSync(file, content);
});
console.log('done');
