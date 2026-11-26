import React, { useState, useMemo, useEffect, useRef } from "react"
import { useNavigate, useBlocker, useParams } from "react-router-dom"
import { Plus, Trash2, Save, Eye, User, Truck, ArrowLeft, ChevronDown, ChevronUp, Printer, X, LayoutGrid, Pencil } from "lucide-react"
import { PartySelector } from "@/components/templates/PartySelector"
import {
  getInitialShowFooterMessage,
  getInitialFooterMessageEnglish,
  getInitialFooterMessageTamil,
  saveFooterPreferences
} from "@/lib/footerPreferences"
import { PartySummary } from "@/components/templates/PartySummary"

import { Button } from "@/components/ui/button"
import { FloatingInput } from "@/components/ui/floating-input"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { BillPreviewModal } from "@/components/templates/BillPreviewModal"
import { ItemSelectorModal } from "@/components/templates/ItemSelectorModal"
import { QuickAddGrid, QuickAddGridContent } from "@/components/templates/QuickAddGrid"

import { usePageStore } from "@/stores/page"
import { useCreateSale, useUpdateSale, useSale, useSales } from "./api"
import { v4 as uuidv4 } from "uuid"
import { useParties, useCreateParty } from "../parties/api"
import { useInventoryItems, useCreateInventoryItem, useDeleteInventoryItem, useUpdateInventoryItem, useInventoryCategories } from "../inventory/api"
import { useToast } from "@/hooks/use-toast"
import { transliterate } from "@/lib/transliterate"
import { useNextBillNumber, useSettings } from "../settings/api"
import { calculateTaxBreakdown } from "@/lib/taxCalculator"
import { parseMonetary, formatMonetary } from "@/lib/utils"
import { isTamilScript } from "@/lib/tamilParties"

