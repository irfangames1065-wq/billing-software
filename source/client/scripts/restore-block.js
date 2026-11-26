import fs from 'fs';
const filepath = 'src/modules/sales/entry.tsx';
let content = fs.readFileSync(filepath, 'utf8');

const regex = /<SelectContent>[\s\S]*?\{partyName && !partyId && \(/;

const replacement = `<SelectContent>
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
console.log("Restored");
