import React, { useState, useEffect, useMemo, useRef } from "react"
import { useNavigate, useBlocker, useParams } from "react-router-dom"
import { Plus, Trash2, Save, Eye, ChevronDown, ChevronUp, User } from "lucide-react"
import { PartySelector } from "@/components/templates/PartySelector"
import { QuickAddGrid, QuickAddGridContent } from "@/components/templates/QuickAddGrid"
import { ItemSelectorModal } from "@/components/templates/ItemSelectorModal"
import { BillPreviewModal } from "@/components/templates/BillPreviewModal"
import { Button } from "@/components/ui/button"
import { FloatingInput } from "@/components/ui/floating-input"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { usePageStore } from "@/stores/page"
import { useCreateQuotation, useQuotation, useUpdateQuotation } from "./api"
import { useParties, useCreateParty } from "../parties/api"
import { useInventoryItems, useInventoryCategories } from "../inventory/api"
import { useToast } from "@/hooks/use-toast"
import { isTamilScript } from "@/lib/tamilParties"
import { formatMonetary } from "@/lib/utils"

export function QuotationsEntryPage() {
  const navigate = useNavigate()
  const { toast } = useToast()
  const setTitle = usePageStore(state => state.setTitle)
  
  useEffect(() => {
    setTitle("New Quotation")
    return () => setTitle("")
  }, [setTitle])

  const { id } = useParams()
  const { data: existingQuotation, isLoading: isQuotationLoading } = useQuotation(id || null)

  const { mutateAsync: createQuotation, isPending: isCreating } = useCreateQuotation()
  const { mutateAsync: updateQuotation, isPending: isUpdating } = useUpdateQuotation()
  const isPending = isCreating || isUpdating

  const { mutateAsync: createParty } = useCreateParty()

  const { data: parties } = useParties()
  const customers = Array.isArray(parties) ? parties.filter((p: any) => p.type === "customer") : []

  const { data: allInventory } = useInventoryItems()
  const inventoryMode = "sale"
  const inventory = Array.isArray(allInventory) ? allInventory.filter((i: any) => i.itemType === inventoryMode) : []
  const { data: categories } = useInventoryCategories()

  // Step 1: Party Info
  const [partyId, setPartyId] = useState("")
  const [partyName, setPartyName] = useState("")
  const [phone, setPhone] = useState("")
  const [address, setAddress] = useState("")
  const [gstin, setGstin] = useState("")
  
  const englishMode = usePageStore(state => state.englishMode)
  const setEnglishMode = usePageStore(state => state.setEnglishMode)
  const [showClientInfo, setShowClientInfo] = useState(true)
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])
  const [quotationNo, setQuotationNo] = useState("")
  const [priceType, setPriceType] = useState<"retail" | "wholesale">("retail")

  // Step 2: Items
  const [items, setItems] = useState([
    { id: 1, itemId: "", itemName: "", quantity: 1, unitPrice: 0, total: 0, unit: "KG" }
  ])
  const [expandedItemIndex, setExpandedItemIndex] = useState<number | null>(0)
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false)
  const [activeCategoryTab, setActiveCategoryTab] = useState<string>("featured")
  const [itemSelectorOpen, setItemSelectorOpen] = useState(false)
  
  // Step 3: Adjustments & Totals
  const [gstPercentage, setGstPercentage] = useState(18)
  const [enableAdvance, setEnableAdvance] = useState(false)
  const [advanceAmount, setAdvanceAmount] = useState(0)
  const [notes, setNotes] = useState("")
  const [showNotes, setShowNotes] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)

  useEffect(() => {
    if (existingQuotation) {
      setTitle("Edit Quotation")
      setQuotationNo(existingQuotation.quotationNo || "")
      if (existingQuotation.date) {
        setDate(new Date(existingQuotation.date).toISOString().split('T')[0])
      }
      
      if (existingQuotation.customerId) {
        setPartyId(existingQuotation.customerId)
        const matchedParty = Array.isArray(parties) ? parties.find((p: any) => p.id === existingQuotation.customerId) : null
        if (matchedParty) {
          setPartyName(matchedParty.name)
          setPhone(matchedParty.phone || "")
          setAddress(matchedParty.address || "")
          setGstin(matchedParty.gstin || "")
        }
      }
      
      let sd = existingQuotation.structuredData || {}
      if (typeof sd === 'string') {
        try { sd = JSON.parse(sd) } catch (e) { sd = {} }
      }
      
      if (sd.customerName && !existingQuotation.customerId) setPartyName(sd.customerName)
      if (sd.phone && !existingQuotation.customerId) setPhone(sd.phone)
      if (sd.address && !existingQuotation.customerId) setAddress(sd.address)
      if (sd.notes) setNotes(sd.notes)
      if (sd.priceType) setPriceType(sd.priceType)
      if (sd.amountPaid) {
        setEnableAdvance(true)
        setAdvanceAmount(sd.amountPaid)
      }
      
      if (sd.items && Array.isArray(sd.items)) {
        setItems(sd.items.map((i: any, idx: number) => ({
          id: idx,
          itemId: i.itemId || "",
          itemName: i.description || i.itemName || "",
          quantity: i.quantity || 1,
          unitPrice: i.rate || i.unitPrice || 0,
          total: i.amount || i.total || 0,
          unit: i.unit || "KG"
        })))
      }
    }
  }, [existingQuotation, parties, setTitle])

  // Calculations
  const subTotal = items.reduce((sum, item) => sum + (Number(item.total) || 0), 0)
  const totalTax = (subTotal * gstPercentage) / 100
  const grandTotal = subTotal + totalTax
  const balanceDue = enableAdvance ? grandTotal - advanceAmount : grandTotal

  const isDirty = partyName !== "" || items.some(i => i.itemName !== "")
  const isSubmitSuccessful = useRef(false)
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !isSubmitSuccessful.current && isDirty && currentLocation.pathname !== nextLocation.pathname
  )

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault()
        e.returnValue = ""
      }
    }
    window.addEventListener("beforeunload", handleBeforeUnload)
    return () => window.removeEventListener("beforeunload", handleBeforeUnload)
  }, [isDirty])

  // Handlers
  const handleQuickSaveClient = async () => {
    if (!partyName) return
    try {
      const isTamil = isTamilScript(partyName)
      const newParty = await createParty({
        name: partyName,
        nameTamil: isTamil ? partyName : undefined,
        phone,
        address,
        gstin,
        type: "customer"
      })
      if (newParty && newParty.id) {
        setPartyId(newParty.id)
      }
      toast({ title: "Client saved successfully!", variant: "success" })
    } catch (error) {
      toast({ title: "Failed to save client", variant: "destructive" })
    }
  }

  const updateItem = (index: number, field: string, val: string | number) => {
    const newItems = [...items]
    // @ts-ignore
    newItems[index][field] = val
    if (field === "quantity" || field === "unitPrice") {
      newItems[index].total = Number((Number(newItems[index].quantity || 0) * Number(newItems[index].unitPrice || 0)).toFixed(2))
    }
    setItems(newItems)
  }

  const addItemRow = () => {
    setItems([...items, { id: Date.now(), itemId: "", itemName: "", quantity: 1, unitPrice: 0, total: 0, unit: "KG" }])
    setExpandedItemIndex(items.length)
  }

  const removeItemRow = (index: number) => {
    if (items.length > 1) {
      setItems(items.filter((_, i) => i !== index))
    }
  }

  const addItemFromChip = (val: string, providedInvItem?: any) => {
    let newItems = [...items]
    let targetIdx = newItems.findIndex(i => i.itemName.trim() === "")
    
    if (targetIdx === -1) {
      newItems.push({ id: Date.now(), itemId: "", itemName: "", quantity: 1, unitPrice: 0, total: 0, unit: "KG" })
      targetIdx = newItems.length - 1
    }

    newItems[targetIdx].itemName = val
    const invItem = providedInvItem || inventory?.find((i: any) => i.name === val || i.nameTamil === val)
    
    if (invItem) {
      newItems[targetIdx].itemId = invItem.id
      const priceField = priceType === "retail" ? "retailPrice" : "wholesalePrice"
      newItems[targetIdx].unitPrice = Number(invItem[priceField] || invItem.purchasePrice || 0)
      newItems[targetIdx].unit = String(invItem.unit || "KG").toUpperCase()
    }
    
    newItems[targetIdx].total = Number((newItems[targetIdx].quantity * newItems[targetIdx].unitPrice).toFixed(2))
    setItems(newItems)
  }

  const handleItemSelect = (index: number, val: string) => {
    const newItems = [...items]
    newItems[index].itemName = val
    const invItem = inventory?.find((i: any) => i.name === val || i.nameTamil === val)
    
    if (invItem) {
      newItems[index].itemId = invItem.id
      const priceField = priceType === "retail" ? "retailPrice" : "wholesalePrice"
      newItems[index].unitPrice = Number(invItem[priceField] || invItem.purchasePrice || 0)
      newItems[index].unit = String(invItem.unit || "KG").toUpperCase()
    }
    
    newItems[index].total = Number((newItems[index].quantity * newItems[index].unitPrice).toFixed(2))
    setItems(newItems)
  }

  useEffect(() => {
    if (!inventory || inventory.length === 0) return;
    
    setItems(currentItems => {
      let hasChanges = false;
      const newItems = currentItems.map(item => {
        if (!item.itemId) return item;
        
        const invItem = inventory.find((i: any) => i.id === item.itemId);
        if (invItem) {
          const priceField = priceType === "retail" ? "retailPrice" : "wholesalePrice";
          const newPrice = Number(invItem[priceField] || invItem.purchasePrice || 0);
          
          if (newPrice !== item.unitPrice) {
            hasChanges = true;
            return {
              ...item,
              unitPrice: newPrice,
              total: Number((Number(item.quantity || 0) * newPrice).toFixed(2))
            };
          }
        }
        return item;
      });
      
      return hasChanges ? newItems : currentItems;
    });
  }, [priceType, inventory]);

  const handleSave = async () => {
    if (!partyName) {
      toast({ title: "Please select a client", variant: "destructive" })
      return
    }

    const validItems = items.filter(i => i.itemName.trim() !== "")
    if (validItems.length === 0) {
      toast({ title: "Please add at least one item", variant: "destructive" })
      return
    }

    try {
      const payload = {
        title: "QUOTATION",
        quotationNo: quotationNo || "AUTO",
        date: new Date(date),
        customerId: partyId || null,
        status: "Final",
        totalAmount: grandTotal,
        structuredData: {
          customerName: partyName,
          phone: phone,
          address: address,
          notes: notes,
          priceType: priceType,
          subTotal: subTotal,
          taxAmount: totalTax,
          amountPaid: enableAdvance ? advanceAmount : 0,
          items: validItems.map(i => ({
            itemId: i.itemId,
            description: i.itemName,
            quantity: i.quantity,
            rate: i.unitPrice,
            amount: i.total,
            unit: i.unit
          }))
        }
      }
      
      if (id) {
        await updateQuotation({ id, payload })
        toast({ title: "Quotation Updated Successfully", variant: "success" })
      } else {
        await createQuotation(payload)
        toast({ title: "Quotation Saved Successfully", variant: "success" })
      }
      isSubmitSuccessful.current = true
      navigate("/quotations")
    } catch (error) {
      console.error(error)
      toast({ title: "Failed to save quotation", variant: "destructive" })
    }
  }

  return (
    <div className="space-y-4 pb-24 max-w-full overflow-x-hidden">

      {/* Step 1: Party */}
      <Card>
        <CardContent className="pt-3 pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-2 gap-2">
            <div className="flex flex-wrap items-center gap-4 w-full">
              <h3 className="font-semibold text-lg flex items-center gap-2 cursor-pointer" onClick={() => setShowClientInfo(!showClientInfo)}>
                <span className="bg-primary/10 text-primary w-6 h-6 rounded-full flex items-center justify-center text-xs">1</span> 
                Client Information
                {showClientInfo ? <ChevronUp className="w-4 h-4 text-text-muted" /> : <ChevronDown className="w-4 h-4 text-text-muted" />}
              </h3>
              <div className="flex items-center gap-2 sm:border-l border-border sm:pl-4">
                <Label htmlFor="english-mode" className="text-sm font-medium cursor-pointer whitespace-nowrap">English Mode</Label>
                <Switch id="english-mode" checked={englishMode} onCheckedChange={setEnglishMode} />
              </div>
            </div>
          </div>
          
          {showClientInfo && (
            <div className="flex flex-wrap gap-1.5 sm:gap-2 mt-2 items-center">
              <div className="grow basis-[100%] sm:basis-[320px] relative flex items-center">
                <div className="flex-1">
                  <PartySelector 
                    type="customer"
                    parties={customers}
                    partyName={partyName}
                    setPartyName={setPartyName}
                    partyId={partyId}
                    setPartyId={setPartyId}
                    phone={phone}
                    setPhone={setPhone}
                    gstin={gstin}
                    setGstin={setGstin}
                    address={address}
                    setAddress={setAddress}
                    englishMode={englishMode}
                    variant="standard"
                  />
                </div>
              </div>

              <div className="grow basis-[100%] sm:basis-[140px] flex items-center bg-bg border border-border rounded h-[38px]">
                <div className="flex-1 px-2">
                  <Label className="text-[10px] text-text-secondary leading-tight block -mb-1">Date</Label>
                  <Input variant="unstyled" type="date" value={date} onChange={e => setDate(e.target.value)} className="w-full h-5 p-0 border-0 bg-transparent focus:ring-0 shadow-none text-text-primary outline-none text-sm font-medium" />
                </div>
              </div>

              <div className="grow basis-[100%] sm:basis-[160px]">
                <div className="bg-bg border border-border rounded h-[38px] flex items-center">
                  <Select value={priceType} onValueChange={(val: "retail" | "wholesale") => setPriceType(val)}>
                    <SelectTrigger className="w-full h-8 px-2 border-0 bg-transparent focus:ring-0 focus:ring-offset-0 shadow-none text-text-primary text-sm font-medium">
                      <SelectValue placeholder="Price Type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="retail">Retail</SelectItem>
                      <SelectItem value="wholesale">Wholesale</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grow basis-[100%] sm:basis-[150px]">
                <FloatingInput type="tel" englishMode={true} variant="standard" label="Phone Number" placeholder="Phone Number" value={phone} onChange={e => setPhone(e.target.value)} />
              </div>

              <div className="grow basis-[100%] sm:basis-[300px]">
                <FloatingInput variant="standard" label="Address" placeholder="Address" value={address} onChange={e => setAddress(e.target.value)} />
              </div>

              {partyName && !partyId && (
                <div className="shrink-0 w-full sm:w-auto">
                  <Button 
                    type="button" 
                    variant="default" 
                    className="h-9 sm:h-10 w-full rounded-md font-medium text-xs sm:text-sm"
                    onClick={() => handleQuickSaveClient()}
                    disabled={isPending}
                  >
                    <Save className="w-3.5 sm:w-4 h-3.5 sm:h-4 mr-2" />
                    <span>Save Client</span>
                  </Button>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Step 2: Items */}
      <Card>
        <CardContent className="pt-3 pb-3">
          {inventory && inventory.length > 0 && (
            <div className="mb-1">
              <div className="flex items-center justify-between gap-2 border-b border-border/40 pb-1.5 mb-1.5 w-full">
                <div className="flex items-center justify-between sm:justify-start w-full sm:w-auto gap-2 sm:gap-3 shrink-0">
                  <h3 className="font-semibold text-lg flex items-center gap-2 whitespace-nowrap shrink-0">
                    <span className="bg-primary/10 text-primary w-6 h-6 rounded-full flex items-center justify-center text-xs">2</span> 
                    Item Entry
                  </h3>
                  <QuickAddGrid 
                    inventoryMode={inventoryMode} 
                    onAddItem={addItemFromChip} 
                    onOpenFullscreen={() => setItemSelectorOpen(true)}
                    isQuickAddOpen={isQuickAddOpen}
                    setIsQuickAddOpen={setIsQuickAddOpen}
                    activeCategoryTab={activeCategoryTab}
                    setActiveCategoryTab={setActiveCategoryTab}
                    englishMode={englishMode}
                  />
                </div>
              </div>
              
              {isQuickAddOpen && (
                <div className="mb-3">
                  <QuickAddGridContent 
                    inventoryMode={inventoryMode} 
                    onAddItem={addItemFromChip} 
                    onOpenFullscreen={() => setItemSelectorOpen(true)}
                    activeCategoryTab={activeCategoryTab}
                    setActiveCategoryTab={setActiveCategoryTab}
                    englishMode={englishMode}
                  />
                </div>
              )}
            </div>
          )}

          <div className="border border-border/30 rounded-md overflow-hidden bg-surface mb-3 shadow-sm">
            <div className="overflow-x-auto">
              <div className="hidden md:grid gap-2 items-center px-2 py-1.5 text-[9px] text-text-muted font-bold uppercase tracking-wider border-b border-border/30 bg-black/5 min-w-[650px] grid-cols-[4fr_1fr_1fr_1.5fr_1.5fr_40px]">
                <div className="px-2">Item Name</div>
                <div className="px-2">Unit</div>
                <div className="px-2">Qty</div>
                <div className="px-2">Rate (₹)</div>
                <div className="text-right px-2">Total (₹)</div>
                <div></div>
              </div>
              
              <div className="flex flex-col bg-surface min-w-0 md:min-w-[650px]">
                {items.map((item, index) => {
                  const isExpanded = expandedItemIndex === index
                  const gridColsClass = "md:grid-cols-[4fr_1fr_1fr_1.5fr_1.5fr_40px]"
                  return (
                    <div key={item.id} className={`grid transition-all group relative ${gridColsClass} md:gap-2 md:items-center md:px-2 md:py-0 md:border-0 md:border-b md:border-border/10 md:rounded-none md:bg-transparent md:mb-0 md:hover:bg-black/5 last:border-b-0 ${isExpanded ? "grid-cols-2 gap-x-2 gap-y-1.5 items-end p-2 border border-primary/30 rounded-md bg-primary/5 mb-2 shadow-sm" : "grid-cols-1 gap-0 items-center py-2 border-b border-border/20 last:border-b-0 bg-transparent mb-0 hover:bg-black/5"}`}>
                      
                      <div 
                        className={`md:hidden ${isExpanded ? "col-span-2 flex justify-between items-center mb-1 pb-1 border-b border-primary/20" : "flex items-center gap-2 cursor-pointer w-full min-w-0"}`}
                        onClick={(e) => { 
                          if (!isExpanded) {
                            if ((e.target as HTMLElement).closest('button') || (e.target as HTMLElement).closest('input')) return;
                            e.preventDefault(); 
                            setExpandedItemIndex(index) 
                          } else {
                            e.preventDefault(); 
                            setExpandedItemIndex(null)
                          }
                        }}
                      >
                        {isExpanded ? (
                          <>
                            <div className="min-w-0 pr-2">
                              <div className="font-bold truncate text-text-primary text-xs text-text-muted">{item.itemName || "New Item"}</div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="text-[10px] font-semibold text-primary/80 flex items-center justify-end mt-1 cursor-pointer">
                                Close <ChevronUp className="w-3 h-3 ml-0.5"/>
                              </div>
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="flex-1 min-w-0 pr-1">
                              <div className="font-bold truncate text-text-primary text-[15px] leading-tight">{item.itemName || "New Item"}</div>
                              <div className="text-xs text-text-muted mt-0.5 truncate">{item.quantity} {item.unit} × ₹{Number(item.unitPrice || 0).toFixed(2)}</div>
                            </div>
                            <div className="w-16 shrink-0">
                              <Input variant="unstyled" englishMode={englishMode} 
                                className="w-full h-8 px-1 text-sm font-bold bg-black/5 border border-border/40 rounded-md text-center focus:outline-none focus:ring-1 focus:ring-primary shadow-inner" 
                                placeholder="Qty" 
                                type="number" 
                                value={item.quantity} 
                                onClick={e => e.stopPropagation()}
                                onChange={e => updateItem(index, "quantity", e.target.value)}
                                onFocus={(e) => { 
                                  if (Number(item.quantity) === 1) updateItem(index, "quantity", "");
                                  else e.target.select();
                                }}
                                onBlur={(e) => { if (e.target.value === "") updateItem(index, "quantity", 1) }} 
                              />
                            </div>
                            <div className="shrink-0 text-right min-w-[50px] pl-1">
                              <div className="font-bold text-[15px] text-primary">₹{Number(item.total || 0).toFixed(2)}</div>
                            </div>
                            <div className="shrink-0 pl-1">
                              <button 
                                className="p-1.5 text-text-muted hover:text-red-500 hover:bg-red-50 rounded-full transition-colors"
                                onClick={(e) => { 
                                  e.stopPropagation(); 
                                  removeItemRow(index);
                                }}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </>
                        )}
                      </div>

                      <div className={`col-span-2 md:col-span-1 min-w-0 ${!isExpanded ? "hidden md:block" : "block"}`}>
                        <Input englishMode={englishMode} variant="standard" 
                          placeholder={englishMode ? "Item Name" : "Item Name"}
                          value={item.itemName}
                          onChange={(e: any) => updateItem(index, "itemName", e.target.value)}
                          onFocus={() => setExpandedItemIndex(index)}
                          className="w-full h-8 px-2 text-xs font-medium bg-black/5 md:bg-transparent border border-border/40 md:border-transparent md:hover:border-border/40 md:focus:bg-surface rounded focus:outline-none focus:ring-1 focus:ring-primary shadow-inner md:shadow-none transition-all duration-200"
                          list={`inventory-list-${index}`}
                        />
                        <datalist id={`inventory-list-${index}`}>
                          {inventory.map((invItem: any) => (
                            <option key={invItem.id} value={invItem.name} />
                          ))}
                        </datalist>
                      </div>

                      <div className={`col-span-1 min-w-0 ${!isExpanded ? "hidden md:block" : "block"}`}>
                        <span className="text-[10px] text-text-muted md:hidden font-semibold mb-0.5 block">Unit</span>
                        <Select value={item.unit || "KG"} onValueChange={(val) => updateItem(index, "unit", val)}>
                          <SelectTrigger className="w-full h-8 px-2 text-xs font-medium bg-black/5 md:bg-transparent border border-border/40 md:border-transparent md:hover:border-border/40 md:focus:bg-surface rounded focus:outline-none focus:ring-1 focus:ring-primary shadow-inner md:shadow-none transition-all duration-200">
                            <SelectValue placeholder="Unit" />
                          </SelectTrigger>
                          <SelectContent>
                            {["PCS", "KGS", "MTR", "BOX", "DOZEN", "LTR", "TON", "KG"].map(u => (
                              <SelectItem key={u} value={u}>{u}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className={`col-span-1 min-w-0 ${!isExpanded ? "hidden md:block" : "block"}`}>
                        <span className="text-[10px] text-text-muted md:hidden font-semibold mb-0.5 block">Qty</span>
                        <Input variant="unstyled"  
                          className="w-full h-8 px-2 text-xs font-medium bg-black/5 md:bg-transparent border border-border/40 md:border-transparent md:hover:border-border/40 md:focus:bg-surface rounded focus:outline-none focus:ring-1 focus:ring-primary shadow-inner md:shadow-none placeholder:text-text-muted transition-all duration-200" 
                          placeholder="Qty" 
                          type="number" 
                          value={item.quantity} 
                          onChange={e => updateItem(index, "quantity", e.target.value)} 
                          onFocus={(e) => { 
                            if (Number(item.quantity) === 1) updateItem(index, "quantity", "");
                            else e.target.select();
                          }}
                          onBlur={(e) => { if (e.target.value === "") updateItem(index, "quantity", 1) }} 
                          required 
                        />
                      </div>

                      <div className={`col-span-1 min-w-0 ${!isExpanded ? "hidden md:block" : "block"}`}>
                        <span className="text-[10px] text-text-muted md:hidden font-semibold mb-0.5 block">Rate (₹)</span>
                        <Input variant="unstyled" isMonetary={true}
                          rateFocusBehavior={true}
                          className="w-full h-8 px-2 text-xs font-medium bg-black/5 md:bg-transparent border border-border/40 md:border-transparent md:hover:border-border/40 md:focus:bg-surface rounded focus:outline-none focus:ring-1 focus:ring-primary shadow-inner md:shadow-none placeholder:text-text-muted transition-all duration-200" 
                          placeholder="Rate" 
                          type="number" 
                          value={item.unitPrice} 
                          onChange={e => updateItem(index, "unitPrice", e.target.value)} 
                          required 
                        />
                      </div>

                      <div className={`col-span-1 min-w-0 ${!isExpanded ? "hidden md:block" : "block"}`}>
                        <span className="text-[10px] text-text-muted md:hidden font-semibold mb-0.5 block">Total (₹)</span>
                        <Input variant="unstyled"  
                          className="w-full h-8 px-2 text-xs font-mono font-bold bg-white md:bg-transparent border border-border rounded md:border-transparent md:text-right focus:outline-none focus:ring-1 focus:ring-primary shadow-inner md:shadow-none text-primary transition-all duration-200" 
                          placeholder="Total" 
                          type="text" 
                          value={Number(item.total).toFixed(2)} 
                          readOnly
                        />
                      </div>

                      <div className={`col-span-2 md:col-span-1 md:flex md:justify-center md:mt-0 ${!isExpanded ? "hidden md:flex justify-center" : "col-span-2 flex justify-end mt-2"}`}>
                        {isExpanded ? (
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            onClick={() => removeItemRow(index)}
                            className="text-destructive hover:bg-destructive/10 hover:text-destructive text-xs h-8 w-full md:hidden"
                          >
                            <Trash2 className="w-3.5 h-3.5 mr-1.5" /> Remove Line
                          </Button>
                        ) : null}
                        <button 
                          className={`p-1.5 text-text-muted hover:text-red-500 hover:bg-red-50 rounded-full transition-colors ${!isExpanded ? "hidden md:block opacity-0 group-hover:opacity-100" : "hidden md:block"}`}
                          onClick={(e) => { 
                            e.stopPropagation(); 
                            removeItemRow(index);
                          }}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>

          <div className="flex justify-center mt-1 w-full">
            <Button 
              variant="default" 
              onClick={addItemRow}
              className="rounded-full shadow-md bg-primary hover:bg-primary/90 text-white font-medium text-xs px-6 h-9 transition-all hover:shadow-lg active:scale-95"
            >
              <Plus className="w-3.5 h-3.5 mr-1.5" /> Add New Item
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Step 3: Adjustments & Totals */}
      <div className="grid grid-cols-1 md:grid-cols-[1fr_350px] gap-4">
        
        <Card className="h-fit">
          <CardContent className="pt-3 pb-3">
            <h3 className="font-semibold text-lg flex items-center gap-2 mb-3">
              <span className="bg-primary/10 text-primary w-6 h-6 rounded-full flex items-center justify-center text-xs">3</span> 
              Adjustments
            </h3>
            
            <div className="space-y-0 divide-y divide-border/40 border border-border/40 rounded-lg bg-surface overflow-hidden">
              <div className="flex items-center justify-between p-3 hover:bg-black/5 transition-colors cursor-pointer" onClick={() => setShowNotes(!showNotes)}>
                <div className="font-medium text-sm text-text-primary">Notes / Remarks</div>
                <Switch checked={showNotes} onCheckedChange={setShowNotes} onClick={e => e.stopPropagation()} />
              </div>
              {showNotes && (
                <div className="p-3 bg-black/5 animate-in slide-in-from-top-2">
                  <Input 
                    variant="standard" 
                    englishMode={englishMode}
                    placeholder="E.g. Valid for 30 days" 
                    value={notes} 
                    onChange={e => setNotes(e.target.value)} 
                    className="w-full text-sm bg-white"
                  />
                </div>
              )}

              <div className="flex items-center justify-between p-3 hover:bg-black/5 transition-colors cursor-pointer" onClick={() => setEnableAdvance(!enableAdvance)}>
                <div className="font-medium text-sm text-text-primary">Advance Paid</div>
                <Switch checked={enableAdvance} onCheckedChange={setEnableAdvance} onClick={e => e.stopPropagation()} />
              </div>
              {enableAdvance && (
                <div className="p-3 bg-black/5 flex items-center gap-3 animate-in slide-in-from-top-2">
                  <div className="flex-1">
                    <Label className="text-[10px] text-text-secondary leading-tight block mb-1">Advance Amount (₹)</Label>
                    <Input 
                      type="number"
                      variant="standard" 
                      placeholder="0.00" 
                      value={advanceAmount || ""} 
                      onChange={e => setAdvanceAmount(Number(e.target.value))} 
                      className="w-full text-sm font-bold bg-white"
                    />
                  </div>
                </div>
              )}

              <div className="p-3 flex items-center justify-between">
                <div className="font-medium text-sm text-text-primary">Quotation Tax (GST %)</div>
                <Input 
                  type="number" 
                  value={gstPercentage} 
                  onChange={e => setGstPercentage(Number(e.target.value))}
                  className="w-20 text-sm text-right h-8"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-primary/20 shadow-md">
          <CardContent className="p-0">
            <div className="p-4 border-b border-border/40">
              <h3 className="font-bold text-primary text-sm mb-3">Quotation Summary</h3>
              <div className="space-y-2">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-text-secondary">Subtotal</span>
                  <span className="font-semibold text-text-primary tabular-nums">₹{subTotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-text-secondary">Tax Amount ({gstPercentage}%)</span>
                  <span className="font-semibold text-text-primary tabular-nums">₹{totalTax.toFixed(2)}</span>
                </div>
              </div>
            </div>

            <div className="p-4 bg-primary/5 flex justify-between items-center">
              <span className="font-bold text-base text-text-primary">Grand Total</span>
              <span className="font-black text-xl text-primary tabular-nums">₹{grandTotal.toFixed(2)}</span>
            </div>

            {enableAdvance && advanceAmount > 0 && (
              <div className="p-4 border-t border-border/40 bg-orange-50/50 flex justify-between items-center text-orange-700">
                <span className="font-bold text-sm">Balance Due</span>
                <span className="font-bold text-lg tabular-nums">₹{balanceDue.toFixed(2)}</span>
              </div>
            )}

            <div className="p-4 pt-2 grid grid-cols-2 gap-2">
              <Button 
                variant="outline" 
                className="w-full h-10 border-primary/20 text-primary hover:bg-primary/5 font-medium text-xs sm:text-sm"
                onClick={() => setPreviewOpen(true)}
              >
                <Eye className="w-3.5 sm:w-4 h-3.5 sm:h-4 mr-2" /> Preview
              </Button>
              <Button 
                variant="default" 
                className="w-full h-10 bg-primary hover:bg-primary/90 text-white font-medium text-xs sm:text-sm shadow-md"
                onClick={handleSave}
                disabled={isPending}
              >
                <Save className="w-3.5 sm:w-4 h-3.5 sm:h-4 mr-2" /> Save
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <ItemSelectorModal 
        open={itemSelectorOpen}
        onClose={() => setItemSelectorOpen(false)}
        onSelect={(val, item) => addItemFromChip(val, item)}
        context={inventoryMode as any}
        englishMode={englishMode}
      />

      {previewOpen && (
        <BillPreviewModal
          open={previewOpen}
          onOpenChange={setPreviewOpen}
          templateType="quotation"
          data={{
            title: "QUOTATION",
            quotationNo: quotationNo || "AUTO",
            date: date,
            partyName: partyName || "Client Name",
            phone: phone,
            address: address,
            notes: notes,
            items: items.map(i => ({
              itemName: i.itemName || "Item Description",
              quantity: i.quantity,
              unitPrice: Number(i.unitPrice) || 0,
              total: Number(i.total) || 0
            })),
            subTotal: subTotal,
            totalTax: totalTax,
            grandTotal: grandTotal,
            roundOffAmount: 0,
            amountPaid: enableAdvance ? advanceAmount : 0,
            balanceDue: balanceDue,
            settings: {}
          }}
        />
      )}
    </div>
  )
}

