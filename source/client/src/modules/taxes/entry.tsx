import { useState, useEffect, useMemo, useRef } from "react"
import { useNavigate, useBlocker } from "react-router-dom"
import { Save, Truck, ArrowLeft, Trash2, FileText, Eye, ChevronDown, ChevronUp, Plus, X, LayoutGrid } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { usePageStore } from "@/stores/page"
import { useCreateTaxBill } from "./api"
import { useSettings, useNextBillNumber } from "../settings/api"
import { useToast } from "@/hooks/use-toast"
import { calculateTaxBreakdown } from "@/lib/taxCalculator"
import { BillPreviewModal } from "@/components/templates/BillPreviewModal"
import { FloatingInput } from "@/components/ui/floating-input"
import { useParties, useCreateParty } from "../parties/api"
import { PartySelector } from "@/components/templates/PartySelector"
import { PartySummary } from "@/components/templates/PartySummary"
import { useInventoryItems, useInventoryCategories, useUpdateInventoryItem, useDeleteInventoryItem } from "../inventory/api"
import { ItemSelectorModal } from "@/components/templates/ItemSelectorModal"
import { QuickAddGrid, QuickAddGridContent } from "@/components/templates/QuickAddGrid"
import { cn } from "@/lib/utils"
import { parseMonetary } from "@/lib/utils"
import {
  getInitialShowFooterMessage,
  getInitialFooterMessageEnglish,
  getInitialFooterMessageTamil,
  saveFooterPreferences
} from "@/lib/footerPreferences"
import { isTamilScript } from "@/lib/tamilParties"

