import fs from 'fs';
const filepath = 'src/modules/sales/entry.tsx';
let content = fs.readFileSync(filepath, 'utf8');

const regex = /<Select value=\{taxMode\}>[\s\S]*?\{partyName && !partyId && \(/;

const replacement = `<Select value={taxMode}>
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

                  <div className={\`grow \${isWalkIn ? "basis-[100%] sm:basis-[150px]" : "basis-[100%] sm:basis-[160px]"}\`}>
                    <FloatingInput englishMode={englishMode} variant="standard" label="Bill Number" value={billNumber} placeholder={defaultBillNumber ? \`AUTO (\${defaultBillNumber})\` : "AUTO"} onChange={e => setBillNumber(e.target.value)} />
                  </div>

                  <div className={\`grow \${isWalkIn ? "basis-[100%] sm:basis-[150px]" : "basis-[100%] sm:basis-[160px]"}\`}>
                    <FloatingInput englishMode={englishMode} variant="standard" label="PO Number" placeholder="PO Number" value={poNumber} onChange={e => setPoNumber(e.target.value)} />
                  </div>

                  {!isWalkIn && (
                    <>
                      <div className="grow basis-[100%] sm:basis-[150px]">
                        <FloatingInput englishMode={englishMode} variant="standard" label="Phone Number" placeholder="Phone Number" value={phone} onChange={e => setPhone(e.target.value)} />
                      </div>

                      {/* Group Address and Previous Bills together to share space cleanly */}
                      <div className="grow basis-[100%] sm:basis-[500px] flex flex-col sm:flex-row gap-1.5 sm:gap-2">
                        <div className="grow basis-[100%] sm:basis-[60%]">
                          <FloatingInput englishMode={englishMode} variant="standard" label="Address" placeholder="Address" value={address} onChange={e => setAddress(e.target.value)} />
                        </div>
                        
                        <div className="grow basis-[100%] sm:basis-[40%] flex items-center gap-2">
                          <div className="flex-1">
                            <Select 
                              value={selectedPreviewBill}
                            >
                              <SelectTrigger className={\`h-8 min-h-[32px] text-xs px-2 py-1 \${previousBills.length === 0 ? "opacity-50" : ""}\`}>
                                <SelectValue placeholder={previousBills.length > 0 ? "Previous Bills" : "No previous bills"} />
                              </SelectTrigger>
                              <SelectContent>
                                {previousBills.map((b: any) => (
                                  <SelectItem key={b.id} value={b.id}>
                                    {b.billNumber} (₹{b.amountPaid})
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <Button 
                            type="button" 
                            variant="outline" 
                            size="icon" 
                            className="h-8 w-8 shrink-0" 
                            disabled={!selectedPreviewBill}
                            onClick={() => {
                              if (selectedPreviewBill) {
                                const bill = previousBills.find((b: any) => b.id === selectedPreviewBill)
                                if (bill) {
                                  setPastBillData({
                                    documentType: bill.billClass === "tax" ? "TAX INVOICE" : "ESTIMATE",
                                    documentNo: bill.billNumber,
                                    poNumber: bill.poNumber || "",
                                    date: bill.date,
                                    refNoAndDate: bill.ewayBillNumber || "",
                                    vehicleNo: bill.vehicleNumber || "",
                                    paymentTerms: bill.notes || "",
                                    dispatchFromName: dispatchFromName,
                                    dispatchFromAddress: dispatchFromAddress,
                                    shippingName: bill.shippingName || "",
                                    shippingAddress: bill.shippingAddress || "",
                                    partyName: bill.party?.name || "Walk-in",
                                    gstin: bill.party?.gstin || "",
                                    phone: bill.party?.phone || "",
                                    address: bill.party?.address || "",
                                    items: bill.items,
                                    subTotal: Number(bill.subTotal),
                                    totalTax: Number(bill.taxAmount),
                                    taxDetails: bill.taxDetails || [],
                                    grandTotal: Number(bill.totalAmount),
                                    roundOffAmount: Number(bill.roundOff),
                                    amountPaid: Number(bill.amountPaid),
                                    balanceDue: Number(bill.totalAmount) - Number(bill.amountPaid),
                                    settings
                                  })
                                  setPastBillPreviewOpen(true)
                                }
                              }
                            }}
                          >
                            <Eye className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>

                      {partyName && !partyId && (`;

content = content.replace(regex, replacement);
fs.writeFileSync(filepath, content);
console.log("Restored properly");
