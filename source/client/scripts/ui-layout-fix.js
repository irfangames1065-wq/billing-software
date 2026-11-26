import fs from 'fs';
const filepath = 'src/modules/sales/entry.tsx';
let content = fs.readFileSync(filepath, 'utf8');

// 1. Relocate Vehicle Number & update basis classes

const topInputsRegex = /<div className=\{`grow \$\{isWalkIn \? "basis-\[calc\(50\%-5px\)\] sm:basis-\[200px\]" : "basis-\[calc\(50\%-5px\)\] sm:basis-\[130px\]"\}\`\}>[\s\S]*?<div className=\{`grow \$\{isWalkIn \? "basis-\[100\%\] sm:basis-\[150px\]" : "basis-\[100\%\] sm:basis-\[160px\]"\}\`\}>[\s\S]*?onChange=\{e => setPoNumber\(e\.target\.value\)\} \/>\s*<\/div>/;

const topInputsReplacement = `<div className={\`grow \${isWalkIn ? "basis-[calc(50%-5px)] sm:basis-[200px]" : "basis-[calc(50%-5px)] sm:basis-[110px]"}\`}>
                    <FloatingInput variant="standard" type="date" label="Date" placeholder="Date" value={billDate} onChange={e => setBillDate(e.target.value)} />
                  </div>

                  <div className={\`grow \${isWalkIn ? "basis-[calc(50%-5px)] sm:basis-[200px]" : "basis-[calc(50%-5px)] sm:basis-[80px]"}\`}>
                    <Select value={taxMode}>
                      <SelectTrigger className="h-8 min-h-[32px] text-xs px-2 py-1">
                        <SelectValue placeholder="Tax Mode" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="gst">GST</SelectItem>
                        <SelectItem value="igst">IGST</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {!isWalkIn && (
                    <div className="grow basis-[calc(50%-5px)] sm:basis-[150px]">
                      <FloatingInput englishMode={englishMode} variant="standard" label="GSTIN" placeholder="GSTIN" value={gstin} onChange={e => setGstin(e.target.value)} />
                    </div>
                  )}

                  <div className={\`grow \${isWalkIn ? "basis-[100%] sm:basis-[130px]" : "basis-[100%] sm:basis-[130px]"}\`}>
                    <FloatingInput englishMode={englishMode} variant="standard" label="Bill Number" value={billNumber} placeholder={defaultBillNumber ? \`AUTO (\${defaultBillNumber})\` : "AUTO"} onChange={e => setBillNumber(e.target.value)} />
                  </div>

                  <div className={\`grow \${isWalkIn ? "basis-[100%] sm:basis-[140px]" : "basis-[100%] sm:basis-[140px]"}\`}>
                    <FloatingInput englishMode={englishMode} variant="standard" label="Vehicle Number" placeholder="Vehicle Number" list="vehicle-numbers" value={vehicleNumber} onChange={e => setVehicleNumber(e.target.value.toUpperCase())} />
                    <datalist id="vehicle-numbers">
                      {partyVehicleNumbers.map((num, i) => <option key={i} value={num} />)}
                    </datalist>
                  </div>

                  <div className={\`grow \${isWalkIn ? "basis-[100%] sm:basis-[150px]" : "basis-[100%] sm:basis-[160px]"}\`}>
                    <FloatingInput englishMode={englishMode} variant="standard" label="PO Number" placeholder="PO Number" value={poNumber} onChange={e => setPoNumber(e.target.value)} />
                  </div>`;

content = content.replace(topInputsRegex, topInputsReplacement);

// 2. Remove Vehicle number from the Transport section and rename to "Optionals"

const transportRegex = /<Label className="text-\[13px\] font-medium">Transport \/ E-Way Bill<\/Label>[\s\S]*?<div className="grid gap-1\.5 grid-cols-1 md:grid-cols-3 mt-1\.5 mb-1\.5">\s*<div>\s*<FloatingInput englishMode=\{englishMode\} variant="standard" label="Vehicle Number" placeholder="Vehicle Number" list="vehicle-numbers" value=\{vehicleNumber\} onChange=\{e => setVehicleNumber\(e\.target\.value\.toUpperCase\(\)\)\} \/>\s*<datalist id="vehicle-numbers">\s*\{partyVehicleNumbers\.map\(\(num, i\) => <option key=\{i\} value=\{num\} \/>\)\}\s*<\/datalist>\s*<\/div>/;

const transportReplacement = `<Label className="text-[13px] font-medium">Optionals</Label>
                      <Switch checked={showTransport} onCheckedChange={setShowTransport} />
                    </div>
                    {showTransport && (
                      <div className="px-2 pb-2 pt-0 border-t border-border/40 bg-black/5 animate-in slide-in-from-top-2">
                        <div className="grid gap-1.5 grid-cols-1 md:grid-cols-2 mt-1.5 mb-1.5">`;

content = content.replace(transportRegex, transportReplacement);


fs.writeFileSync(filepath, content);
console.log("Modifications applied successfully");