export function TaxBillEntryPage({ defaultTab = "eway" }: { defaultTab?: "eway" | "debit_note" | "credit_note" }) {
  const navigate = useNavigate()
  const { mutateAsync: createTaxBill, isPending } = useCreateTaxBill()
  const { toast } = useToast()
  const { data: settings } = useSettings()
  const { data: parties = [] } = useParties()
  const { mutateAsync: createParty } = useCreateParty()

  const setTitle = usePageStore(state => state.setTitle)
  useEffect(() => {
    setTitle(defaultTab === "eway" ? "E-Way Bill" : defaultTab === "debit_note" ? "Debit Note" : "Credit Note")
    return () => setTitle("")
  }, [setTitle, defaultTab])

  const [activeTab, setActiveTab] = useState<"eway" | "debit_note" | "credit_note">(defaultTab)
  const { data: defaultBillNumber } = useNextBillNumber(activeTab as any)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [showDetails, setShowDetails] = useState(true)

  const { data: inventory } = useInventoryItems()
  const { data: categories } = useInventoryCategories()
  const englishMode = usePageStore(state => state.englishMode)
  const setEnglishMode = usePageStore(state => state.setEnglishMode)
  
  const [itemSelectorOpen, setItemSelectorOpen] = useState(false)
  const [expandedItemIndex, setExpandedItemIndex] = useState<number | null>(null)
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false)
  const [activeCategoryTab, setActiveCategoryTab] = useState("featured")

  const [showTransportDetails, setShowTransportDetails] = useState(true)
  const [showDocumentDetails, setShowDocumentDetails] = useState(true)
  const [showPartyDetails, setShowPartyDetails] = useState(true)
  const [showNotes, setShowNotes] = useState(false)

  const { mutateAsync: updateInventoryItem } = useUpdateInventoryItem()
  const { mutateAsync: deleteInventoryItem } = useDeleteInventoryItem()
  const availableUnits = ["NOS", "KGS", "LTR", "MTR", "BOX", "PKT", "DOZ", "SET"]
  


  const autocompleteSuggestions = useMemo(() => {
    if (!inventory) return []
    const suggestions = new Set<string>()
    inventory.forEach((i: any) => {
      if (i.name) suggestions.add(i.name)
      if (i.tags) {
        try {
          const parsed = JSON.parse(i.tags)
          if (Array.isArray(parsed)) {
            parsed.forEach((t: any) => { if (t.name) suggestions.add(t.name) })
          }
        } catch {
          i.tags.split(",").forEach((t: string) => { if (t.trim()) suggestions.add(t.trim()) })
        }
      }
    })
    return Array.from(suggestions)
  }, [inventory])

  const [date, setDate] = useState(new Date().toISOString().split('T')[0])
  const [taxMode, setTaxMode] = useState<"gst" | "igst">("gst")
  const [billType, setBillType] = useState<"sale" | "purchase">("sale")
  const [priceType, setPriceType] = useState<"retail" | "wholesale">("retail")
  const [items, setItems] = useState<Array<{
    id: number
    itemId: string
    itemName: string
    hsnCode: string
    unit: string
    quantity: number | string
    unitPrice: number | string
    taxRate: number
    total: number | string
  }>>([
    { id: 1, itemId: "", itemName: "", hsnCode: "", unit: "KG", quantity: 1, unitPrice: 0, taxRate: 18, total: 0 }
  ])

  const activeUnits = useMemo(() => {
    const units = new Set<string>(availableUnits)
    items.forEach(item => {
      if (item.unit) units.add(item.unit)
    })
    return Array.from(units)
  }, [availableUnits, items])

  const [ewayBillNumber, setEwayBillNumber] = useState("")
  const [vehicleNumber, setVehicleNumber] = useState("")
  const [transporterName, setTransporterName] = useState("")
  const [distance, setDistance] = useState("")
  const [transportReason, setTransportReason] = useState("Supply")

  const [partyId, setPartyId] = useState("")
  const [partyName, setPartyName] = useState("")
  const [gstin, setGstin] = useState("")
  const [address, setAddress] = useState("")
  const [phone, setPhone] = useState("")
  const [documentNo, setDocumentNo] = useState("")

  const [showShipping, setShowShipping] = useState(false)
  const [shippingName, setShippingName] = useState("")
  const [shippingAddress, setShippingAddress] = useState("")
  const [shippingPartyId, setShippingPartyId] = useState("")
  const [shippingGstin, setShippingGstin] = useState("")
  const [shippingPhone, setShippingPhone] = useState("")

  const previousDefaultRef = useRef<string | undefined>(undefined)

  // Auto-prefill based on active tab
  useEffect(() => {
    if (defaultBillNumber && (!ewayBillNumber && !documentNo || ewayBillNumber === previousDefaultRef.current || documentNo === previousDefaultRef.current)) {
      if (activeTab === "eway") {
        setEwayBillNumber(defaultBillNumber)
      } else if (activeTab === "debit_note" || activeTab === "credit_note") {
        setDocumentNo(defaultBillNumber)
      }
      previousDefaultRef.current = defaultBillNumber
    }
  }, [defaultBillNumber, activeTab, ewayBillNumber, documentNo])

  const [refNoAndDate, setRefNoAndDate] = useState("")
  const [paymentTerms, setPaymentTerms] = useState("")
  const [notes, setNotes] = useState("")
  const [paymentMode, setPaymentMode] = useState<"cash" | "bank" | "cheque" | "upi">("cash")
  const [amountPaid, setAmountPaid] = useState(0)

  const [dispatchFromName, setDispatchFromName] = useState("")
  const [dispatchFromAddress, setDispatchFromAddress] = useState("")
  const [showDispatch, setShowDispatch] = useState(false)

  const [showBankDetails, setShowBankDetails] = useState(true)
  const [bankDetails, setBankDetails] = useState<any>(null)
  const [showDeclaration, setShowDeclaration] = useState(true)
  const [declaration, setDeclaration] = useState("We Declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.")
  const [showTerms, setShowTerms] = useState(true)
  const [showFooterMessage, setShowFooterMessage] = useState(() => getInitialShowFooterMessage())
  const [footerMessageEnglish, setFooterMessageEnglish] = useState(() => getInitialFooterMessageEnglish())
  const [footerMessageTamil, setFooterMessageTamil] = useState(() => getInitialFooterMessageTamil())
  const [termsOfDelivery, setTermsOfDelivery] = useState("Goods once sold should not be taken back. Interest of 24% will be charged if payment is not made within 15 days from the date of invoice.")

  const [advancePaid, setAdvancePaid] = useState(false)
  const [roundOff, setRoundOff] = useState(true)
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({})

  const toggleCollapse = (section: string) => setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }))

  const [draftPrompt, setDraftPrompt] = useState<{ show: boolean, draftData: any }>({ show: false, draftData: null })

  // Draft loading and saving
  const draftKey = `taxes_${activeTab}_draft`
  
  useEffect(() => {
    const draftStr = localStorage.getItem(draftKey)
    if (draftStr) {
      try {
        const draft = JSON.parse(draftStr)
        if (draft.showFooterMessage !== undefined) setShowFooterMessage(draft.showFooterMessage)
      if (draft.footerMessageEnglish) setFooterMessageEnglish(draft.footerMessageEnglish)
      if (draft.footerMessageTamil) setFooterMessageTamil(draft.footerMessageTamil)
      setDraftPrompt({ show: true, draftData: draft })
      } catch (e) {}
    } else {
      setDraftPrompt({ show: false, draftData: null })
    }
  }, [draftKey])

  useEffect(() => {
    if (draftPrompt.show) return;
    const draft = {
      date, taxMode, billType, priceType, items, ewayBillNumber, vehicleNumber,
      transporterName, distance, transportReason, partyId, partyName, gstin, address, phone,
      dispatchFromName, dispatchFromAddress, documentNo,
      refNoAndDate, paymentTerms, advancePaid, roundOff,
      showShipping, shippingName, shippingAddress, shippingPartyId, shippingGstin, shippingPhone
    , showFooterMessage, footerMessageEnglish, footerMessageTamil }
    if (partyName || items.some(i => i.itemName) || showShipping || shippingName) {
      localStorage.setItem(draftKey, JSON.stringify(draft))
    } else {
      localStorage.removeItem(draftKey)
    }
  }, [draftPrompt.show, activeTab, draftKey, date, taxMode, billType, priceType, items, ewayBillNumber, vehicleNumber, transporterName, distance, transportReason, partyId, partyName, gstin, address, phone, dispatchFromName, dispatchFromAddress, documentNo, refNoAndDate, paymentTerms, showShipping, shippingName, shippingAddress, shippingPartyId, shippingGstin, shippingPhone, showDispatch])

  const handleQuickSaveShippingParty = async () => {
    if (!shippingName) return
    try {
      const isTamil = isTamilScript(shippingName)
      const newParty = await createParty({
        name: shippingName,
        nameTamil: isTamil ? shippingName : undefined,
        phone: shippingPhone,
        address: shippingAddress,
        gstin: shippingGstin,
        type: "customer"
      })
      if (newParty && newParty.id) {
        setShippingPartyId(newParty.id)
      }
      toast({ title: "Shipping party saved successfully!", variant: "success" })
    } catch (error) {
      toast({ title: "Failed to save shipping party", variant: "destructive" })
    }
  }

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
        e.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [isDirty])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault()
        if (!isPending) handleSave(e)
      }
      if (e.altKey && e.key === 'n') {
        e.preventDefault()
        addItemRow()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPending, activeTab, date, items, partyId, ewayBillNumber, documentNo, refNoAndDate, transportReason])

  useEffect(() => {
    if (settings?.business_profile) {
      const bProfile = settings.business_profile
      if (!dispatchFromName) setDispatchFromName((!englishMode && bProfile.companyNameTamil) ? bProfile.companyNameTamil : (bProfile.companyName || bProfile.name || ""))
      if (!dispatchFromAddress) setDispatchFromAddress((!englishMode && bProfile.addressTamil) ? bProfile.addressTamil : (bProfile.address || ""))
      
      if (!bankDetails) {
        setBankDetails({
          bankName: settings.business_profile.bankName || "",
          branchName: settings.business_profile.branchName || "",
          accountNumber: settings.business_profile.accountNumber || "",
          ifscCode: settings.business_profile.ifscCode || ""
        })
      }
    }
  }, [settings])

  const updateItem = (index: number, field: string, val: string | number) => {
    const newItems = [...items]
    // @ts-ignore
    newItems[index][field] = val
    if (field === "quantity" || field === "unitPrice" || field === "taxRate") {
      newItems[index].total = Number((Number(newItems[index].quantity || 0) * Number(newItems[index].unitPrice || 0)).toFixed(2))
    }
    setItems(newItems)
  }

  const handleItemSelect = (index: number, val: string) => {
    const newItems = [...items]
    const finalVal = val
    newItems[index].itemName = finalVal
    let matchedRate = 0
    const invItem = inventory?.find((i: any) => {
      if (i.name === finalVal || i.nameTamil === finalVal) return true
      if (i.tags) {
        try {
          const parsed = JSON.parse(i.tags)
          if (Array.isArray(parsed)) {
            const matchedTag = parsed.find((t:any) => t.name.toLowerCase() === finalVal.toLowerCase())
            if (matchedTag) {
              matchedRate = Number(matchedTag.rate) || 0
              return true
            }
          }
        } catch {
          const tagsArray = i.tags.split(',').map((t: string) => t.trim().toLowerCase())
          if (tagsArray.includes(finalVal.toLowerCase())) return true
        }
      }
      return false
    })
    if (invItem) {
      newItems[index].itemId = invItem.id
      newItems[index].hsnCode = (invItem.hsnCode || "").toUpperCase()
      let u1 = String(invItem.unit || "").trim().toUpperCase()
      newItems[index].unit = (u1 === "" || u1 === "UNIT" || u1 === "NULL" || u1 === "UNDEFINED" || u1 === "KGS") ? "KG" : u1
      newItems[index].taxRate = Number(invItem.taxRate || 0)
      if (activeTab === "debit_note" || activeTab === "credit_note") {
        newItems[index].unitPrice = 0
        newItems[index].total = 0
      } else {
        if (matchedRate > 0) {
          newItems[index].unitPrice = matchedRate
        } else {
          const priceField = priceType === "retail" ? "retailPrice" : "wholesalePrice"
          newItems[index].unitPrice = Number(invItem[priceField] || invItem.purchasePrice || 0)
        }
        newItems[index].total = Number((Number(newItems[index].quantity || 0) * Number(newItems[index].unitPrice || 0)).toFixed(2))
      }
    }
    setItems(newItems)
  }

  const addItemFromChip = (val: string, providedInvItem?: any, overrideRate?: number) => {
    let newItems = [...items]
    let targetIdx = newItems.findIndex(i => i.itemName.trim() === "")
    
    if (targetIdx === -1) {
      newItems.push({ id: Date.now(), itemId: "", itemName: "", hsnCode: "", unit: "KG", quantity: 1, unitPrice: 0, taxRate: 18, total: 0 })
      targetIdx = newItems.length - 1
    }
    
    newItems[targetIdx].itemName = val
    const invItem = providedInvItem || inventory?.find((i: any) => i.name === val)
    if (invItem) {
      newItems[targetIdx].itemId = invItem.id
      newItems[targetIdx].hsnCode = (invItem.hsnCode || "").toUpperCase()
      let u2 = String(invItem.unit || "").trim().toUpperCase()
      newItems[targetIdx].unit = (u2 === "" || u2 === "UNIT" || u2 === "NULL" || u2 === "UNDEFINED" || u2 === "KGS") ? "KG" : u2
      newItems[targetIdx].taxRate = Number(invItem.taxRate || 0)
      if (activeTab === "debit_note" || activeTab === "credit_note") {
        newItems[targetIdx].unitPrice = (overrideRate !== undefined && overrideRate > 0) ? overrideRate : 0
        newItems[targetIdx].total = Number((Number(newItems[targetIdx].quantity || 0) * Number(newItems[targetIdx].unitPrice || 0)).toFixed(2))
      } else {
        if (overrideRate !== undefined) {
          newItems[targetIdx].unitPrice = overrideRate
        } else {
          const priceField = priceType === "retail" ? "retailPrice" : "wholesalePrice"
          newItems[targetIdx].unitPrice = Number(invItem[priceField] || invItem.purchasePrice || 0)
        }
        newItems[targetIdx].total = Number((Number(newItems[targetIdx].quantity || 0) * Number(newItems[targetIdx].unitPrice || 0)).toFixed(2))
      }
    }
    setItems(newItems)
  }

  const addItemRow = () => setItems([...items, { id: Date.now(), itemId: "", itemName: "", hsnCode: "", unit: "KG", quantity: 1, unitPrice: 0, taxRate: 18, total: 0 }])
  const removeItemRow = (index: number) => {
    if (items.length > 1) {
      if (items[index].itemName && !window.confirm("Remove this item?")) return
      setItems(items.filter((_, i) => i !== index))
    }
  }

  const { subTotal, totalTax, taxDetails } = calculateTaxBreakdown(
    items.map(i => ({ ...i, id: i.id.toString(), quantity: Number(i.quantity || 0), unitPrice: Number(i.unitPrice || 0), taxRate: activeTab !== "eway" ? i.taxRate : 0 })),
    taxMode
  )
  
  const grandTotal = subTotal + totalTax
  const finalGrandTotal = (activeTab !== "eway" && roundOff) ? Math.round(grandTotal) : grandTotal
  const roundOffAmount = roundOff ? Number((finalGrandTotal - grandTotal).toFixed(2)) : 0
  const balanceDue = finalGrandTotal - amountPaid

  const handleSave = async (e?: React.FormEvent | Event | KeyboardEvent) => {
    e?.preventDefault?.()
    try {
      let currentPartyId = partyId
      if (!currentPartyId && partyName && parties?.length) {
        const found = parties.find((p: any) => p.name?.toLowerCase() === partyName.trim().toLowerCase())
        if (found?.id) {
          currentPartyId = found.id
        }
      }

      await createTaxBill({
        type: activeTab,
        bill: {
          billClass: activeTab === "debit_note" ? "debit_note" : activeTab === "credit_note" ? "credit_note" : "eway",
          date: new Date(date),
          subTotal: subTotal.toString(),
          totalAmount: finalGrandTotal.toString(),
          amountPaid: (advancePaid && amountPaid > 0) ? amountPaid.toString() : "0",
          paymentMode: (advancePaid && amountPaid > 0) ? paymentMode : undefined,
          status: amountPaid >= finalGrandTotal ? "paid" : amountPaid > 0 ? "partial" : "unpaid",
          type: activeTab === "credit_note" ? "purchase" : "sale",
          billNumber: activeTab === "eway" ? (ewayBillNumber || "AUTO") : (documentNo || "AUTO"),
          vehicleNumber: vehicleNumber,
          partyId: currentPartyId || undefined,
          notes: activeTab === "eway" ? transportReason : notes,
          ewayBillNumber: activeTab === "eway" ? ewayBillNumber : refNoAndDate,
          dispatchFromName: dispatchFromName ? dispatchFromName.trim() : undefined,
          dispatchFromAddress: dispatchFromAddress ? dispatchFromAddress.trim() : undefined,
          showBankDetails,
          bankDetails: showBankDetails && bankDetails ? bankDetails : null,
          showDeclaration,
          declaration: showDeclaration ? declaration : null,
          showTerms,
          shippingName: showShipping ? (shippingName?.trim() || undefined) : undefined,
          shippingAddress: showShipping ? (shippingAddress?.trim() || undefined) : undefined,
          shippingGstin: showShipping ? (shippingGstin?.trim() || undefined) : undefined,
          shippingPhone: showShipping ? (shippingPhone?.trim() || undefined) : undefined,
        },
        items: [
          ...items.map(item => ({
            itemName: item.itemName,
            quantity: item.quantity.toString(),
            unitPrice: (item.unitPrice !== "" && item.unitPrice !== null && item.unitPrice !== undefined) ? item.unitPrice.toString() : "0",
            totalPrice: item.total.toString(),
          }))
        ]
      })
      isSubmitSuccessful.current = true
      localStorage.removeItem(draftKey)
      setPreviewOpen(false)
      toast({ title: `${activeTab.replace('_', ' ').toUpperCase()} generated successfully!`, variant: "success" })
      navigate(activeTab === "eway" ? "/eway/history" : `/${activeTab.replace('_', '-')}/history`)
    } catch (error) {
      toast({ title: "Error generating document", variant: "destructive" })
    }
  }

  const handleQuickSaveParty = async () => {
    if (!partyName) return
    try {
      const newParty = await createParty({
        name: partyName,
        phone,
        address,
        gstin,
        type: activeTab === "credit_note" ? "supplier" : "customer"
      })
      if (newParty && newParty.id) {
        setPartyId(newParty.id)
      }
      toast({ title: "Party saved successfully!", variant: "success" })
    } catch (error) {
      toast({ title: "Failed to save party", variant: "destructive" })
    }
  }

  return (
    <div className="space-y-4 pb-24">
      

      <div className="w-full">


        <form 
          onSubmit={(e) => {
            const submitter = (e.nativeEvent as any)?.submitter as HTMLElement | null;
            if (submitter && submitter.id !== "tax-submit-btn" && submitter.id !== "mobile-tax-submit-btn") {
              e.preventDefault();
              return;
            }
            handleSave(e);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.target as HTMLElement).tagName !== "TEXTAREA") {
              e.preventDefault();
            }
          }}
        >
          {activeTab === "eway" && (
            <Card className="mb-4">
              <CardContent className="pt-3 pb-3">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-semibold text-lg flex items-center gap-2 cursor-pointer" onClick={() => setShowTransportDetails(!showTransportDetails)}>
                    <span className="bg-primary/10 text-primary w-6 h-6 rounded-full flex items-center justify-center text-xs">1</span> 
                    E-Way Transport Details
                    {showTransportDetails ? <ChevronUp className="w-4 h-4 text-text-muted" /> : <ChevronDown className="w-4 h-4 text-text-muted" />}
                  </h3>
                  
                  <div className="flex items-center gap-2 sm:gap-4">
                    <div className="flex items-center gap-2 hidden sm:flex">
                      <Label htmlFor="tamil-mode-eway" className="text-xs font-medium cursor-pointer text-text-secondary whitespace-nowrap">English Mode</Label>
                      <Switch id="tamil-mode-eway" checked={englishMode} onCheckedChange={setEnglishMode} className="scale-75 origin-right" />
                    </div>
                    <div className="flex items-center gap-2 hidden sm:flex border-l border-border pl-4">
                      <Label htmlFor="bill-type-eway" className="text-xs font-medium cursor-pointer text-text-secondary whitespace-nowrap">
                        {billType === 'sale' ? 'Sales Type' : 'Purchase Type'}
                      </Label>
                      <Switch id="bill-type-eway" checked={billType === 'purchase'} onCheckedChange={(c) => setBillType(c ? 'purchase' : 'sale')} className="scale-75 origin-right" />
                    </div>
                  </div>
                </div>
                {showTransportDetails && (
                  <div className="animate-in slide-in-from-top-2 fade-in duration-200 mt-4">
                    <div className="flex flex-wrap gap-1.5 sm:gap-2 items-center">
                      <div className="grow basis-[calc(50%-5px)] sm:basis-[160px]">
                        <FloatingInput englishMode={true} variant="standard" label="Document No" placeholder="Document No" value={documentNo} onChange={e => setDocumentNo(e.target.value.toUpperCase())} required />
                      </div>
                      <div className="grow basis-[calc(50%-5px)] sm:basis-[120px]">
                        <FloatingInput variant="standard" label="Date" placeholder="Date" type="date" value={date} onChange={e => setDate(e.target.value)} required />
                      </div>
                      <div className="grow basis-[calc(50%-5px)] sm:basis-[160px]">
                        <FloatingInput englishMode={true} variant="standard" label="E-Way Bill Number" placeholder="E-Way Bill Number" value={ewayBillNumber} onChange={e => setEwayBillNumber(e.target.value.toUpperCase())} />
                      </div>
                      <div className="grow basis-[calc(50%-5px)] sm:basis-[140px]">
                        <FloatingInput englishMode={true} variant="standard" label="Vehicle Number" placeholder="Vehicle Number" value={vehicleNumber} onChange={e => setVehicleNumber(e.target.value.toUpperCase())} />
                      </div>
                      <div className="grow basis-[100%] sm:basis-[180px]">
                        <FloatingInput englishMode={englishMode} variant="standard" label="Transporter Name" placeholder="Transporter Name" value={transporterName} onChange={e => setTransporterName(e.target.value)} />
                      </div>
                      <div className="grow basis-[calc(50%-5px)] sm:basis-[100px]">
                        <FloatingInput type="number" englishMode={true} variant="standard" label="Distance (km)" placeholder="Distance (km)" value={distance} onChange={e => setDistance(e.target.value)} />
                      </div>
                      <div className="grow basis-[100%] sm:basis-[160px]">
                        <FloatingInput englishMode={englishMode} variant="standard" label="Transport Reason" placeholder="Transport Reason" value={transportReason} onChange={e => setTransportReason(e.target.value)} />
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {activeTab !== "eway" && (
            <Card className="mb-4">
              <CardContent className="pt-3 pb-3">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-semibold text-lg flex items-center gap-2 cursor-pointer" onClick={() => setShowDocumentDetails(!showDocumentDetails)}>
                    <span className="bg-primary/10 text-primary w-6 h-6 rounded-full flex items-center justify-center text-xs">1</span> 
                    Document Details
                    {showDocumentDetails ? <ChevronUp className="w-4 h-4 text-text-muted" /> : <ChevronDown className="w-4 h-4 text-text-muted" />}
                  </h3>
                  
                  <div className="flex items-center gap-2 sm:gap-4">
                    <div className="flex items-center gap-2 hidden sm:flex">
                      <Label htmlFor="tamil-mode-doc" className="text-xs font-medium cursor-pointer text-text-secondary whitespace-nowrap">English Mode</Label>
                      <Switch id="tamil-mode-doc" checked={englishMode} onCheckedChange={setEnglishMode} className="scale-75 origin-right" />
                    </div>
                    <div className="flex items-center gap-2 hidden sm:flex border-l border-border pl-4">
                      <Label htmlFor="bill-type-doc" className="text-xs font-medium cursor-pointer text-text-secondary whitespace-nowrap">
                        {billType === 'sale' ? 'Sales Type' : 'Purchase Type'}
                      </Label>
                      <Switch id="bill-type-doc" checked={billType === 'purchase'} onCheckedChange={(c) => setBillType(c ? 'purchase' : 'sale')} className="scale-75 origin-right" />
                    </div>
                  </div>
                </div>
                {showDocumentDetails && (
                  <div className="animate-in slide-in-from-top-2 fade-in duration-200 mt-4">
                    <div className="flex flex-wrap gap-1.5 sm:gap-2 items-center">
                      <div className="grow basis-[calc(50%-5px)] sm:basis-[160px]">
                        <FloatingInput englishMode={true} variant="standard" label="Document No" placeholder="Document No" value={documentNo} onChange={e => setDocumentNo(e.target.value.toUpperCase())} required />
                      </div>
                      <div className="grow basis-[calc(50%-5px)] sm:basis-[120px]">
                        <FloatingInput variant="standard" label="Date" placeholder="Date" type="date" value={date} onChange={e => setDate(e.target.value)} required />
                      </div>
                      <div className="grow basis-[100%] sm:basis-[200px]">
                        <FloatingInput englishMode={true} variant="standard" label="Reference No & Date" placeholder="Reference No & Date" value={refNoAndDate} onChange={e => setRefNoAndDate(e.target.value.toUpperCase())} />
                      </div>
                      <div className="grow basis-[calc(50%-5px)] sm:basis-[140px]">
                        <FloatingInput englishMode={true} variant="standard" label="Vehicle Number" placeholder="Vehicle Number" value={vehicleNumber} onChange={e => setVehicleNumber(e.target.value.toUpperCase())} />
                      </div>
                      <div className="grow basis-[calc(50%-5px)] sm:basis-[120px]">
                        <Select value={priceType} onValueChange={(val: any) => setPriceType(val)}>
                          <SelectTrigger className="bg-bg rounded-md border border-border px-2 py-1 h-8 min-h-[32px] text-xs shadow-sm focus:ring-2 focus:ring-accent-orange/30 w-full transition-all duration-200">
                            <SelectValue placeholder="Price Type" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="retail">Retail Price</SelectItem>
                            <SelectItem value="wholesale">Wholesale Price</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="grow basis-[calc(50%-5px)] sm:basis-[140px] flex items-center gap-2">
                        <Label className="text-xs font-semibold whitespace-nowrap">Tax Mode:</Label>
                        <Select value={taxMode} onValueChange={(val: any) => setTaxMode(val)}>
                          <SelectTrigger className="w-full h-8 text-xs bg-violet-50 border-violet-200 text-violet-900 font-medium px-2 rounded-md">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="gst">GST (CGST+SGST)</SelectItem>
                            <SelectItem value="igst">IGST</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          <Card className="mb-4">
            <CardContent className="pt-3 pb-3">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-semibold text-lg flex items-center gap-2 cursor-pointer" onClick={() => setShowPartyDetails(!showPartyDetails)}>
                  <span className="bg-primary/10 text-primary w-6 h-6 rounded-full flex items-center justify-center text-xs">
                    {activeTab === "eway" ? "2" : "2"}
                  </span> 
                  Party Details
                  {showPartyDetails ? <ChevronUp className="w-4 h-4 text-text-muted" /> : <ChevronDown className="w-4 h-4 text-text-muted" />}
                </h3>
              </div>
              {showPartyDetails && (
                <div className="animate-in slide-in-from-top-2 fade-in duration-200 mt-4">
                  <div className="flex flex-wrap gap-1.5 sm:gap-2 items-center">
                    <div className="grow basis-[100%] sm:basis-[200px]">
                      <PartySelector
                        type={activeTab === "credit_note" ? "supplier" : "customer"}
                        parties={parties || []}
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
                    <div className="grow basis-[calc(50%-5px)] sm:basis-[150px]">
                      <FloatingInput englishMode={englishMode} variant="standard" label="Party Name" placeholder="Party Name" value={partyName} onChange={e => setPartyName(e.target.value)} required />
                    </div>
                    <div className="grow basis-[calc(50%-5px)] sm:basis-[140px]">
                      <FloatingInput type="tel" englishMode={true} variant="standard" label="Phone" placeholder="Phone" value={phone} onChange={e => setPhone(e.target.value)} />
                    </div>
                    <div className="grow basis-[100%] sm:basis-[160px]">
                      <FloatingInput englishMode={true} variant="standard" label="GSTIN" placeholder="GSTIN" value={gstin} onChange={e => setGstin(e.target.value.toUpperCase())} />
                    </div>
                    <div className="grow basis-[100%] sm:basis-[280px]">
                      <FloatingInput englishMode={englishMode} variant="standard" 
                        label={englishMode ? "Address" : "Address (Tamil)"} placeholder={englishMode ? "Address" : "Address (Tamil)"}
                        value={address} 
                        onChange={e => setAddress(e.target.value)}
                         />
                    </div>
                  </div>
                </div>
              )}

              {/* Shipping Information Section */}
              <div className="mt-4 pt-4 border-t border-border/40">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-[15px] flex items-center gap-2 text-text-secondary">
                    <Truck className="w-4 h-4" /> Ship-to Address
                  </h3>
                  <div className="flex items-center gap-2">
                    <Label htmlFor="show-shipping-top" className="text-xs font-semibold cursor-pointer text-text-muted">Different Shipping Address?</Label>
                    <Switch id="show-shipping-top" checked={showShipping} onCheckedChange={setShowShipping} className="scale-75 origin-right" />
                  </div>
                </div>

                {showShipping && (
                  <div className="flex flex-wrap gap-1.5 sm:gap-2 mt-3 items-center animate-in slide-in-from-top-2 fade-in duration-200">
                    <div className="grow basis-[100%] sm:basis-[320px] relative flex items-center">
                      <div className="flex-1">
                        <PartySelector 
                          type={activeTab === "credit_note" ? "supplier" : "customer"}
                          parties={parties || []}
                          partyName={shippingName}
                          setPartyName={setShippingName}
                          partyId={shippingPartyId}
                          setPartyId={setShippingPartyId}
                          phone={shippingPhone}
                          setPhone={setShippingPhone}
                          gstin={shippingGstin}
                          setGstin={setShippingGstin}
                          address={shippingAddress}
                          setAddress={setShippingAddress}
                          englishMode={englishMode}
                          variant="standard"
                        />
                      </div>
                    </div>

                    <div className="grow basis-[calc(50%-5px)] sm:basis-[160px]">
                      <FloatingInput englishMode={true} variant="standard" label="GSTIN" placeholder="GSTIN" value={shippingGstin} onChange={e => setShippingGstin(e.target.value.toUpperCase())} />
                    </div>

                    <div className="grow basis-[calc(50%-5px)] sm:basis-[140px]">
                      <FloatingInput type="tel" englishMode={true} variant="standard" label="Phone Number" placeholder="Phone Number" value={shippingPhone} onChange={e => setShippingPhone(e.target.value)} />
                    </div>

                    <div className="grow basis-[100%] sm:basis-[500px]">
                      <FloatingInput englishMode={englishMode} variant="standard" label="Address" placeholder="Address" value={shippingAddress} onChange={e => setShippingAddress(e.target.value)} />
                    </div>

                    {shippingName && !shippingPartyId && (
                      <div className="shrink-0 w-full sm:w-auto">
                        <Button 
                          type="button" 
                          variant="default" 
                          className="h-9 sm:h-10 w-full rounded-md font-medium text-xs sm:text-sm"
                          onClick={() => handleQuickSaveShippingParty()}
                          disabled={isPending}
                        >
                          <Save className="w-3.5 sm:w-4 h-3.5 sm:h-4 mr-2" />
                          <span>Save Shipping Party</span>
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Step 2: Items */}
          <Card className="mb-4">
            <CardContent className="pt-3 pb-3">
              <div className="mb-1">
                <div className="flex items-center justify-between gap-2 border-b border-border/40 pb-1.5 mb-1.5 w-full">
                  <div className="flex items-center justify-between sm:justify-start w-full sm:w-auto gap-2 sm:gap-3 shrink-0">
                    <h3 className="font-semibold text-lg flex items-center gap-2 whitespace-nowrap shrink-0">
                      <span className="bg-primary/10 text-primary w-6 h-6 rounded-full flex items-center justify-center text-xs">3</span> 
                      Document Items
                    </h3>
                  </div>
                  
                  <div className="flex items-center gap-2 overflow-x-auto custom-scrollbar pb-1 sm:pb-0">
                    {isQuickAddOpen && (
                      <div className="hidden sm:flex gap-1.5 shrink-0">
                        <select 
                          value={billType} 
                          onChange={(e: any) => setBillType(e.target.value)}
                          className="h-7 text-[11px] rounded-md border border-border/50 bg-surface px-2 focus:outline-none focus:border-primary font-semibold text-primary mr-1"
                        >
                          <option value="sale">Sales Inventory</option>
                          <option value="purchase">Purchase Inventory</option>
                        </select>
                      </div>
                    )}
                    <QuickAddGrid 
                      inventoryMode={billType} 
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
                  <QuickAddGridContent 
                    inventoryMode={billType} 
                    onAddItem={addItemFromChip} 
                    onOpenFullscreen={() => setItemSelectorOpen(true)}
                    activeCategoryTab={activeCategoryTab}
                    setActiveCategoryTab={setActiveCategoryTab}
                    englishMode={englishMode}
                  />
                )}
              </div>

              <div className="border border-border/30 rounded-md overflow-hidden bg-surface mb-3 shadow-sm">
                <div className="overflow-x-auto">
                  <div className="hidden md:grid grid-cols-[3fr_1.5fr_1fr_1fr_1.5fr_1fr_1.5fr_40px] gap-2 items-center px-2 py-1.5 text-[9px] text-text-muted font-bold uppercase tracking-wider border-b border-border/30 bg-black/5 min-w-[650px]">
                    <div className="px-2">Item Name</div>
                    <div className="px-2">HSN/SAC</div>
                    <div className="px-2">Unit</div>
                    <div className="px-2">Qty</div>
                    <div className="px-2">Rate (₹)</div>
                    <div className="px-2">GST %</div>
                    <div className="text-right px-2">Total (₹)</div>
                    <div></div>
                  </div>
                  <div className="flex flex-col bg-surface min-w-0 md:min-w-[650px]">
                    {items.map((item, index) => {
                      const isExpanded = expandedItemIndex === index
                      const gridClass = "md:grid-cols-[3fr_1.5fr_1fr_1fr_1.5fr_1fr_1.5fr_40px]"
                      return (
                        <div key={item.id} className={`grid transition-all group relative ${gridClass} md:gap-2 md:items-center md:px-2 md:py-0 md:border-0 md:border-b md:border-border/10 md:rounded-none md:bg-transparent md:mb-0 md:hover:bg-black/5 last:border-b-0 ${isExpanded ? "grid-cols-2 gap-x-2 gap-y-1.5 items-end p-2 border border-primary/30 rounded-md bg-primary/5 mb-2 shadow-sm" : "grid-cols-1 gap-0 items-center py-2 border-b border-border/20 last:border-b-0 bg-transparent mb-0 hover:bg-black/5"}`}>
                          
                          <div 
                            className={`md:hidden ${isExpanded ? "col-span-2 flex justify-between items-center mb-1 pb-1 border-b border-primary/20" : "flex items-center gap-2 cursor-pointer w-full min-w-0"}`}
                            onClick={(e) => { 
                              if (!isExpanded) {
                                if ((e.target as HTMLElement).closest('button') || (e.target as HTMLElement).closest('input') || (e.target as HTMLElement).closest('select')) return;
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
                                  <Input variant="unstyled"  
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
                                      if(items.length === 1) return;
                                      const newItems = [...items];
                                      newItems.splice(index, 1);
                                      setItems(newItems);
                                    }}
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </>
                            )}
                          </div>

                          <div className={`col-span-2 md:col-span-1 min-w-0 ${!isExpanded ? "hidden md:block" : "block"}`}>
                            <FloatingInput englishMode={englishMode} variant="standard" label=""
                              placeholder={englishMode ? "Item Name" : "Item Name (Tamil)"}
                              value={item.itemName}
                              onChange={(e: any) => handleItemSelect(index, e.target.value)}
                              onFocus={() => setExpandedItemIndex(index)}
                              className="w-full h-8 px-2 text-xs font-medium bg-black/5 md:bg-transparent border border-border/40 md:border-transparent md:hover:border-border/40 md:focus:bg-surface rounded focus:outline-none focus:ring-1 focus:ring-primary shadow-inner md:shadow-none transition-all duration-200"
                            />
                          </div>

                          <div className={`col-span-1 min-w-0 ${!isExpanded ? "hidden md:block" : "block"}`}>
                            <span className="text-[10px] text-text-muted md:hidden font-semibold mb-0.5 block">HSN/SAC</span>
                            <Input variant="unstyled" englishMode={true} 
                              className="w-full h-8 px-2 text-xs font-medium bg-black/5 md:bg-transparent border border-border/40 md:border-transparent md:hover:border-border/40 md:focus:bg-surface rounded focus:outline-none focus:ring-1 focus:ring-primary shadow-inner md:shadow-none placeholder:text-text-muted transition-all duration-200" 
                              placeholder="HSN/SAC" 
                              value={item.hsnCode} 
                              onChange={e => updateItem(index, "hsnCode", e.target.value.toUpperCase())} 
                            />
                          </div>
                          <div className={`col-span-1 min-w-0 ${!isExpanded ? "hidden md:block" : "block"}`}>
                            <span className="text-[10px] text-text-muted md:hidden font-semibold mb-0.5 block">Unit</span>
                            <Select value={item.unit} onValueChange={(val) => updateItem(index, "unit", val)}>
                              <SelectTrigger className="w-full h-8 px-2 text-xs font-medium bg-black/5 md:bg-transparent border border-border/40 md:border-transparent md:hover:border-border/40 md:focus:bg-surface rounded focus:outline-none focus:ring-1 focus:ring-primary shadow-inner md:shadow-none transition-all duration-200">
                                <SelectValue placeholder="Unit" />
                              </SelectTrigger>
                              <SelectContent>
                                {activeUnits.map((u: string) => (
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
                              required={activeTab !== "debit_note" && activeTab !== "credit_note"} 
                            />
                          </div>
                          {activeTab !== "eway" ? (
                            <div className={`col-span-1 min-w-0 ${!isExpanded ? "hidden md:block" : "block"}`}>
                              <span className="text-[10px] text-text-muted md:hidden font-semibold mb-0.5 block">GST %</span>
                              <Input variant="unstyled"  
                                className="w-full h-8 px-2 text-xs font-medium bg-black/5 md:bg-transparent border border-border/40 md:border-transparent md:hover:border-border/40 md:focus:bg-surface rounded focus:outline-none focus:ring-1 focus:ring-primary shadow-inner md:shadow-none placeholder:text-text-muted transition-all duration-200" 
                                placeholder="GST %" 
                                type="number" 
                                value={item.taxRate} 
                                onChange={e => updateItem(index, "taxRate", e.target.value)} 
                                onFocus={e => { if(Number(e.target.value) === 0) updateItem(index, "taxRate", "") }}
                                onBlur={e => { if(e.target.value === "") updateItem(index, "taxRate", "0") }}
                              />
                            </div>
                          ) : (
                            <div className={`col-span-1 min-w-0 ${!isExpanded ? "hidden md:block" : "block"}`}>
                              <span className="text-[10px] text-text-muted md:hidden font-semibold mb-0.5 block">GST %</span>
                              <div className="w-full h-8 px-2 text-xs font-medium bg-black/5/50 border border-border/40 rounded flex items-center text-text-muted">N/A</div>
                            </div>
                          )}
                          <div className={`col-span-2 md:col-span-1 min-w-0 ${!isExpanded ? "hidden md:flex justify-end" : "hidden md:flex justify-end"}`}>
                            <div className="flex items-center gap-2 h-8 w-full justify-end">
                              {(activeTab === "debit_note" || activeTab === "credit_note") ? (
                                <Input variant="unstyled" isMonetary={true}
                                  className="w-full h-8 px-2 text-xs font-bold bg-black/5 md:bg-transparent border border-border/40 md:border-transparent md:hover:border-border/40 md:focus:bg-surface rounded focus:outline-none focus:ring-1 focus:ring-primary shadow-inner md:shadow-none transition-all duration-200 text-right text-primary" 
                                  placeholder="Total" 
                                  type="text" 
                                  value={item.total} 
                                  onChange={e => updateItem(index, "total", e.target.value)} 
                                  required 
                                />
                              ) : (
                                <span className="font-bold text-[13px] text-primary whitespace-nowrap px-2">₹{parseMonetary(item.total).toFixed(2)}</span>
                              )}
                            </div>
                          </div>
                          <div className={`col-span-1 flex justify-end ${!isExpanded ? "hidden md:flex" : "hidden"}`}>
                            <button 
                              className="p-1 text-text-muted hover:text-red-500 hover:bg-red-50 rounded transition-colors"
                              onClick={(e) => { 
                                e.stopPropagation(); 
                                if(items.length === 1) return;
                                removeItemRow(index);
                              }}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
              <div className="flex gap-2">
                <Button type="button" variant="outline" className="flex-1 border-dashed h-9 text-xs text-text-secondary hover:text-primary" onClick={addItemRow}>
                  <Plus className="w-3 h-3 mr-1" /> Add Row (Alt+N)
                </Button>
                {(activeTab === "debit_note" || activeTab === "credit_note") && (
                  <Button type="button" variant="default" className="flex-1 h-9 text-xs font-semibold bg-primary text-white hover:bg-primary/90" onClick={() => {
                    setItems(items.map(item => ({
                      ...item,
                      total: Number((Number(item.quantity || 0) * Number(item.unitPrice || 0)).toFixed(2))
                    })))
                  }}>
                    Calculate Total
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Step 4: Notes / Remarks */}
          <Card className="h-full">
            <CardContent className="pt-3 pb-3 space-y-2 flex flex-col">
              <h3 className="font-semibold text-lg flex items-center gap-2 mb-2">
                <span className="bg-primary/10 text-primary w-6 h-6 rounded-full flex items-center justify-center text-xs">4</span> 
                Notes & Terms
              </h3>
              
              <div className="flex flex-col gap-1.5">
                <div className="border border-border/40 rounded-md bg-surface overflow-hidden transition-all flex flex-col">
                  <div className="flex items-center justify-between py-1 px-2">
                    <div 
                      className={`flex items-center gap-2 ${showNotes ? "cursor-pointer hover:text-primary" : ""}`}
                      onClick={() => showNotes && toggleCollapse("notes")}
                    >
                      <Label className="font-semibold text-slate-800 cursor-pointer">Notes / Remarks</Label>
                      {showNotes && (
                        !expandedSections["notes"] ? <ChevronDown className="w-3.5 h-3.5 text-text-muted" /> : <ChevronUp className="w-3.5 h-3.5 text-text-muted" />
                      )}
                    </div>
                    <Switch checked={showNotes} onCheckedChange={(val) => { setShowNotes(val); if (val) setExpandedSections(p => ({...p, notes: true})); else setExpandedSections(p => ({...p, notes: false})) }} />
                  </div>
                  {showNotes && expandedSections["notes"] && (
                    <div className="px-2 pb-2 pt-0 border-t border-border/40 bg-black/5 animate-in slide-in-from-top-2 flex-1 flex flex-col">
                      <div className="mt-1.5 flex-1 flex flex-col">
                        <FloatingInput englishMode={englishMode} variant="standard" label="Payment Terms / Notes" placeholder="Payment Terms / Notes"
                          multiline={true}
                          
                          value={notes}
                          onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setNotes(e.target.value)}
                          className="w-full flex-1"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="border border-border/40 rounded-md bg-surface overflow-hidden transition-all">
                  <div className="flex items-center justify-between py-1 px-2">
                    <div 
                      className={`flex items-center gap-2 ${showDispatch ? "cursor-pointer hover:text-primary" : ""}`}
                      onClick={() => showDispatch && toggleCollapse("dispatch")}
                    >
                      <Label className="font-semibold text-slate-800 cursor-pointer">Dispatch Details</Label>
                      {showDispatch && (
                        !expandedSections["dispatch"] ? <ChevronDown className="w-3.5 h-3.5 text-text-muted" /> : <ChevronUp className="w-3.5 h-3.5 text-text-muted" />
                      )}
                    </div>
                    <Switch checked={showDispatch} onCheckedChange={(val) => { setShowDispatch(val); if (val) setExpandedSections(p => ({...p, dispatch: true})); else setExpandedSections(p => ({...p, dispatch: false})) }} />
                  </div>
                  {showDispatch && expandedSections["dispatch"] && (
                    <div className="px-2 pb-2 pt-0 border-t border-border/40 bg-black/5 animate-in slide-in-from-top-2">
                      <div className="mt-1.5 mb-1.5">
                        <FloatingInput englishMode={englishMode} variant="standard" label="Dispatch From Name" placeholder="Dispatch From Name" value={dispatchFromName} onChange={e => setDispatchFromName(e.target.value)} />
                      </div>
                      <FloatingInput  variant="standard" label="Dispatch From Address" placeholder="Dispatch From Address" 
                        multiline={true}
                        englishMode={englishMode}
                        value={dispatchFromAddress}
                        onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setDispatchFromAddress(e.target.value)}
                        className="w-full"
                      />
                    </div>
                  )}
                </div>
                
                {activeTab !== "eway" && (
                  <>
                    <div className="border border-border/40 rounded-md bg-surface overflow-hidden transition-all">
                      <div className="flex items-center justify-between py-1 px-2">
                        <div 
                          className={`flex items-center gap-2 ${showBankDetails ? "cursor-pointer hover:text-primary" : ""}`}
                          onClick={() => showBankDetails && toggleCollapse("bank")}
                        >
                          <Label className="font-semibold text-slate-800 cursor-pointer">Bank Details</Label>
                          {showBankDetails && (
                            !expandedSections["bank"] ? <ChevronDown className="w-3.5 h-3.5 text-text-muted" /> : <ChevronUp className="w-3.5 h-3.5 text-text-muted" />
                          )}
                        </div>
                        <Switch checked={showBankDetails} onCheckedChange={(val) => { setShowBankDetails(val); if (val) setExpandedSections(p => ({...p, bank: true})); else setExpandedSections(p => ({...p, bank: false})) }} />
                      </div>
                      {showBankDetails && expandedSections["bank"] && bankDetails && (
                        <div className="px-2 pb-2 pt-0 border-t border-border/40 bg-black/5 animate-in slide-in-from-top-2">
                          <div className="grid gap-1.5 grid-cols-1 md:grid-cols-2 mt-1.5">
                            <FloatingInput variant="standard" label="Bank Name" placeholder="Bank Name" value={bankDetails.bankName || ""} onChange={e => setBankDetails({...bankDetails, bankName: e.target.value})} />
                            <FloatingInput variant="standard" label="Branch Name" placeholder="Branch Name" value={bankDetails.branchName || ""} onChange={e => setBankDetails({...bankDetails, branchName: e.target.value})} />
                            <FloatingInput variant="standard" label="Account Number" placeholder="Account Number" value={bankDetails.accountNumber || ""} onChange={e => setBankDetails({...bankDetails, accountNumber: e.target.value})} />
                            <FloatingInput variant="standard" label="IFSC Code" placeholder="IFSC Code" value={bankDetails.ifscCode || ""} onChange={e => setBankDetails({...bankDetails, ifscCode: e.target.value})} />
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="border border-border/40 rounded-md bg-surface overflow-hidden transition-all">
                      <div className="flex items-center justify-between py-1 px-2">
                        <div 
                          className={`flex items-center gap-2 ${showDeclaration ? "cursor-pointer hover:text-primary" : ""}`}
                          onClick={() => showDeclaration && toggleCollapse("declaration")}
                        >
                          <Label className="font-semibold text-slate-800 cursor-pointer">Declaration</Label>
                          {showDeclaration && (
                            !expandedSections["declaration"] ? <ChevronDown className="w-3.5 h-3.5 text-text-muted" /> : <ChevronUp className="w-3.5 h-3.5 text-text-muted" />
                          )}
                        </div>
                        <Switch checked={showDeclaration} onCheckedChange={(val) => { setShowDeclaration(val); if (val) setExpandedSections(p => ({...p, declaration: true})); else setExpandedSections(p => ({...p, declaration: false})) }} />
                      </div>
                      {showDeclaration && expandedSections["declaration"] && (
                        <div className="px-2 pb-2 pt-0 border-t border-border/40 bg-black/5 animate-in slide-in-from-top-2">
                          <div className="mt-1.5">
                            <FloatingInput variant="standard" label="Declaration Text" placeholder="Declaration Text" multiline={true} value={declaration} onChange={e => setDeclaration(e.target.value)} className="w-full" />
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="border border-border/40 rounded-md bg-surface overflow-hidden transition-all">
                      <div className="flex items-center justify-between py-1 px-2">
                        <div 
                          className={`flex items-center gap-2 ${showTerms ? "cursor-pointer hover:text-primary" : ""}`}
                          onClick={() => showTerms && toggleCollapse("terms")}
                        >
                          <Label className="font-semibold text-slate-800 cursor-pointer">Terms and Conditions</Label>
                          {showTerms && (
                            !expandedSections["terms"] ? <ChevronDown className="w-3.5 h-3.5 text-text-muted" /> : <ChevronUp className="w-3.5 h-3.5 text-text-muted" />
                          )}
                        </div>
                        <Switch checked={showTerms} onCheckedChange={(val) => { setShowTerms(val); if (val) setExpandedSections(p => ({...p, terms: true})); else setExpandedSections(p => ({...p, terms: false})) }} />
                      </div>
                      {showTerms && expandedSections["terms"] && (
                        <div className="px-2 pb-2 pt-0 border-t border-border/40 bg-black/5 animate-in slide-in-from-top-2">
                          <div className="mt-1.5">
                            <FloatingInput variant="standard" label="Terms of Delivery" placeholder="Terms of Delivery" multiline={true} value={termsOfDelivery} onChange={e => setTermsOfDelivery(e.target.value)} className="w-full" />
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between border border-border/40 rounded-md py-1 px-2 bg-surface">
                      <Label className="text-[13px] font-medium">Advance Paid</Label>
                      <Switch checked={advancePaid} onCheckedChange={setAdvancePaid} />
                    </div>
                    <div className="flex items-center justify-between border border-border/40 rounded-md py-1 px-2 bg-surface">
                      <Label className="text-[13px] font-medium">Round Off Total</Label>
                      <Switch checked={roundOff} onCheckedChange={setRoundOff} />
                    </div>
                  </>
                )}
                
                <div className="border border-border/40 rounded-md bg-surface overflow-hidden transition-all">
                  <div className="flex items-center justify-between py-1 px-2">
                    <div 
                      className={`flex items-center gap-2 ${showFooterMessage ? "cursor-pointer hover:text-primary" : ""}`}
                      onClick={() => showFooterMessage && toggleCollapse("footer")}
                    >
                      <Label className={`text-[13px] font-medium ${showFooterMessage ? "cursor-pointer" : ""}`}>Footer Message</Label>
                      {showFooterMessage && (
                        !expandedSections["footer"] ? <ChevronDown className="w-3.5 h-3.5 text-text-muted" /> : <ChevronUp className="w-3.5 h-3.5 text-text-muted" />
                      )}
                    </div>
                    <Switch 
                      checked={showFooterMessage} 
                      onCheckedChange={(val) => { 
                        setShowFooterMessage(val); 
                        saveFooterPreferences({ showFooterMessage: val });
                        if (val) setExpandedSections(p => ({...p, footer: true})); 
                        else setExpandedSections(p => ({...p, footer: false})) 
                      }} 
                    />
                  </div>
                  {showFooterMessage && expandedSections["footer"] && (
                    <div className="px-2 pb-2 pt-0 border-t border-border/40 bg-black/5 animate-in slide-in-from-top-2">
                      <div className="grid gap-1.5 grid-cols-1 md:grid-cols-2 mt-1.5">
                        <FloatingInput 
                          variant="standard" 
                          label="Footer Message (English)" 
                          placeholder="Footer Message (English)" 
                          value={footerMessageEnglish || ""} 
                          onChange={e => {
                            const val = e.target.value;
                            setFooterMessageEnglish(val);
                            saveFooterPreferences({ footerMessageEnglish: val });
                          }} 
                        />
                        <FloatingInput 
                          variant="standard" 
                          label="Footer Message (Tamil)" 
                          placeholder="Footer Message (Tamil)" 
                          value={footerMessageTamil || ""} 
                          onChange={e => {
                            const val = e.target.value;
                            setFooterMessageTamil(val);
                            saveFooterPreferences({ footerMessageTamil: val });
                          }} 
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Live Summary Panel */}
          <Card>
            <CardContent className="pt-2 pb-2 px-3 bg-surface shadow-sm rounded-lg border border-border flex flex-col h-full">
              <h3 className="font-semibold text-base mb-1.5 text-primary border-b border-border/50 pb-1">Document Summary</h3>
              
              <div className="space-y-0.5 text-sm flex-1">
                <div className="flex justify-between">
                  <span className="text-text-secondary text-[13px]">Subtotal (Taxable)</span>
                  <span className="font-mono text-[13px]">₹{parseMonetary(subTotal).toFixed(2)}</span>
                </div>
                {activeTab !== "eway" && (
                  taxMode === "igst" ? (
                    <div className="flex justify-between text-text-secondary text-xs">
                      <span>IGST</span>
                      <span className="font-mono">₹{totalTax.toFixed(2)}</span>
                    </div>
                  ) : (
                    <>
                      <div className="flex justify-between text-text-secondary text-xs">
                        <span>CGST</span>
                        <span className="font-mono">₹{(totalTax / 2).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-text-secondary text-xs">
                        <span>SGST</span>
                        <span className="font-mono">₹{(totalTax / 2).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-text-secondary text-xs font-medium">
                        <span>Tax Total</span>
                        <span className="font-mono">₹{totalTax.toFixed(2)}</span>
                      </div>
                    </>
                  )
                )}
                {activeTab !== "eway" && roundOffAmount !== 0 && (
                  <div className="flex justify-between text-text-muted text-xs">
                    <span>Round Off</span>
                    <span className="font-mono ml-auto">{roundOffAmount > 0 ? "+" : ""}₹{roundOffAmount.toFixed(2)}</span>
                  </div>
                )}
                
                <div className="h-px bg-border my-1.5" />
                
                <div className="flex justify-between font-bold text-lg">
                  <span>Grand Total</span>
                  <span className="font-mono">₹{parseMonetary(finalGrandTotal).toFixed(2)}</span>
                </div>

                {activeTab !== "eway" && advancePaid && (
                  <>
                  <div className="flex justify-between items-center py-1 px-1.5 rounded bg-primary/5 border border-primary/20 shadow-sm mt-2 transition-all">
                    <div className="flex flex-col gap-1">
                      <span className="text-primary font-bold text-xs">Payment</span>
                      <select
                        value={paymentMode}
                        onChange={(e: any) => setPaymentMode(e.target.value)}
                        className="h-6 text-[10px] rounded border border-primary/30 bg-white px-1 focus:outline-none text-primary font-semibold"
                      >
                        <option value="cash">Cash</option>
                        <option value="bank">Bank</option>
                        <option value="cheque">Cheque</option>
                        <option value="upi">UPI</option>
                      </select>
                    </div>
                    <div className="flex items-center gap-1.5 w-32">
                      <button type="button" onClick={() => setAmountPaid(finalGrandTotal)} className="text-[10px] bg-primary text-white px-2 py-1 h-7 rounded font-bold hover:bg-primary/90 transition-all shadow-sm active:scale-95 uppercase tracking-wide">Full</button>
                      <Input variant="unstyled" englishMode={englishMode} 
                        type="number"
                        isMonetary={true}
                        className="w-full h-7 text-right bg-surface border border-primary/30 rounded focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none font-mono text-sm font-bold text-primary px-1.5 shadow-inner transition-colors"
                        value={amountPaid || ''}
                        placeholder="0.00"
                        onChange={e => setAmountPaid(Number(e.target.value))}
                      />
                    </div>
                  </div>
                  <div className={`flex justify-between font-bold pt-1.5 border-t border-border/50 mt-1.5 mb-1 ${balanceDue > 0 ? 'text-error' : 'text-success'}`}>
                    <span className="text-[13px]">Balance Due</span>
                    <span className="font-mono">₹{Math.max(0, balanceDue).toFixed(2)}</span>
                  </div>
                  </>
                )}
              </div>

              <div className="pt-2 mt-auto hidden md:flex gap-2">
                <Button type="button" variant="outline" onClick={() => setPreviewOpen(true)} className="flex-1 h-8 text-[13px] border-violet-200 text-violet-700 hover:bg-violet-50">
                  <Eye className="w-4 h-4 mr-1.5" /> Preview
                </Button>
                <Button id="tax-submit-btn" type="submit" disabled={isPending} className="flex-1 h-8 text-[13px]">
                  <Save className="mr-1.5 h-3.5 w-3.5" /> Save {activeTab.replace('_', ' ').toUpperCase()}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Mobile Fixed Bottom Bar */}
        <div className="lg:hidden fixed bottom-16 left-0 right-0 bg-surface border-t border-border py-3 px-4 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.1)] z-40 flex items-center justify-between gap-3 hide-on-keyboard mobile-auto-hide-bottom">
          <div className="flex-1">
            <p className="text-[11px] text-text-secondary leading-none mb-1">Grand Total</p>
            <p className="text-base font-bold font-mono leading-none text-primary">₹{finalGrandTotal.toFixed(2)}</p>
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="icon" onClick={() => setPreviewOpen(true)} className="h-10 w-10 shrink-0 border-violet-200 text-violet-700 hover:bg-violet-50" title="Preview">
              <Eye className="w-5 h-5" />
            </Button>
            <Button id="mobile-tax-submit-btn" type="submit" disabled={isPending} className="h-10 px-5 shrink-0 text-sm">
              <Save className="mr-2 h-4 w-4" /> Save
            </Button>
          </div>
        </div>
        </form>
      </div>

      <BillPreviewModal
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        templateType={activeTab === "eway" ? "tax" : activeTab as any}
        data={activeTab === "eway" ? {
          billNumber: ewayBillNumber || "E-WAY",
          date: date,
          partyName: transporterName || "Transport",
          gstin: "",
          phone: "",
          address: "",
          dispatchFromName: dispatchFromName,
          dispatchFromAddress: dispatchFromAddress,
          showShipping,
          shippingName: showShipping ? (shippingName?.trim() || undefined) : undefined,
          shippingAddress: showShipping ? (shippingAddress?.trim() || undefined) : undefined,
          shippingGstin: showShipping ? (shippingGstin?.trim() || undefined) : undefined,
          shippingPhone: showShipping ? (shippingPhone?.trim() || undefined) : undefined,
          items: items.map(i => ({
            itemName: i.itemName,
            hsnCode: i.hsnCode,
            unit: i.unit,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
            taxRate: 0,
            total: i.total
          })),
          subTotal,
          totalTax: 0,
          taxDetails: [],
          grandTotal: subTotal,
          roundOffAmount: 0,
          showFooterMessage,
          footerMessageEnglish: showFooterMessage ? footerMessageEnglish : undefined,
          footerMessageTamil: showFooterMessage ? footerMessageTamil : undefined,
          settings,
          title: "E-WAY BILL INFO"
        } : {
          documentType: activeTab === "debit_note" ? "Debit Note" : "Credit Note",
          documentNo: documentNo,
          date: date,
          refNoAndDate: refNoAndDate,
          vehicleNo: vehicleNumber,
          paymentTerms: notes,
          partyName: partyName,
          gstin: gstin,
          phone: phone,
          address: address,
          dispatchFromName: dispatchFromName,
          dispatchFromAddress: dispatchFromAddress,
          showShipping,
          shippingName: showShipping ? (shippingName?.trim() || undefined) : undefined,
          shippingAddress: showShipping ? (shippingAddress?.trim() || undefined) : undefined,
          shippingGstin: showShipping ? (shippingGstin?.trim() || undefined) : undefined,
          shippingPhone: showShipping ? (shippingPhone?.trim() || undefined) : undefined,
          items: items.map(i => ({
            itemName: i.itemName,
            hsnCode: i.hsnCode,
            unit: i.unit,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
            taxRate: i.taxRate,
            total: i.total
          })),
          subTotal,
          totalTax,
          taxDetails,
          grandTotal: finalGrandTotal,
          roundOffAmount,
          amountPaid: advancePaid && amountPaid > 0 ? amountPaid : undefined,
          balanceDue: advancePaid && amountPaid > 0 ? balanceDue : undefined,
          showBankDetails,
          bankDetails,
          showDeclaration,
          declaration,
          showTerms,
          termsOfDelivery,
          showFooterMessage,
          footerMessageEnglish: showFooterMessage ? footerMessageEnglish : null,
          footerMessageTamil: showFooterMessage ? footerMessageTamil : null,
          settings
        }}
        onSave={handleSave}
        isSaving={isPending}
      />
      
      <ItemSelectorModal
        open={itemSelectorOpen}
        onClose={() => setItemSelectorOpen(false)}
        onSelect={(itemName, itemObj, overrideRate) => addItemFromChip(itemName, itemObj, overrideRate)}
        context={billType}
        englishMode={englishMode}
      />

      {draftPrompt.show && (
        <div className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-surface rounded-xl shadow-xl max-w-md w-full p-6 animate-in fade-in zoom-in-95 duration-200">
            <h3 className="font-semibold text-lg text-text-primary mb-2">Unsaved Draft Found</h3>
            <p className="text-sm text-text-secondary mb-6">You have an unsaved {activeTab.replace('_', ' ')} draft. Would you like to restore it or start a new document?</p>
            <div className="flex justify-end gap-3">
              <Button 
                variant="outline" 
                onClick={() => {
                  localStorage.removeItem(draftKey)
                  setDraftPrompt({ show: false, draftData: null })
                }}
              >
                New Document
              </Button>
              <Button 
                onClick={() => {
                  const draft = draftPrompt.draftData
                  if (draft.date) setDate(draft.date)
                  if (draft.taxMode) setTaxMode(draft.taxMode)
                  if (draft.billType) setBillType(draft.billType)
                  if (draft.priceType) setPriceType(draft.priceType)
                  if (draft.items && draft.items.length > 0) {
                    setItems(draft.items.map((i: any) => ({ ...i, unit: i.unit === "KGS" || i.unit === "UNIT" || !i.unit ? "KG" : i.unit })))
                  }
                  if (draft.ewayBillNumber) setEwayBillNumber(draft.ewayBillNumber)
                  if (draft.vehicleNumber) setVehicleNumber(draft.vehicleNumber.toUpperCase())
                  if (draft.transporterName) setTransporterName(draft.transporterName)
                  if (draft.distance) setDistance(draft.distance)
                  if (draft.transportReason) setTransportReason(draft.transportReason)
                  if (draft.partyId) setPartyId(draft.partyId)
                  if (draft.partyName) setPartyName(draft.partyName)
                  if (draft.gstin) setGstin(draft.gstin.toUpperCase())
                  if (draft.address) setAddress(draft.address)
                  if (draft.phone) setPhone(draft.phone)
                  if (draft.showDispatch !== undefined) setShowDispatch(draft.showDispatch)
                  if (draft.dispatchFromName) setDispatchFromName(draft.dispatchFromName)
                  if (draft.dispatchFromAddress) setDispatchFromAddress(draft.dispatchFromAddress)
                  if (draft.documentNo) setDocumentNo(draft.documentNo)
                  if (draft.refNoAndDate) setRefNoAndDate(draft.refNoAndDate)
                  if (draft.notes) setNotes(draft.notes)
                  if (draft.advancePaid !== undefined) setAdvancePaid(draft.advancePaid)
                  if (draft.roundOff !== undefined) setRoundOff(draft.roundOff)
                  if (draft.showShipping !== undefined) setShowShipping(draft.showShipping)
                  if (draft.shippingName !== undefined) setShippingName(draft.shippingName)
                  if (draft.shippingAddress !== undefined) setShippingAddress(draft.shippingAddress)
                  if (draft.shippingPartyId !== undefined) setShippingPartyId(draft.shippingPartyId)
                  if (draft.shippingGstin !== undefined) setShippingGstin(draft.shippingGstin.toUpperCase())
                  if (draft.shippingPhone !== undefined) setShippingPhone(draft.shippingPhone)
                  setDraftPrompt({ show: false, draftData: null })
                }}
              >
                Load Draft
              </Button>
            </div>
          </div>
        </div>
      )}

      {blocker.state === "blocked" && (
        <div className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-xl max-w-sm w-full p-5 flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-200 relative">
            <button type="button" onClick={() => blocker.reset()} className="absolute top-4 right-4 text-text-muted hover:text-text-primary transition-colors">
              <X className="w-4 h-4" />
            </button>
            <div>
              <h3 className="font-semibold text-lg text-text-primary">Unsaved Document</h3>
              <p className="text-sm text-text-secondary mt-1">You have active changes. What would you like to do?</p>
            </div>
            <div className="flex justify-end gap-2 mt-2">
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => { blocker.proceed() }}
              >
                Close
              </Button>
              <Button 
                variant="default" 
                size="sm" 
                className="font-bold"
                onClick={async () => { 
                  await handleSave();
                  blocker.proceed();
                }}
              >
                Save & Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