export function SalesEntryPage() {
  const { id: editSaleId } = useParams<{ id: string }>()
  const isEditMode = Boolean(editSaleId)
  const { data: existingSale, isLoading: isLoadingSale } = useSale(editSaleId || "")
  const { mutateAsync: updateSale, isPending: isUpdating } = useUpdateSale()

  const [selectedPreviewBill, setSelectedPreviewBill] = useState<string>("")
  const [draftPrompt, setDraftPrompt] = useState<{ show: boolean; draftData: any }>({ show: false, draftData: null })
  const [savedBillPreviewData, setSavedBillPreviewData] = useState<any>(null)
  const [showSavedPreviewModal, setShowSavedPreviewModal] = useState(false)
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => uuidv4())

  const navigate = useNavigate()
  const { mutateAsync: createSale, isPending } = useCreateSale()
  const isSaving = isPending || isUpdating
  const { toast } = useToast()

  const { data: parties } = useParties()
  const { data: allInventory } = useInventoryItems()
  const inventory = Array.isArray(allInventory) ? allInventory.filter((i: any) => i.itemType === "sale") : []
  const { data: categories } = useInventoryCategories()
  const { mutateAsync: createItem } = useCreateInventoryItem()
  const { mutateAsync: updateItemAPI } = useUpdateInventoryItem()
  const { mutateAsync: deleteItem } = useDeleteInventoryItem()
  const { mutateAsync: createParty } = useCreateParty()
  const { data: settings } = useSettings()
  const customers = Array.isArray(parties) ? parties.filter((p: any) => p.type === "customer") : []
  
  const setTitle = usePageStore(state => state.setTitle)
  const setEnglishMode = usePageStore(state => state.setEnglishMode)
  
  useEffect(() => {
    if (isEditMode) {
      setTitle(existingSale?.billNumber ? `Edit Sales Bill - ${existingSale.billNumber}` : "Edit Sales Bill")
    } else {
      setTitle("New Sales Bill")
    }
    setEnglishMode(true) // Default to English
    return () => setTitle("")
  }, [setTitle, setEnglishMode, isEditMode, existingSale?.billNumber])

  const homeGstin = settings?.business_profile?.gstin || ""

  const englishMode = usePageStore(state => state.englishMode)
  // Step 1: Customer Info
  const [partyId, setPartyId] = useState("")
  
  const { data: allSales } = useSales()
  const previousBills = useMemo(() => {
    if (!partyId || !allSales) return []
    return allSales
      .filter((s: any) => s.partyId === partyId)
      .sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 5)
  }, [partyId, allSales])

  const [partyName, setPartyName] = useState("")
  const [phone, setPhone] = useState("")
  const [gstin, setGstin] = useState("")
  const [address, setAddress] = useState("")
  const [billDate, setBillDate] = useState(new Date().toISOString().split('T')[0])
  const [includeRoughBill, setIncludeRoughBill] = useState(false)
  const sequenceType = includeRoughBill ? "sales_rough" : "sales_tax"
  const { data: defaultBillNumber } = useNextBillNumber(sequenceType)
  const [billNumber, setBillNumber] = useState("")
  const previousDefaultBillNumber = useRef<string | undefined>(undefined)
  const [showCustomerInfo, setShowCustomerInfo] = useState(true)

  // Auto-prefill bill number when fetched
  useEffect(() => {
    if (!isEditMode && defaultBillNumber && (!billNumber || billNumber === previousDefaultBillNumber.current)) {
      setBillNumber(defaultBillNumber)
      previousDefaultBillNumber.current = defaultBillNumber
    }
  }, [defaultBillNumber, billNumber, isEditMode])

  const hasPopulatedFromEdit = useRef(false)
  useEffect(() => {
    if (isEditMode && existingSale && !hasPopulatedFromEdit.current) {
      hasPopulatedFromEdit.current = true
      setPartyId(existingSale.partyId || "")
      setPartyName(existingSale.partyName || existingSale.party?.name || "")
      setPhone(existingSale.partyPhone || existingSale.party?.phone || existingSale.shippingPhone || "")
      setGstin(existingSale.partyGstin || existingSale.party?.gstin || existingSale.shippingGstin || "")
      setAddress(existingSale.partyAddress || existingSale.party?.address || "")
      setBillNumber(existingSale.billNumber || "")
      if (existingSale.date) {
        setBillDate(new Date(existingSale.date).toISOString().split('T')[0])
      }
      setIncludeRoughBill(existingSale.billClass === "rough")
      setVehicleNumber(existingSale.vehicleNumber || "")
      setPoNumber(existingSale.poNumber || "")
      setNotes(existingSale.notes || "")
      setAmountReceived(Number(existingSale.amountPaid || 0))
      setAdvancePaid(Number(existingSale.amountPaid || 0) > 0)
      setPaymentMode(existingSale.paymentMode?.toLowerCase() || "cash")
      setDispatchFromName(existingSale.dispatchFromName || "")
      setDispatchFromAddress(existingSale.dispatchFromAddress || "")
      if (existingSale.ewayBillNumber) {
        setShowEwayBill(true)
        setEwayBillNumber(existingSale.ewayBillNumber)
      }
      if (existingSale.shippingName || existingSale.shippingAddress) {
        setShowShipping(true)
        setShippingName(existingSale.shippingName || "")
        setShippingAddress(existingSale.shippingAddress || "")
        setShippingGstin(existingSale.shippingGstin || "")
        setShippingPhone(existingSale.shippingPhone || "")
      }
      if (existingSale.showFooterMessage !== undefined && existingSale.showFooterMessage !== null) {
        setShowFooterMessage(Boolean(existingSale.showFooterMessage))
      }
      if (existingSale.footerMessageEnglish) setFooterMessageEnglish(existingSale.footerMessageEnglish)
      if (existingSale.footerMessageTamil) setFooterMessageTamil(existingSale.footerMessageTamil)

      if (Array.isArray(existingSale.items) && existingSale.items.length > 0) {
        setItems(existingSale.items.map((item: any, idx: number) => ({
          id: idx + 1,
          itemId: item.itemId || "",
          itemName: item.itemName || "",
          hsnCode: item.hsnCode || "",
          unit: item.unit || "KG",
          quantity: Number(item.quantity || 1),
          unitPrice: Number(item.unitPrice || 0),
          taxRate: Number(item.taxRate || 0),
          total: Number(item.totalPrice || 0)
        })))
      }

      if (Array.isArray(existingSale.taxDetails) && existingSale.taxDetails.some((t: any) => t.taxType === "IGST")) {
        setTaxMode("igst")
      } else {
        setTaxMode("gst")
      }
    }
  }, [isEditMode, existingSale])
  const [taxMode, setTaxMode] = useState<"gst" | "igst">("gst")
  const [priceType, setPriceType] = useState<"retail" | "wholesale">("retail")

  // Step 2: Items
  const [items, setItems] = useState([
    { id: 1, itemId: "", itemName: "", hsnCode: "", unit: "KG", quantity: 1, unitPrice: 0, taxRate: 0, total: 0 }
  ])
  const [expandedItemIndex, setExpandedItemIndex] = useState<number | null>(0)
  const defaultUnits = ["PCS", "KGS", "MTR", "BOX", "DOZEN", "LTR", "TON"]
  const availableUnits = settings?.inventory_rules?.units || defaultUnits
  
  const activeUnits = useMemo(() => {
    const units = new Set<string>(availableUnits)
    items.forEach(item => {
      if (item.unit) units.add(item.unit)
    })
    return Array.from(units)
  }, [availableUnits, items])

  const autocompleteSuggestions = useMemo(() => {
    if (!inventory || !Array.isArray(inventory)) return []
    const suggestions = new Set<string>()
    inventory.forEach((i: any) => {
      if (i.name) suggestions.add(i.name)
      if (i.nameTamil) suggestions.add(i.nameTamil)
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

  // Step 3: Adjustments
  const [amountReceived, setAmountReceived] = useState(0)
  const [paymentMode, setPaymentMode] = useState<"cash" | "bank" | "cheque" | "upi">("cash")
  const [inventoryMode, setInventoryMode] = useState<"sale" | "purchase">("sale")
  const [advancePaid, setAdvancePaid] = useState(false)
  const [showTransport, setShowTransport] = useState(false)
  const [showEwayBill, setShowEwayBill] = useState(false)
  const [vehicleNumber, setVehicleNumber] = useState("")
  const [ewayBillNumber, setEwayBillNumber] = useState("")
  const [dispatchFromName, setDispatchFromName] = useState("")
  const [dispatchFromAddress, setDispatchFromAddress] = useState("")
  
  const [showShipping, setShowShipping] = useState(false)
  const [shippingName, setShippingName] = useState("")
  const [shippingAddress, setShippingAddress] = useState("")
  const [shippingPartyId, setShippingPartyId] = useState("")
  const [shippingGstin, setShippingGstin] = useState("")
  const [shippingPhone, setShippingPhone] = useState("")

  const [poNumber, setPoNumber] = useState("")

  const [showNotes, setShowNotes] = useState(false)
  const [notes, setNotes] = useState("")
  const [roundOff, setRoundOff] = useState(true)
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({})

  const toggleCollapse = (section: string) => setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }))
  const [previewOpen, setPreviewOpen] = useState(false)
  const [pastBillPreviewOpen, setPastBillPreviewOpen] = useState(false)
  const [pastBillData, setPastBillData] = useState<any>(null)
  const [itemSelectorOpen, setItemSelectorOpen] = useState(false)
  const [activeCategoryTab, setActiveCategoryTab] = useState<string>("featured")
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false)

  const [showBankDetails, setShowBankDetails] = useState(true)
  const [bankDetails, setBankDetails] = useState<any>(null)
  const [showDeclaration, setShowDeclaration] = useState(true)
  const [declaration, setDeclaration] = useState("We Declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.")
  const [showTerms, setShowTerms] = useState(true)
  const [termsOfDelivery, setTermsOfDelivery] = useState("Goods once sold should not be taken back. Interest of 24% will be charged if payment is not made within 15 days from the date of invoice.")
  
  const [showFooterMessage, setShowFooterMessage] = useState(() => getInitialShowFooterMessage())
  const [footerMessageEnglish, setFooterMessageEnglish] = useState(() => getInitialFooterMessageEnglish())
  const [footerMessageTamil, setFooterMessageTamil] = useState(() => getInitialFooterMessageTamil())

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

  const isDirty = partyName !== "" || items.some(i => i.itemName !== "")
  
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

  const isSubmitSuccessful = useRef(false)
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !isSubmitSuccessful.current && isDirty && currentLocation.pathname !== nextLocation.pathname
  )

  // Load draft on mount
  useEffect(() => {
    if (isEditMode) return
    const draftStr = localStorage.getItem('sales_draft')
    if (draftStr) {
      try {
        const draft = JSON.parse(draftStr)
        setDraftPrompt({ show: true, draftData: draft })
      } catch (e) {}
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEditMode])

  // Auto-save draft
  useEffect(() => {
    if (isEditMode || draftPrompt.show) return;

    const draft = { partyId, partyName, phone, gstin, address, taxMode, priceType, items, amountReceived, advancePaid, includeRoughBill, vehicleNumber, ewayBillNumber, notes, dispatchFromName, dispatchFromAddress, roundOff, paymentMode, inventoryMode, poNumber, showShipping, shippingName, shippingAddress, shippingPartyId, shippingGstin, shippingPhone, showFooterMessage, footerMessageEnglish, footerMessageTamil }
    if (partyName || items.some(i => i.itemName)) {
      localStorage.setItem('sales_draft', JSON.stringify(draft))
    } else {
      localStorage.removeItem('sales_draft')
    }
  }, [isEditMode, draftPrompt.show, partyId, partyName, phone, gstin, address, taxMode, priceType, items, amountReceived, advancePaid, includeRoughBill, vehicleNumber, ewayBillNumber, notes, dispatchFromName, dispatchFromAddress, roundOff, paymentMode, inventoryMode, poNumber, showShipping, shippingName, shippingAddress, shippingPartyId, shippingGstin, shippingPhone, showFooterMessage, footerMessageEnglish, footerMessageTamil])

  const partyVehicleNumbers = useMemo(() => {
    if (!partyId) return []
    const nums: string[] = []
    const party = parties?.find((p: any) => p.id === partyId)
    if (party?.vehicleNumber) nums.push(party.vehicleNumber.toUpperCase())
    if (allSales) {
      allSales.filter((s: any) => s.partyId === partyId && s.vehicleNumber).forEach((s: any) => {
        nums.push(s.vehicleNumber.toUpperCase())
      })
    }
    return Array.from(new Set(nums))
  }, [partyId, allSales, parties])

  useEffect(() => {
    if (partyId && partyVehicleNumbers.length > 0 && !vehicleNumber) {
      setVehicleNumber(partyVehicleNumbers[0])
    }
  }, [partyId, partyVehicleNumbers])

  useEffect(() => {
    if (billNumber && !ewayBillNumber) {
      setEwayBillNumber(billNumber)
    }
  }, [billNumber, ewayBillNumber])

  // Calculations
  const { subTotal, totalTax, taxDetails } = calculateTaxBreakdown(
    items.map(i => ({ ...i, id: i.id.toString() })),
    taxMode
  )
  
  let grandTotal = subTotal + totalTax
  let roundOffAmount = 0
  let unroundedBalanceDue = grandTotal - amountReceived
  let balanceDue = unroundedBalanceDue

  if (roundOff) {
    const roundedBalance = Math.round(unroundedBalanceDue)
    roundOffAmount = Number((roundedBalance - unroundedBalanceDue).toFixed(2))
    grandTotal = grandTotal + roundOffAmount
    balanceDue = roundedBalance
  }
  
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === 's') {
        e.preventDefault()
        handleSave()
      } else if (e.altKey && e.key === 'n') {
        e.preventDefault()
        addItemRow()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [items, partyName, amountReceived])
  


  // Handlers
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
        if (matchedRate > 0) {
          newItems[index].unitPrice = matchedRate
        } else {
          const priceField = priceType === "retail" ? "retailPrice" : "wholesalePrice"
          newItems[index].unitPrice = Number(invItem[priceField] || invItem.purchasePrice || 0)
        }
      }
    
    newItems[index].total = Number((newItems[index].quantity * newItems[index].unitPrice).toFixed(2))
    setItems(newItems)
  }

  const addItemFromChip = (val: string, providedInvItem?: any, overrideRate?: number) => {
    let newItems = [...items]
    let targetIdx = newItems.findIndex(i => i.itemName.trim() === "")
    
    if (targetIdx === -1) {
      newItems.push({ id: Date.now(), itemId: "", itemName: "", hsnCode: "", unit: "KG", quantity: 1, unitPrice: 0, taxRate: 0, total: 0 })
      targetIdx = newItems.length - 1
    }

    newItems[targetIdx].itemName = val
    let matchedRate = overrideRate || 0
    const invItem = providedInvItem || inventory?.find((i: any) => {
      if (i.name === val || i.nameTamil === val) return true
      if (i.tags) {
        try {
          const parsed = JSON.parse(i.tags)
          if (Array.isArray(parsed)) {
            const matchedTag = parsed.find((t:any) => t.name.toLowerCase() === val.toLowerCase())
            if (matchedTag) {
              if (!matchedRate) matchedRate = Number(matchedTag.rate) || 0
              return true
            }
          }
        } catch {
          const tagsArray = i.tags.split(',').map((t: string) => t.trim().toLowerCase())
          if (tagsArray.includes(val.toLowerCase())) return true
        }
      }
      return false
    })
    
    if (invItem) {
      newItems[targetIdx].itemId = invItem.id
      newItems[targetIdx].hsnCode = (invItem.hsnCode || "").toUpperCase()
      let u2 = String(invItem.unit || "").trim().toUpperCase()
      newItems[targetIdx].unit = (u2 === "" || u2 === "UNIT" || u2 === "NULL" || u2 === "UNDEFINED" || u2 === "KGS") ? "KG" : u2
      newItems[targetIdx].taxRate = Number(invItem.taxRate || 0)
        if (matchedRate > 0) {
          newItems[targetIdx].unitPrice = matchedRate
        } else {
          const priceField = priceType === "retail" ? "retailPrice" : "wholesalePrice"
          newItems[targetIdx].unitPrice = Number(invItem[priceField] || invItem.purchasePrice || 0)
        }
      }
    
    newItems[targetIdx].total = Number((newItems[targetIdx].quantity * newItems[targetIdx].unitPrice).toFixed(2))
    setItems(newItems)
  }



  const updateItem = (index: number, field: string, val: string | number) => {
    const newItems = [...items]
    // @ts-ignore
    newItems[index][field] = val
    if (field === "quantity" || field === "unitPrice" || field === "taxRate") {
      newItems[index].total = Number((Number(newItems[index].quantity || 0) * Number(newItems[index].unitPrice || 0)).toFixed(2))
    }
    setItems(newItems)
  }

  const addItemRow = () => setItems([...items, { id: Date.now(), itemId: "", itemName: "", hsnCode: "", unit: "KG", quantity: 1, unitPrice: 0, taxRate: 0, total: 0 }])
  const removeItemRow = (index: number) => {
    if (items.length > 1) {
      if (items[index].itemName && !window.confirm("Remove this item?")) return
      setItems(items.filter((_, i) => i !== index))
    }
  }

  const handleSave = async () => {
    try {
      if (!partyName) {
        toast({ title: "Please select a customer", variant: "destructive" })
        return
      }
      const validItems = items.filter(item => item.itemName.trim() !== "")
      if (validItems.length === 0) {
        toast({ title: "Please add at least one item", variant: "destructive" })
        return
      }

      const billPayload = {
        idempotencyKey,
        bill: {
          billClass: includeRoughBill ? ("rough" as const) : ("tax" as const),
          date: new Date(billDate),
          partyId: partyId || undefined,
          partyName: partyName || undefined,
          partyAddress: address || undefined,
          partyPhone: phone || undefined,
          partyGstin: gstin || undefined,
          subTotal: subTotal.toString(),
          taxAmount: totalTax.toString(),
          roundOff: roundOffAmount.toString(),
          totalAmount: grandTotal.toString(),
          amountPaid: advancePaid && Number(amountReceived) > 0 ? amountReceived.toString() : "0",
          status: advancePaid && Number(amountReceived) > 0 ? (balanceDue <= 0 ? ("paid" as const) : ("partial" as const)) : ("unpaid" as const),
          type: "sale" as const,
          billNumber: billNumber || "AUTO",
          poNumber: poNumber || undefined,
          vehicleNumber: vehicleNumber || undefined,
          ewayBillNumber: showEwayBill ? (ewayBillNumber || undefined) : undefined,
          shippingName: showShipping ? shippingName : undefined,
          shippingAddress: showShipping ? shippingAddress : undefined,
          shippingGstin: showShipping ? shippingGstin : undefined,
          shippingPhone: showShipping ? shippingPhone : undefined,
          dispatchFromName: dispatchFromName ? dispatchFromName.trim() : undefined,
          dispatchFromAddress: dispatchFromAddress ? dispatchFromAddress.trim() : undefined,
          notes: notes,
          paymentMode: paymentMode,
          showBankDetails,
          bankDetails: showBankDetails && bankDetails ? bankDetails : null,
          showDeclaration,
          declaration: showDeclaration ? declaration : null,
          showTerms,
          termsOfDelivery: showTerms ? termsOfDelivery : null,
          showFooterMessage,
          footerMessageEnglish: showFooterMessage ? footerMessageEnglish : null,
          footerMessageTamil: showFooterMessage ? footerMessageTamil : null,
          language: englishMode ? ("en" as const) : ("ta" as const),
        },
        items: validItems.map((item, idx) => ({
          itemId: item.itemId || undefined,
          itemName: item.itemName,
          hsnCode: item.hsnCode || undefined,
          unit: item.unit || undefined,
          quantity: item.quantity.toString(),
          unitPrice: item.unitPrice.toString(),
          taxRate: item.taxRate.toString(),
          totalPrice: item.total.toString(),
          displayOrder: idx,
          sortOrder: idx,
        })),
        taxDetails: taxDetails.map(t => ({
          taxType: t.taxType,
          taxRate: t.taxRate.toString(),
          taxableAmount: t.taxableAmount.toString(),
          taxAmount: t.taxAmount.toString()
        }))
      }

      let savedId = editSaleId
      let savedNumber = billNumber

      if (isEditMode && editSaleId) {
        await updateSale({ id: editSaleId, payload: billPayload as any })
      } else {
        const res = await createSale(billPayload as any)
        if (res?.billId) savedId = res.billId
        if (res?.billNumber) savedNumber = res.billNumber
      }

      isSubmitSuccessful.current = true
      localStorage.removeItem('sales_draft')

      const previewData = {
        documentType: includeRoughBill ? "ESTIMATE" : "TAX INVOICE",
        documentNo: savedNumber || billNumber,
        billNumber: savedNumber || billNumber,
        partyId: partyId,
        party: customers.find(c => c.id === partyId),
        partyName: partyName,
        billDate: billDate,
        paymentMode: paymentMode,
        taxType: taxMode === "igst" ? "IGST" : "GST",
        refNoAndDate: ewayBillNumber || "",
        vehicleNo: vehicleNumber || "",
        paymentTerms: notes || "",
        dispatchFromName: dispatchFromName || undefined,
        dispatchFromAddress: dispatchFromAddress || undefined,
        shippingName: showShipping ? shippingName : undefined,
        shippingAddress: showShipping ? shippingAddress : undefined,
        shippingGstin: showShipping ? shippingGstin : undefined,
        shippingPhone: showShipping ? shippingPhone : undefined,
        buyerDetails: {
          name: partyName,
          address: address,
          gstin: gstin,
          phone: phone,
          state: "Tamil Nadu",
          stateCode: "33"
        },
        items: validItems.map((item, idx) => ({
          sNo: idx + 1,
          description: item.itemName,
          hsn: item.hsnCode || "",
          qty: Number(item.quantity),
          unit: item.unit || "KG",
          rate: Number(item.unitPrice),
          amount: Number(item.total)
        })),
        amounts: {
          subTotal: subTotal,
          cgst: taxMode === "gst" ? totalTax / 2 : 0,
          sgst: taxMode === "gst" ? totalTax / 2 : 0,
          igst: taxMode === "igst" ? totalTax : 0,
          roundOff: roundOffAmount,
          grandTotal: grandTotal,
          balanceDue: balanceDue,
          amountPaid: advancePaid ? amountReceived : 0
        },
        bankDetails: showBankDetails && bankDetails ? bankDetails : undefined,
        declaration: showDeclaration ? declaration : undefined,
        termsOfDelivery: showTerms ? termsOfDelivery : undefined,
        showFooterMessage,
        footerMessageEnglish,
        footerMessageTamil
      }

      setSavedBillPreviewData(previewData)
      setShowSavedPreviewModal(true)
      toast({ title: isEditMode ? "Sale Updated Successfully!" : "Sale Completed Successfully!", variant: "success" })
    } catch (error: any) {
      toast({ title: isEditMode ? "Failed to update sale" : "Failed to save sale", description: error?.response?.data?.error || error.message, variant: "destructive" })
    }
  }

  const handleQuickSaveParty = async () => {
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
      toast({ title: "Customer saved successfully!", variant: "success" })
    } catch (error) {
      toast({ title: "Failed to save customer", variant: "destructive" })
    }
  }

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

  return (
    <div className="space-y-4 pb-24">
      <div className="w-full">
        <div className="space-y-4">
          
          {/* Step 1: Customer Info */}
          <Card>
            <CardContent className="pt-3 pb-3">
              <div className="flex items-center justify-between mb-2">
                <div className="flex flex-wrap items-center gap-4">
                  <h3 className="font-semibold text-lg flex items-center gap-2 cursor-pointer" onClick={() => setShowCustomerInfo(!showCustomerInfo)}>
                    <span className="bg-primary/10 text-primary w-6 h-6 rounded-full flex items-center justify-center text-xs">1</span> 
                    Customer Information
                    {showCustomerInfo ? <ChevronUp className="w-4 h-4 text-text-muted" /> : <ChevronDown className="w-4 h-4 text-text-muted" />}
                  </h3>
                  <div className="flex items-center gap-2 sm:border-l border-border sm:pl-4">
                    <Label htmlFor="tamil-mode" className="text-sm font-medium cursor-pointer whitespace-nowrap">English Mode</Label>
                    <Switch id="english-mode" checked={englishMode} onCheckedChange={setEnglishMode} />
                  </div>
                </div>
              </div>
              
              {showCustomerInfo && (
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

                  <div className="grow basis-[calc(50%-5px)] sm:basis-[110px]">
                    <FloatingInput variant="standard" type="date" label="Date" placeholder="Date" value={billDate} onChange={e => setBillDate(e.target.value)} />
                  </div>

                  <div className="grow basis-[calc(50%-5px)] sm:basis-[80px]">
                    <Select value={taxMode} onValueChange={(val: "gst" | "igst") => setTaxMode(val)}>
                      <SelectTrigger className="h-8 min-h-[32px] text-xs px-2 py-1">
                        <SelectValue placeholder="Tax Mode" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="gst">GST</SelectItem>
                        <SelectItem value="igst">IGST</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grow basis-[calc(50%-5px)] sm:basis-[160px]">
                    <FloatingInput englishMode={true} variant="standard" label="GSTIN" placeholder="GSTIN" value={gstin} onChange={e => setGstin(e.target.value.toUpperCase())} />
                  </div>

                  <div className="grow basis-[100%] sm:basis-[180px]">
                    <FloatingInput englishMode={true} variant="standard" label="Bill Number" value={billNumber} placeholder={defaultBillNumber ? `AUTO (${defaultBillNumber})` : "AUTO"} onChange={e => setBillNumber(e.target.value)} />
                  </div>

                  <div className="grow basis-[100%] sm:basis-[160px]">
                    <FloatingInput englishMode={true} variant="standard" label="Vehicle Number" placeholder="Vehicle Number" list="vehicle-numbers" value={vehicleNumber} onChange={e => setVehicleNumber(e.target.value.toUpperCase())} />
                    <datalist id="vehicle-numbers">
                      {partyVehicleNumbers.map((num, i) => <option key={i} value={num} />)}
                    </datalist>
                  </div>

                  <div className="grow basis-[100%] sm:basis-[160px]">
                    <FloatingInput englishMode={true} variant="standard" label="PO Number" placeholder="PO Number" value={poNumber} onChange={e => setPoNumber(e.target.value.toUpperCase())} />
                  </div>

                  <div className="grow basis-[100%] sm:basis-[140px]">
                    <FloatingInput type="tel" englishMode={true} variant="standard" label="Phone Number" placeholder="Phone Number" value={phone} onChange={e => setPhone(e.target.value)} />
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
                          <SelectTrigger className={`h-8 min-h-[32px] text-xs px-2 py-1 ${previousBills.length === 0 ? "opacity-50" : ""}`}>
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
                                billDate: bill.date ? new Date(bill.date).toISOString().split("T")[0] : "",
                                paymentMode: bill.paymentMode || "",
                                taxType: (bill.taxType || "GST") as any,
                                refNoAndDate: bill.ewayBillNumber || "",
                                vehicleNo: bill.vehicleNumber || "",
                                paymentTerms: bill.notes || "",
                                dispatchFromName: bill.dispatchFromName ?? bill.dispatch_from_name ?? undefined,
                                dispatchFromAddress: bill.dispatchFromAddress ?? bill.dispatch_from_address ?? undefined,
                                shippingName: bill.shippingName || "",
                                shippingAddress: bill.shippingAddress || "",
                                shippingGstin: bill.shippingGstin || "",
                                shippingPhone: bill.shippingPhone || "",
                                partyId: bill.partyId,
                                party: bill.party,
                                partyName: bill.party?.name || bill.party?.nameTamil || bill.partyName || "Customer",
                                gstin: bill.party?.gstin || "",
                                phone: bill.party?.phone || "",
                                address: bill.party?.address || "",
                                poNumber: bill.poNumber || "",
                                items: bill.items,
                                subTotal: Number(bill.subTotal),
                                totalTax: Number(bill.taxAmount),
                                taxDetails: bill.taxDetails || [],
                                grandTotal: Number(bill.totalAmount),
                                roundOffAmount: Number(bill.roundOff),
                                amountPaid: Number(bill.amountPaid) > 0 ? Number(bill.amountPaid) : undefined,
                                balanceDue: Number(bill.amountPaid) > 0 ? (Number(bill.totalAmount) - Number(bill.amountPaid)) : undefined,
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

                  {partyName && !partyId && (
                    <div className="shrink-0 w-full sm:w-auto">
                      <Button 
                        type="button" 
                        variant="default" 
                        className="h-9 sm:h-10 w-full rounded-md font-medium text-xs sm:text-sm"
                        onClick={() => handleQuickSaveParty()}
                        disabled={isPending}
                      >
                        <Save className="w-3.5 sm:w-4 h-3.5 sm:h-4 mr-2" />
                        <span>Save Party</span>
                      </Button>
                    </div>
                  )}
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
                          type="customer"
                          parties={customers}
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
          <Card>
            <CardContent className="pt-3 pb-3">
              {inventory && inventory.length > 0 && (
                <div className="mb-1">
                  <div className="flex items-center justify-between gap-2 border-b border-border/40 pb-1.5 mb-1.5 w-full">
                    <div className="flex items-center justify-between sm:justify-start w-full sm:w-auto gap-2 sm:gap-3 shrink-0">
                      <h3 className="font-semibold text-lg flex items-center gap-2 whitespace-nowrap shrink-0">
                        <span className="bg-primary/10 text-primary w-6 h-6 rounded-full flex items-center justify-center text-xs">2</span> 
                        Cart Items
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
                  <div 
                    className={`hidden md:grid gap-2 items-center px-2 py-1.5 text-[9px] text-text-muted font-bold uppercase tracking-wider border-b border-border/30 bg-black/5 min-w-[650px] ${
                      includeRoughBill 
                        ? "grid-cols-[4fr_1fr_1fr_1.5fr_1fr_1.5fr_40px]" 
                        : "grid-cols-[3fr_1.5fr_1fr_1fr_1.5fr_1fr_1.5fr_40px]"
                    }`}
                  >
                    <div className="px-2">Item Name</div>
                    {!includeRoughBill && <div className="px-2">HSN/SAC</div>}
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
                      const gridColsClass = includeRoughBill 
                        ? "md:grid-cols-[4fr_1fr_1fr_1.5fr_1fr_1.5fr_40px]" 
                        : "md:grid-cols-[3fr_1.5fr_1fr_1fr_1.5fr_1fr_1.5fr_40px]"
                        
                      return (
                        <div 
                          key={item.id} 
                          className={`grid transition-all group relative ${gridColsClass} md:gap-2 md:items-center md:px-2 md:py-0 md:border-0 md:border-b md:border-border/10 md:rounded-none md:bg-transparent md:mb-0 md:hover:bg-black/5 last:border-b-0 ${isExpanded ? "grid-cols-2 gap-x-2 gap-y-1.5 items-end p-2 border border-primary/30 rounded-md bg-primary/5 mb-2 shadow-sm" : "grid-cols-1 gap-0 items-center py-2 border-b border-border/20 last:border-b-0 bg-transparent mb-0 hover:bg-black/5"}`}
                        >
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

                          {!includeRoughBill && (
                            <div className={`col-span-1 min-w-0 ${!isExpanded ? "hidden md:block" : "block"}`}>
                              <span className="text-[10px] text-text-muted md:hidden font-semibold mb-0.5 block">HSN/SAC</span>
                              <Input variant="unstyled" englishMode={true} 
                                className="w-full h-8 px-2 text-xs font-medium bg-black/5 md:bg-transparent border border-border/40 md:border-transparent md:hover:border-border/40 md:focus:bg-surface rounded focus:outline-none focus:ring-1 focus:ring-primary shadow-inner md:shadow-none placeholder:text-text-muted transition-all duration-200" 
                                placeholder="HSN" 
                                value={item.hsnCode} 
                                onChange={e => updateItem(index, "hsnCode", e.target.value.toUpperCase())} 
                              />
                            </div>
                          )}
                          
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
                            <Input variant="unstyled" 
                              className="w-full h-8 px-2 text-xs font-medium bg-black/5 md:bg-transparent border border-border/40 md:border-transparent md:hover:border-border/40 md:focus:bg-surface rounded focus:outline-none focus:ring-1 focus:ring-primary shadow-inner md:shadow-none placeholder:text-text-muted transition-all duration-200" 
                              placeholder="Rate" 
                              type="number" 
                              isMonetary={true}
                              rateFocusBehavior={true}
                              value={item.unitPrice} 
                              onChange={e => updateItem(index, "unitPrice", e.target.value)} 
                              required 
                            />
                          </div>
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
                              required
                            />
                          </div>
                          <div className={`col-span-1 min-w-0 ${!isExpanded ? "hidden md:block" : "block"}`}>
                            <span className="text-[10px] text-text-muted md:hidden font-semibold mb-0.5 block">Total (₹)</span>
                            <Input variant="unstyled"  
                              className="w-full h-8 px-2 text-xs font-mono font-bold bg-white md:bg-transparent border border-border rounded md:border-transparent md:text-right focus:outline-none focus:ring-1 focus:ring-primary shadow-inner md:shadow-none text-primary transition-all duration-200" 
                              placeholder="Total" 
                              type="text" 
                              value={Number(item.total || 0).toFixed(2)} 
                              readOnly 
                            />
                          </div>
                          <div className={`col-span-2 md:col-span-1 md:flex justify-end mt-2 md:mt-0 ${!isExpanded ? "hidden md:flex" : "flex"}`}>
                            <Button type="button" variant="ghost" className="w-full md:w-7 md:h-7 md:p-0 text-error/70 hover:bg-error/10 hover:text-error bg-error/5 md:bg-transparent md:opacity-0 group-hover:opacity-100 transition-opacity" onClick={() => removeItemRow(index)}>
                              <Trash2 className="w-4 h-4 mr-2 md:mr-0" />
                              <span className="md:hidden">Remove Item</span>
                            </Button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
              
              <div className="flex justify-center pt-1 pb-1">
                <Button type="button" variant="default" size="sm" className="bg-primary hover:bg-primary/90 text-white font-bold h-9 px-8 rounded-full shadow-md transition-all hover:scale-105 active:scale-95" onClick={addItemRow}>
                  <Plus className="w-4 h-4 mr-2" /> Add New Item
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Bottom Section: Adjustments (Left) & Summary (Right) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Step 3: Adjustments & Transport */}
            <Card>
              <CardContent className="pt-3 pb-3 space-y-2">
                <h3 className="font-semibold text-lg flex items-center gap-2">
                  <span className="bg-primary/10 text-primary w-6 h-6 rounded-full flex items-center justify-center text-xs">3</span> 
                  Adjustments
                </h3>
                
                <div className="flex flex-col gap-1.5">
                  <div className="border border-border/40 rounded-md bg-surface overflow-hidden transition-all">
                    <div className="flex items-center justify-between py-1 px-2">
                      <Label htmlFor="eway-bill-switch" className={`text-[13px] font-medium ${showEwayBill ? "text-primary" : ""}`}>E-Way Bill Number ?</Label>
                      <Switch id="eway-bill-switch" checked={showEwayBill} onCheckedChange={setShowEwayBill} />
                    </div>
                    {showEwayBill && (
                      <div className="px-2 pb-2 pt-0 border-t border-border/40 bg-black/5 animate-in slide-in-from-top-2">
                        <div className="mt-1.5 mb-1.5">
                          <FloatingInput englishMode={true} variant="standard" label="E-Way Bill Number" placeholder="E-Way Bill Number" value={ewayBillNumber} onChange={e => setEwayBillNumber(e.target.value.toUpperCase())} />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="border border-border/40 rounded-md bg-surface overflow-hidden transition-all">
                    <div className="flex items-center justify-between py-1 px-2">
                      <div 
                        className={`flex items-center gap-2 ${showTransport ? "cursor-pointer hover:text-primary" : ""}`}
                        onClick={() => showTransport && toggleCollapse("transport")}
                      >
                        <Label className={`text-[13px] font-medium ${showTransport ? "cursor-pointer" : ""}`}>Dispatch from ?</Label>
                        {showTransport && (
                          !expandedSections["transport"] ? <ChevronDown className="w-3.5 h-3.5 text-text-muted" /> : <ChevronUp className="w-3.5 h-3.5 text-text-muted" />
                        )}
                      </div>
                      <Switch checked={showTransport} onCheckedChange={(val) => { setShowTransport(val); if (val) setExpandedSections(p => ({...p, transport: true})); else setExpandedSections(p => ({...p, transport: false})) }} />
                    </div>
                    {showTransport && expandedSections["transport"] && (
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

                  <div className="border border-border/40 rounded-md bg-surface overflow-hidden transition-all">
                    <div className="flex items-center justify-between py-1 px-2">
                      <div 
                        className={`flex items-center gap-2 ${showNotes ? "cursor-pointer hover:text-primary" : ""}`}
                        onClick={() => showNotes && toggleCollapse("notes")}
                      >
                        <Label className={`text-[13px] font-medium ${showNotes ? "cursor-pointer" : ""}`}>Notes / Remarks</Label>
                        {showNotes && (
                          !expandedSections["notes"] ? <ChevronDown className="w-3.5 h-3.5 text-text-muted" /> : <ChevronUp className="w-3.5 h-3.5 text-text-muted" />
                        )}
                      </div>
                      <Switch checked={showNotes} onCheckedChange={(val) => { setShowNotes(val); if (val) setExpandedSections(p => ({...p, notes: true})); else setExpandedSections(p => ({...p, notes: false})) }} />
                    </div>
                    {showNotes && expandedSections["notes"] && (
                      <div className="px-2 pb-2 pt-0 border-t border-border/40 bg-black/5 animate-in slide-in-from-top-2">
                        <div className="mt-1.5">
                          <FloatingInput  variant="standard" label="Payment Terms / Notes" placeholder="Payment Terms / Notes"
                            multiline={true}
                            englishMode={englishMode}
                            value={notes}
                            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setNotes(e.target.value)}
                            className="w-full"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="border border-border/40 rounded-md bg-surface overflow-hidden transition-all">
                    <div className="flex items-center justify-between py-1 px-2">
                      <div 
                        className={`flex items-center gap-2 ${showBankDetails ? "cursor-pointer hover:text-primary" : ""}`}
                        onClick={() => showBankDetails && toggleCollapse("bank")}
                      >
                        <Label className={`text-[13px] font-medium ${showBankDetails ? "cursor-pointer" : ""}`}>Bank Details</Label>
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
                        <Label className={`text-[13px] font-medium ${showDeclaration ? "cursor-pointer" : ""}`}>Declaration</Label>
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
                        <Label className={`text-[13px] font-medium ${showTerms ? "cursor-pointer" : ""}`}>Terms of Delivery</Label>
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
                  <div className="flex items-center justify-between border border-border/40 rounded-md py-1 px-2 bg-surface">
                    <Label className="text-[13px] font-medium">Advance Paid</Label>
                    <Switch checked={advancePaid} onCheckedChange={setAdvancePaid} />
                  </div>
                  <div className="flex items-center justify-between border border-border/40 rounded-md py-1 px-2 bg-surface">
                    <Label className="text-[13px] font-medium">Round Off Total</Label>
                    <Switch checked={roundOff} onCheckedChange={setRoundOff} />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Live Summary Panel */}
            <Card>
              <CardContent className="pt-2 pb-2 px-3 bg-surface shadow-sm rounded-lg border border-border flex flex-col h-full">
                <h3 className="font-semibold text-base mb-1.5 text-primary border-b border-border/50 pb-1">Invoice Summary</h3>
                
                <div className="space-y-0.5 text-sm flex-1">
                  <div className="flex justify-between">
                    <span className="text-text-secondary text-[13px]">Subtotal (Taxable)</span>
                    <span className="font-mono text-[13px]">₹{subTotal.toFixed(2)}</span>
                  </div>
                  {taxMode === "igst" ? (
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
                  )}
                  <div className="h-px bg-border my-1.5" />
                  
                  <div className="flex justify-between font-bold text-lg">
                    <div className="flex items-center gap-1.5">
                      <span>Grand Total</span>
                      {roundOff && roundOffAmount !== 0 ? (
                        <span className="text-[10px] bg-black/5 text-text-muted px-1.5 py-0.5 rounded-full font-medium leading-none">
                          {roundOffAmount > 0 ? "+" : ""}{roundOffAmount.toFixed(2)} roundoff
                        </span>
                      ) : null}
                    </div>
                    <span className="font-mono">₹{grandTotal.toFixed(2)}</span>
                  </div>

                  {advancePaid && (
                    <>
                      <div className="flex justify-between items-center py-1 px-1.5 rounded bg-primary/5 border border-primary/20 shadow-sm mt-1 mb-1 transition-all">
                        <span className="text-primary font-bold text-xs">Advance (₹)</span>
                        <div className="flex items-center gap-1.5 w-auto">
                          <select
                            value={paymentMode}
                            onChange={(e: any) => setPaymentMode(e.target.value)}
                            className="h-7 text-[10px] rounded border border-primary/30 bg-surface px-1 focus:outline-none text-primary font-semibold"
                          >
                            <option value="cash">Cash</option>
                            <option value="bank">Bank</option>
                            <option value="cheque">Cheque</option>
                            <option value="upi">UPI</option>
                          </select>
                          <button type="button" onClick={() => setAmountReceived(grandTotal)} className="text-[10px] bg-primary text-white px-2 py-1 h-7 rounded font-bold hover:bg-primary/90 transition-all shadow-sm active:scale-95 uppercase tracking-wide">Full</button>
                          <Input variant="unstyled"  
                            type="number"
                            isMonetary={true}
                            className="w-20 sm:w-24 h-7 text-right bg-surface border border-primary/30 rounded focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none font-mono text-sm font-bold text-primary px-1.5 shadow-inner transition-colors"
                            value={amountReceived || ''}
                            placeholder="0.00"
                            onChange={e => setAmountReceived(Number(e.target.value))}
                          />
                        </div>
                      </div>
                      <div className={`flex justify-between font-bold pt-1.5 border-t border-border/50 ${balanceDue > 0 ? 'text-error' : 'text-success'}`}>
                        <span className="text-[13px]">Balance Due</span>
                        <span className="font-mono">₹{Math.max(0, balanceDue).toFixed(2)}</span>
                      </div>
                    </>
                  )}
                </div>

                <div className="pt-2 mt-auto hidden md:flex gap-2">
                  <Button variant="outline" onClick={() => setPreviewOpen(true)} className="flex-1 h-8 text-[13px] border-violet-200 text-violet-700 hover:bg-violet-50">
                    <Eye className="w-4 h-4 mr-2" /> Preview
                  </Button>
                  <Button onClick={handleSave} disabled={isSaving} className="flex-1 h-8 text-[13px]">
                    <Save className="mr-1.5 h-3.5 w-3.5" /> Save Bill
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
      
      {/* Mobile Fixed Bottom Bar */}
      <div className="lg:hidden fixed bottom-16 left-0 right-0 bg-surface border-t border-border py-3 px-4 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.1)] z-40 flex items-center justify-between gap-3 hide-on-keyboard mobile-auto-hide-bottom">
        <div className="flex-1">
          <p className="text-[11px] text-text-secondary leading-none mb-1">Grand Total</p>
          <p className="text-base font-bold font-mono leading-none text-primary">₹{grandTotal.toFixed(2)}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => setPreviewOpen(true)} className="h-10 w-10 shrink-0 border-violet-200 text-violet-700 hover:bg-violet-50">
            <Eye className="w-5 h-5" />
          </Button>
          <Button onClick={handleSave} disabled={isSaving} className="h-10 px-5 shrink-0 text-sm">
            <Save className="mr-2 h-4 w-4" /> Save
          </Button>
        </div>
      </div>

      <BillPreviewModal
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        templateType="tax"
        data={{
          documentType: "TAX INVOICE",
          documentNo: billNumber || defaultBillNumber || "AUTO",
          billNumber: billNumber || defaultBillNumber || "AUTO",
          partyId: partyId,
          party: customers.find(c => c.id === partyId),
          poNumber: poNumber || "",
          date: billDate,
          refNoAndDate: showEwayBill ? ewayBillNumber : "",
          vehicleNo: showTransport ? vehicleNumber : "",
          paymentTerms: notes,
          dispatchFromName: dispatchFromName,
          dispatchFromAddress: dispatchFromAddress,
          shippingName: showShipping ? shippingName : "",
          shippingAddress: showShipping ? shippingAddress : "",
          shippingGstin: showShipping ? shippingGstin : "",
          shippingPhone: showShipping ? shippingPhone : "",
          partyName: partyName || "Cash Sale",
          gstin: gstin,
          phone: phone,
          address: address,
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
          grandTotal,
          roundOffAmount,
          amountPaid: advancePaid && Number(amountReceived) > 0 ? Number(amountReceived) : undefined,
          balanceDue: advancePaid && Number(amountReceived) > 0 ? balanceDue : undefined,
          showBankDetails,
          bankDetails,
          showDeclaration,
          declaration,
          showTerms,
          termsOfDelivery,
          settings
        }}
        onSave={handleSave}
        isSaving={isSaving}
      />

      {savedBillPreviewData && (
        <BillPreviewModal
          open={showSavedPreviewModal}
          onOpenChange={(open) => {
            setShowSavedPreviewModal(open)
            if (!open) {
              navigate("/sales/history")
            }
          }}
          templateType={includeRoughBill ? "rough" : "tax"}
          data={savedBillPreviewData}
        />
      )}

      {pastBillData && (
        <BillPreviewModal
          open={pastBillPreviewOpen}
          onOpenChange={setPastBillPreviewOpen}
          templateType={pastBillData.documentType === "TAX INVOICE" ? "tax" : "rough"}
          data={pastBillData}
        />
      )}
      
      <ItemSelectorModal 
        open={itemSelectorOpen} 
        onClose={() => setItemSelectorOpen(false)} 
        onSelect={addItemFromChip}
        context="sale"
        englishMode={englishMode}
      />
      
      {blocker.state === "blocked" && (
        <div className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-xl max-w-sm w-full p-5 flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="font-semibold text-lg text-text-primary">Unsaved Bill</h3>
                <p className="text-sm text-text-secondary mt-1">You have an active bill. What would you like to do?</p>
              </div>
              <button onClick={() => blocker.reset()} className="text-gray-400 hover:text-gray-600 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex justify-end gap-2 mt-2">
              <Button 
                variant="outline" 
                size="sm" 
                onClick={async () => { 
                  // Save bill and clear
                  await handleSave();
                  blocker.proceed();
                }}
              >
                Save Bill & Close
              </Button>
              <Button 
                variant="default" 
                size="sm" 
                className="font-bold"
                onClick={() => { 
                  // Proceed with close (draft persists)
                  blocker.proceed(); 
                }}
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {draftPrompt.show && (
        <div className="fixed inset-0 bg-black/50 z-[110] flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-xl max-w-sm w-full p-5 flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-200">
            <div>
              <h3 className="font-semibold text-lg text-text-primary">Unsaved Draft Found</h3>
              <p className="text-sm text-text-secondary mt-1">You have an unsaved draft from a previous session. Would you like to load it or start a new bill?</p>
            </div>
            <div className="flex justify-end gap-2 mt-2">
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => { 
                  localStorage.removeItem('sales_draft')
                  setDraftPrompt({ show: false, draftData: null })
                }}
              >
                New Bill
              </Button>
              <Button 
                variant="default" 
                size="sm" 
                className="font-bold"
                onClick={() => { 
                  const draft = draftPrompt.draftData
                  if (draft.partyId) setPartyId(draft.partyId)
                  if (draft.partyName) setPartyName(draft.partyName)
                  if (draft.phone) setPhone(draft.phone)
                  if (draft.gstin) setGstin(draft.gstin.toUpperCase())
                  if (draft.address) setAddress(draft.address)
                  if (draft.taxMode) setTaxMode(draft.taxMode)
                  if (draft.priceType) setPriceType(draft.priceType)
                  if (draft.items && draft.items.length > 0) {
                    setItems(draft.items.map((i: any) => ({ ...i, unit: i.unit === "KGS" || i.unit === "UNIT" || !i.unit ? "KG" : i.unit })))
                  }
                  if (draft.amountReceived) setAmountReceived(draft.amountReceived)
                  if (draft.advancePaid !== undefined) setAdvancePaid(draft.advancePaid)
                  if (draft.paymentMode) setPaymentMode(draft.paymentMode)
                  if (draft.inventoryMode) setInventoryMode(draft.inventoryMode)
                  if (draft.includeRoughBill !== undefined) setIncludeRoughBill(draft.includeRoughBill)
                  if (draft.vehicleNumber) setVehicleNumber(draft.vehicleNumber.toUpperCase())
                  if (draft.ewayBillNumber) {
                    setEwayBillNumber(draft.ewayBillNumber)
                    setShowEwayBill(true)
                  }
                  if (draft.notes) setNotes(draft.notes)
                  if (draft.dispatchFromName) setDispatchFromName(draft.dispatchFromName)
                  if (draft.dispatchFromAddress) setDispatchFromAddress(draft.dispatchFromAddress)
                  if (draft.roundOff !== undefined) setRoundOff(draft.roundOff)
                  if (draft.poNumber) setPoNumber(draft.poNumber)
                  if (draft.showShipping !== undefined) setShowShipping(draft.showShipping)
                  if (draft.shippingName) setShippingName(draft.shippingName)
                  if (draft.shippingAddress) setShippingAddress(draft.shippingAddress)
                  if (draft.shippingPartyId) setShippingPartyId(draft.shippingPartyId)
                  if (draft.shippingGstin) setShippingGstin(draft.shippingGstin)
                  if (draft.shippingPhone) setShippingPhone(draft.shippingPhone)
                  setDraftPrompt({ show: false, draftData: null })
                }}
              >
                Load Draft
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
