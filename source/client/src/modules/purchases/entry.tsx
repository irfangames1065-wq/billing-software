import React, { useState, useMemo, useEffect, useRef } from "react"
import { useNavigate, useBlocker, useParams } from "react-router-dom"
import { Plus, Trash2, Save, Eye, User, Truck, ArrowLeft, ChevronDown, ChevronUp, Printer, X, LayoutGrid, Pencil, History } from "lucide-react"
import { PartySelector } from "@/components/templates/PartySelector"
import { PartySummary } from "@/components/templates/PartySummary"
import {
  getInitialShowFooterMessage,
  getInitialFooterMessageEnglish,
  getInitialFooterMessageTamil,
  saveFooterPreferences
} from "@/lib/footerPreferences"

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
import { usePurchases, useCreatePurchase, useUpdatePurchase, usePurchase } from "./api"
import { v4 as uuidv4 } from "uuid"
import { useParties, useCreateParty } from "../parties/api"
import { useInventoryItems, useCreateInventoryItem, useDeleteInventoryItem, useUpdateInventoryItem, useInventoryCategories } from "../inventory/api"
import { useToast } from "@/hooks/use-toast"
import { transliterate } from "@/lib/transliterate"
import { useNextBillNumber, useSettings } from "../settings/api"
import { calculateTaxBreakdown } from "@/lib/taxCalculator"
import { parseMonetary, formatMonetary , formatDate} from "@/lib/utils"
import { isTamilScript } from "@/lib/tamilParties"

export function PurchaseEntryPage() {
  const { id: editPurchaseId } = useParams<{ id: string }>()
  const isEditMode = Boolean(editPurchaseId)
  const { data: existingPurchase, isLoading: isLoadingPurchase } = usePurchase(editPurchaseId || "")
  const { mutateAsync: updatePurchase, isPending: isUpdating } = useUpdatePurchase()

  const [savedBillPreviewData, setSavedBillPreviewData] = useState<any>(null)
  const [showSavedPreviewModal, setShowSavedPreviewModal] = useState(false)
  const [idempotencyKey] = useState<string>(() => uuidv4())

  const navigate = useNavigate()
  const { mutateAsync: createPurchase, isPending } = useCreatePurchase()
  const isSaving = isPending || isUpdating
  const { toast } = useToast()

  const { data: parties } = useParties()
  const { data: allPurchases } = usePurchases()

  const { data: allInventory } = useInventoryItems()
  const [inventoryType, setInventoryType] = useState<"purchase" | "sale">("purchase")
  const inventory = Array.isArray(allInventory) ? allInventory.filter((i: any) => i.itemType === inventoryType) : []
  const { data: categories } = useInventoryCategories()
  const { mutateAsync: createItem } = useCreateInventoryItem()
  const { mutateAsync: updateItemAPI } = useUpdateInventoryItem()
  const { mutateAsync: deleteItem } = useDeleteInventoryItem()
  const { mutateAsync: createParty } = useCreateParty()
  const { data: settings } = useSettings()

  const setTitle = usePageStore(state => state.setTitle)
  const setEnglishMode = usePageStore(state => state.setEnglishMode)
  
  useEffect(() => {
    if (isEditMode) {
      setTitle(existingPurchase?.billNumber ? `Edit Purchase Bill - ${existingPurchase.billNumber}` : "Edit Purchase Bill")
    } else {
      setTitle("New Purchase Bill")
    }
    setEnglishMode(false) // Default to Tamil
    return () => setTitle("")
  }, [setTitle, setEnglishMode, isEditMode, existingPurchase?.billNumber])

  const suppliers = Array.isArray(parties) ? parties.filter((p: any) => p.type === "supplier") : []
  
  const homeGstin = settings?.business_profile?.gstin || ""

  const englishMode = usePageStore(state => state.englishMode)
    // Step 1: Party Info
  const [partyId, setPartyId] = useState("")

  const party = useMemo(() => {
    return Array.isArray(parties) ? parties.find((p: any) => p.id === partyId) : null
  }, [partyId, parties])

  const partyVehicleNumbers = useMemo(() => {
    if (!partyId || !party) return []
    const nums: string[] = []
    if (party?.vehicleNumber) nums.push(party.vehicleNumber.toUpperCase())
    if (allPurchases) {
      allPurchases.filter((s: any) => s.partyId === partyId && s.vehicleNumber).forEach((s: any) => {
        nums.push(s.vehicleNumber.toUpperCase())
      })
    }
    return Array.from(new Set(nums))
  }, [partyId, party, allPurchases])

  const previousBills = useMemo(() => {
    if (!partyId || !allPurchases) return []
    return allPurchases
      .filter((p: any) => p.partyId === partyId)
      .sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 5)
  }, [partyId, allPurchases])
  const [partyName, setPartyName] = useState("")
  const [gstin, setGstin] = useState("")
  const [phone, setPhone] = useState("")
  const [address, setAddress] = useState("")
  const [billClass, setBillClass] = useState<"tax" | "rough">("rough")
  const [priceType, setPriceType] = useState<"retail" | "wholesale">("retail")
  const [billDate, setBillDate] = useState(new Date().toISOString().split('T')[0])
  const { data: defaultBillNumber } = useNextBillNumber("purchase")
  const [billNumber, setBillNumber] = useState("")
  const previousDefaultBillNumber = useRef<string | undefined>(undefined)
  const [showSupplierInfo, setShowSupplierInfo] = useState(true)

  // Auto-prefill bill number when fetched
  useEffect(() => {
    if (!isEditMode && defaultBillNumber && (!billNumber || billNumber === previousDefaultBillNumber.current)) {
      setBillNumber(defaultBillNumber)
      previousDefaultBillNumber.current = defaultBillNumber
    }
  }, [defaultBillNumber, billNumber, isEditMode])

  // Automatically update price type based on selected supplier's profile
  useEffect(() => {
    if (party) {
      if (party.supplierType === "wholesaler") {
        setPriceType("wholesale")
      } else if (party.supplierType === "retailer") {
        setPriceType("retail")
      }
    }
  }, [party])

  const hasPopulatedFromEdit = useRef(false)
  useEffect(() => {
    if (isEditMode && existingPurchase && !hasPopulatedFromEdit.current) {
      hasPopulatedFromEdit.current = true
      setPartyId(existingPurchase.partyId || "")
      setPartyName(existingPurchase.partyName || existingPurchase.party?.name || "")
      setPhone(existingPurchase.partyPhone || existingPurchase.party?.phone || "")
      setGstin(existingPurchase.partyGstin || existingPurchase.party?.gstin || "")
      setAddress(existingPurchase.partyAddress || existingPurchase.party?.address || "")
      setBillNumber(existingPurchase.billNumber || "")
      if (existingPurchase.date) {
        setBillDate(new Date(existingPurchase.date).toISOString().split('T')[0])
      }
      setBillClass(existingPurchase.billClass || "rough")
      setVehicleNumber(existingPurchase.vehicleNumber || "")
      setNotes(existingPurchase.notes || "")
      setAdvanceAmount(Number(existingPurchase.amountPaid || 0))
      setAdvancePaid(Number(existingPurchase.amountPaid || 0) > 0)
      setPaymentMode(existingPurchase.paymentMode?.toLowerCase() || "cash")

      if (existingPurchase.supplierType === "wholesaler" || existingPurchase.party?.supplierType === "wholesaler") {
        setPriceType("wholesale")
      } else {
        setPriceType("retail")
      }

      if (existingPurchase.showFooterMessage !== undefined && existingPurchase.showFooterMessage !== null) {
        setShowFooterMessage(Boolean(existingPurchase.showFooterMessage))
      }
      if (existingPurchase.footerMessageEnglish) setFooterMessageEnglish(existingPurchase.footerMessageEnglish)
      if (existingPurchase.footerMessageTamil) setFooterMessageTamil(existingPurchase.footerMessageTamil)

      if (Array.isArray(existingPurchase.items) && existingPurchase.items.length > 0) {
        setItems(existingPurchase.items.map((item: any, idx: number) => ({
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

      if (Array.isArray(existingPurchase.taxDetails) && existingPurchase.taxDetails.some((t: any) => t.taxType === "IGST")) {
        setTaxMode("igst")
      } else {
        setTaxMode("gst")
      }
    }
  }, [isEditMode, existingPurchase])
  const [taxMode, setTaxMode] = useState<"gst" | "igst">("gst")

  const [showPastBills, setShowPastBills] = useState(false)

  const [selectedPreviewBill, setSelectedPreviewBill] = useState("")
  const [pastBillPreviewOpen, setPastBillPreviewOpen] = useState(false)
  const [pastBillData, setPastBillData] = useState<any>(null)

  const [showFooterMessage, setShowFooterMessage] = useState(() => getInitialShowFooterMessage())
  const [footerMessageEnglish, setFooterMessageEnglish] = useState(() => getInitialFooterMessageEnglish())
  const [footerMessageTamil, setFooterMessageTamil] = useState(() => getInitialFooterMessageTamil())
  const [draftPrompt, setDraftPrompt] = useState<{ show: boolean, draftData: any }>({ show: false, draftData: null })

  // Step 2: Items
  const [items, setItems] = useState([
    { id: 1, itemId: "", itemName: "", quantity: 1, unitPrice: 0, taxRate: 0, total: 0, hsnCode: "", unit: "KG" }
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
  const [advancePaid, setAdvancePaid] = useState(false)
  const [advanceAmount, setAdvanceAmount] = useState(0)
  const [paymentMode, setPaymentMode] = useState<"cash" | "bank" | "cheque" | "upi">("cash")
  const [inventoryMode, setInventoryMode] = useState<"sale" | "purchase">("purchase")
  const [showNotes, setShowNotes] = useState(false)
  const [notes, setNotes] = useState("")
  const [showTransport, setShowTransport] = useState(false)
  const [vehicleNumber, setVehicleNumber] = useState("")
  const [ewayBillNumber, setEwayBillNumber] = useState("")
  const [dispatchFromName, setDispatchFromName] = useState("")
  const [dispatchFromAddress, setDispatchFromAddress] = useState("")
  const [roundOff, setRoundOff] = useState(true)
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({})

  const toggleCollapse = (section: string) => setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }))
  const [previewOpen, setPreviewOpen] = useState(false)
  const [itemSelectorOpen, setItemSelectorOpen] = useState(false)
  const [activeCategoryTab, setActiveCategoryTab] = useState<string>("featured")
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false)

  // Calculations
  const { subTotal, totalTax, taxDetails } = calculateTaxBreakdown(
    items.map(i => ({ ...i, id: i.id.toString(), taxRate: billClass === "tax" ? i.taxRate : 0 })),
    taxMode
  )
  
  let grandTotal = subTotal + totalTax
  let roundOffAmount = 0
  let unroundedBalanceDue = grandTotal - advanceAmount
  let balanceDue = unroundedBalanceDue

  if (roundOff) {
    const roundedBalance = Math.round(unroundedBalanceDue)
    roundOffAmount = Number((roundedBalance - unroundedBalanceDue).toFixed(2))
    grandTotal = grandTotal + roundOffAmount
    balanceDue = roundedBalance
  }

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
    const draftStr = localStorage.getItem('purchases_draft')
    if (draftStr) {
      try {
        const draft = JSON.parse(draftStr)
        if (draft.showFooterMessage !== undefined) setShowFooterMessage(draft.showFooterMessage)
        if (draft.footerMessageEnglish) setFooterMessageEnglish(draft.footerMessageEnglish)
        if (draft.footerMessageTamil) setFooterMessageTamil(draft.footerMessageTamil)
        setDraftPrompt({ show: true, draftData: draft })
      } catch (e) {}
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEditMode])

  // Auto-save draft
  useEffect(() => {
    if (isEditMode || draftPrompt.show) return;
    const draft = {
      date: billDate, billClass, items, ewayBillNumber, vehicleNumber, 
      partyId, partyName, gstin, phone, address, 
      dispatchFromName, dispatchFromAddress, billNumber, notes, roundOff,
      priceType, taxMode, advanceAmount, advancePaid, paymentMode, inventoryMode
    , showFooterMessage, footerMessageEnglish, footerMessageTamil }
    if (partyName || items.some(i => i.itemName)) {
      localStorage.setItem('purchases_draft', JSON.stringify(draft))
    } else {
      localStorage.removeItem('purchases_draft')
    }
  }, [isEditMode, draftPrompt.show, partyId, partyName, phone, gstin, address, billClass, priceType, taxMode, items, advanceAmount, advancePaid, vehicleNumber, ewayBillNumber, notes, dispatchFromName, dispatchFromAddress, roundOff, paymentMode, inventoryMode, showFooterMessage, footerMessageEnglish, footerMessageTamil])
  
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
  }, [items, partyName, advanceAmount])
  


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
      newItems.push({ id: Date.now(), itemId: "", itemName: "", quantity: 1, unitPrice: 0, taxRate: 0, total: 0, hsnCode: "", unit: "KG" })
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

  useEffect(() => {
    if (inventory && items.some(i => i.itemId)) {
      setItems(prevItems => prevItems.map(item => {
        if (!item.itemId) return item;
        const invItem = inventory.find((i: any) => i.id === item.itemId);
        if (invItem) {
          const priceField = priceType === "retail" ? "retailPrice" : "wholesalePrice"
          const newPrice = Number(invItem[priceField] || invItem.purchasePrice || 0);
          return {
            ...item,
            unitPrice: newPrice,
            total: Number((newPrice * item.quantity).toFixed(2))
          }
        }
        return item;
      }))
    }
  }, [priceType])

  const updateItem = (index: number, field: string, val: string | number) => {
    const newItems = [...items]
    // @ts-ignore
    newItems[index][field] = val
    if (field === "quantity" || field === "unitPrice" || field === "taxRate") {
      newItems[index].total = Number((Number(newItems[index].quantity || 0) * Number(newItems[index].unitPrice || 0)).toFixed(2))
    }
    setItems(newItems)
  }

  const addItemRow = () => {
    setItems([...items, { id: Date.now(), itemId: "", itemName: "", quantity: 1, unitPrice: 0, taxRate: 0, total: 0, hsnCode: "", unit: "KG" }])
  }
  const removeItemRow = (index: number) => {
    if (items.length > 1) {
      if (items[index].itemName && !window.confirm("Remove this item?")) return
      setItems(items.filter((_, i) => i !== index))
    }
  }

  const handleSave = async () => {
    try {
      if (!partyName) {
        toast({ title: "Please select a supplier", variant: "destructive" })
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
          billClass: billClass,
          date: new Date(billDate),
          partyId: partyId || undefined,
          partyName: partyName || undefined,
          partyAddress: address || undefined,
          partyPhone: phone || undefined,
          partyGstin: gstin || undefined,
          subTotal: subTotal.toString(),
          taxAmount: billClass === "tax" ? totalTax.toString() : "0.00",
          roundOff: roundOffAmount.toString(),
          totalAmount: grandTotal.toString(),
          amountPaid: advancePaid && Number(advanceAmount) > 0 ? advanceAmount.toString() : "0",

          status: advancePaid && Number(advanceAmount) > 0 ? (balanceDue <= 0 ? ("paid" as const) : ("partial" as const)) : ("unpaid" as const),
          type: "purchase" as const,
          billNumber: billNumber || "AUTO",
          vehicleNumber: showTransport ? vehicleNumber : undefined,
          ewayBillNumber: showTransport ? ewayBillNumber : undefined,
          paymentMode: advancePaid && advanceAmount > 0 ? paymentMode : undefined,
          showBankDetails: false,
          bankDetails: null,
          showDeclaration: false,
          declaration: null,
          showTerms: false,
          notes: showNotes ? notes : undefined,
          showFooterMessage,
          footerMessageEnglish: showFooterMessage ? footerMessageEnglish : undefined,
          footerMessageTamil: showFooterMessage ? footerMessageTamil : undefined,
          supplierType: priceType === "wholesale" ? ("wholesaler" as const) : ("retailer" as const),
          language: englishMode ? ("en" as const) : ("ta" as const),
        },
        items: validItems.map((item, idx) => ({
          itemId: item.itemId || undefined,
          itemName: item.itemName,
          quantity: item.quantity.toString(),
          unitPrice: item.unitPrice.toString(),
          taxRate: billClass === "tax" ? item.taxRate.toString() : "0.00",
          totalPrice: item.total.toString(),
          hsnCode: item.hsnCode || undefined,
          unit: item.unit || undefined,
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
      
      let savedId = editPurchaseId
      let savedNumber = billNumber

      if (isEditMode && editPurchaseId) {
        await updatePurchase({ id: editPurchaseId, payload: billPayload as any })
      } else {
        const res = await createPurchase(billPayload as any)
        if (res?.billId) savedId = res.billId
        if (res?.billNumber) savedNumber = res.billNumber
      }

      isSubmitSuccessful.current = true
      localStorage.removeItem('purchases_draft')

      const previewData = {
        type: "purchase",
        title: billClass === "tax" ? "PURCHASE TAX BILL" : "PURCHASE BILL",
        documentType: billClass === "tax" ? "PURCHASE TAX BILL" : "PURCHASE BILL",
        billNumber: savedNumber || billNumber,
        date: billDate,
        createdAt: isEditMode && existingPurchase ? (existingPurchase.createdAt || existingPurchase.created_at) : new Date(),
        created_at: isEditMode && existingPurchase ? (existingPurchase.createdAt || existingPurchase.created_at) : new Date(),
        id: savedId,
        billId: savedId,
        isEdit: true,
        partyId: partyId,
        party: suppliers.find(s => s.id === partyId),
        partyName: partyName || (partyId ? suppliers.find(s => s.id === partyId)?.name || suppliers.find(s => s.id === partyId)?.nameTamil : undefined) || "Supplier",
        gstin: gstin,
        phone: phone,
        address: address,
        items: validItems.map((item, index) => ({
          id: index + 1,
          itemName: item.itemName,
          quantity: item.quantity,
          unit: item.unit || "KG",
          unitPrice: item.unitPrice,
          totalPrice: item.total,
          taxRate: item.taxRate,
          hsnCode: item.hsnCode
        })),
        subTotal,
        taxAmount: billClass === "tax" ? totalTax : 0,
        totalAmount: grandTotal,
        roundOff: roundOffAmount,
        amountPaid: advancePaid ? advanceAmount : 0,
        balanceDue: balanceDue,
        notes: notes,
        vehicleNumber: vehicleNumber,
        ewayBillNumber: ewayBillNumber,
        settings: settings,
        showFooterMessage,
        footerMessageEnglish,
        footerMessageTamil
      }

      setSavedBillPreviewData(previewData)
      setShowSavedPreviewModal(true)
      toast({ title: isEditMode ? "Purchase Updated Successfully!" : "Purchase Recorded Successfully!", variant: "success" })
    } catch (error: any) {
      toast({ title: isEditMode ? "Failed to update purchase" : "Failed to save bill", description: error?.response?.data?.error || error.message, variant: "destructive" })
    }
  }

  const handleQuickSaveSupplier = async () => {
    if (!partyName) return
    try {
      const isTamil = isTamilScript(partyName)
      const newParty = await createParty({
        name: partyName,
        nameTamil: isTamil ? partyName : undefined,
        phone,
        address,
        gstin,
        type: "supplier"
      })
      if (newParty && newParty.id) {
        setPartyId(newParty.id)
      }
      toast({ title: "Supplier saved successfully!", variant: "success" })
    } catch (error) {
      toast({ title: "Failed to save supplier", variant: "destructive" })
    }
  }

  return (
    <div className="space-y-4 pb-24">


      <div className="w-full">
        <div className="space-y-4">
          
          {/* Step 1: Party */}
          <Card>
            <CardContent className="pt-3 pb-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-2 gap-2">
                <div className="flex items-center justify-between mb-2 w-full">
                <div className="flex flex-wrap items-center gap-4 w-full">
                  <h3 className="font-semibold text-lg flex items-center gap-2 cursor-pointer" onClick={() => setShowSupplierInfo(!showSupplierInfo)}>
                    <span className="bg-primary/10 text-primary w-6 h-6 rounded-full flex items-center justify-center text-xs">1</span> 
                    Supplier Information
                    {showSupplierInfo ? <ChevronUp className="w-4 h-4 text-text-muted" /> : <ChevronDown className="w-4 h-4 text-text-muted" />}
                  </h3>
                  <div className="flex items-center gap-2 sm:border-l border-border sm:pl-4">
                    <Select value={billClass} onValueChange={(val: "tax" | "rough") => setBillClass(val)}>
                      <SelectTrigger className="w-[100px] h-8 p-0 px-2 bg-transparent text-sm font-medium text-text-primary">
                        <SelectValue placeholder="Type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="tax">Tax Bill</SelectItem>
                        <SelectItem value="rough">Rough Bill</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-center gap-2 sm:border-l border-border sm:pl-4">
                    <Label htmlFor="tamil-mode" className="text-sm font-medium cursor-pointer whitespace-nowrap">English Mode</Label>
                    <Switch id="english-mode" checked={englishMode} onCheckedChange={setEnglishMode} />
                  </div>
                </div>
              </div>

                <div className="flex items-center gap-2">
                  {/* Previous Bills Dropdown */}
                  {partyId && allPurchases && allPurchases.some((b: any) => b.partyId === partyId) && (
                    <div className="relative">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setShowPastBills(!showPastBills)}
                        className="h-8 text-[11px] font-medium border-violet-200 text-violet-700 hover:bg-violet-50 px-2"
                      >
                        <History className="w-3.5 h-3.5 mr-1.5" /> Previous Bills
                      </Button>
                      
                      {showPastBills && (
                        <div className="absolute right-0 top-full mt-1 w-64 bg-surface border border-border rounded-md shadow-lg z-50 p-2 text-xs">
                          <div className="font-semibold text-text-primary mb-1 border-b border-border pb-1">Supplier History</div>
                          <div className="max-h-40 overflow-y-auto custom-scrollbar flex flex-col gap-1">
                            {allPurchases
                              .filter((b: any) => b.partyId === partyId)
                              .slice(0, 5)
                              .map((bill: any) => (
                                <button
                                  key={bill.id}
                                  type="button"
                                  className="text-left px-2 py-1.5 hover:bg-black/5 rounded flex justify-between items-center transition-colors"
                                >
                                  <div>
                                    <div className="font-medium">{bill.billNumber || 'AUTO'}</div>
                                    <div className="text-[10px] text-text-muted">{formatDate(bill.date)}</div>
                                  </div>
                                  <div className="font-bold text-primary">₹{Number(bill.totalAmount).toFixed(2)}</div>
                                </button>
                              ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Tax Mode */}
                  {billClass === "tax" && (
                    <Select value={taxMode}>
                      <SelectTrigger className="w-[120px] h-8 text-xs bg-violet-50 border-violet-200 text-violet-900 font-medium">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="gst">GST (CGST+SGST)</SelectItem>
                        <SelectItem value="igst">IGST</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                </div>
              </div>
              
              {showSupplierInfo && (
                <div className="flex flex-wrap gap-1.5 sm:gap-2 mt-2 items-center">
                  <div className="grow basis-[100%] sm:basis-[320px] relative flex items-center">
                    <div className="flex-1">
                      <PartySelector 
                        type="supplier"
                        parties={suppliers}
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
                      <Input variant="unstyled"  type="date" value={billDate} onChange={e => setBillDate(e.target.value)} className="w-full h-5 p-0 border-0 bg-transparent focus:ring-0 shadow-none text-text-primary outline-none text-sm font-medium" />
                    </div>
                  </div>
                  
                  <div className="grow basis-[100%] sm:basis-[120px]">
                    <Select value={priceType} onValueChange={(val: "retail" | "wholesale") => setPriceType(val)}>
                      <SelectTrigger className="h-[38px] text-xs px-2 py-1 bg-bg border-border">
                        <SelectValue placeholder="Price Type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="retail">Retail</SelectItem>
                        <SelectItem value="wholesale">Wholesale</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {billClass === "tax" && (
                    <div className="grow basis-[100%] sm:basis-[160px]">
                      <FloatingInput englishMode={true} variant="standard" label="GSTIN" placeholder="GSTIN" value={gstin} onChange={e => setGstin(e.target.value.toUpperCase())} />
                    </div>
                  )}

                  <div className="grow basis-[100%] sm:basis-[160px]">
                    <FloatingInput englishMode={true} variant="standard" label="Bill Number" value={billNumber} placeholder={defaultBillNumber ? `AUTO (${defaultBillNumber})` : "AUTO"} onChange={e => setBillNumber(e.target.value)} />
                  </div>

                  <div className="grow basis-[100%] sm:basis-[150px]">
                    <FloatingInput type="tel" englishMode={true} variant="standard" label="Phone Number" placeholder="Phone Number" value={phone} onChange={e => setPhone(e.target.value)} />
                  </div>

                  <div className="grow basis-[100%] sm:basis-[300px]">
                    <FloatingInput englishMode={englishMode} variant="standard" label="Address" placeholder="Address" value={address} onChange={e => setAddress(e.target.value)} />
                  </div>

                  <div className="grow basis-[100%] sm:basis-[200px] flex items-center gap-2">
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
                              date: bill.date,
                              refNoAndDate: bill.ewayBillNumber || "",
                              vehicleNo: bill.vehicleNumber || "",
                              paymentTerms: bill.notes || "",
                              dispatchFromName: dispatchFromName,
                              dispatchFromAddress: dispatchFromAddress,
                              partyName: bill.party?.name || "Cash Supplier",
                              gstin: bill.party?.gstin || "",
                              phone: bill.party?.phone || "",
                              showFooterMessage,
          footerMessageEnglish: showFooterMessage ? footerMessageEnglish : null,
          footerMessageTamil: showFooterMessage ? footerMessageTamil : null,
          address: bill.party?.address || "",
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

                  {partyName && !partyId && (
                    <div className="shrink-0 w-full sm:w-auto">
                      <Button 
                        type="button" 
                        variant="default" 
                        className="h-9 sm:h-10 w-full rounded-md font-medium text-xs sm:text-sm"
                        onClick={() => handleQuickSaveSupplier()}
                        disabled={isPending}
                      >
                        <Save className="w-3.5 sm:w-4 h-3.5 sm:h-4 mr-2" />
                        <span>Save Supplier</span>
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
                  <div className={`hidden md:grid gap-2 items-center px-2 py-1.5 text-[9px] text-text-muted font-bold uppercase tracking-wider border-b border-border/30 bg-black/5 min-w-[650px] ${
                    billClass === "rough"
                      ? "grid-cols-[4fr_1fr_1fr_1.5fr_1.5fr_40px]"
                      : "grid-cols-[3fr_1.5fr_1fr_1fr_1.5fr_1fr_1.5fr_40px]"
                  }`}>
                    <div className="px-2">Item Name</div>
                    {billClass === "tax" && <div className="px-2">HSN/SAC</div>}
                    <div className="px-2">Unit</div>
                    <div className="px-2">Qty</div>
                    <div className="px-2">Rate (₹)</div>
                    {billClass === "tax" && <div className="px-2">GST %</div>}
                    <div className="text-right px-2">Total (₹)</div>
                    <div></div>
                  </div>
                  <div className="flex flex-col bg-surface min-w-0 md:min-w-[650px]">
                    {items.map((item, index) => {
                      const isExpanded = expandedItemIndex === index
                      const gridColsClass = billClass === "rough"
                        ? "md:grid-cols-[4fr_1fr_1fr_1.5fr_1.5fr_40px]"
                        : "md:grid-cols-[3fr_1.5fr_1fr_1fr_1.5fr_1fr_1.5fr_40px]"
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
                                  <div className="font-bold truncate text-text-primary text-xs text-text-muted">
                                    <span className="font-bold mr-1.5 select-none">{index + 1}.</span>
                                    {item.itemName || "New Item"}
                                  </div>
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
                                  <div className="font-bold truncate text-text-primary text-[15px] leading-tight">
                                    <span className="text-text-muted font-bold mr-1.5 select-none">{index + 1}.</span>
                                    {item.itemName || "New Item"}
                                  </div>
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
                            <div className="flex items-center gap-1.5 w-full min-w-0">
                              <span className="text-xs font-bold text-text-muted shrink-0 select-none min-w-[18px] text-right pl-0.5">
                                {index + 1}.
                              </span>
                              <div className="flex-1 min-w-0">
                                <FloatingInput englishMode={englishMode} variant="standard" label=""
                                  placeholder={englishMode ? "Item Name" : "Item Name (Tamil)"}
                                  value={item.itemName}
                                  onChange={(e: any) => handleItemSelect(index, e.target.value)}
                                  onFocus={() => setExpandedItemIndex(index)}
                                  className="w-full h-8 px-2 text-xs font-medium bg-black/5 md:bg-transparent border border-border/40 md:border-transparent md:hover:border-border/40 md:focus:bg-surface rounded focus:outline-none focus:ring-1 focus:ring-primary shadow-inner md:shadow-none transition-all duration-200"
                                />
                              </div>
                            </div>
                          </div>

                          {billClass === "tax" && (
                            <div className={`col-span-1 min-w-0 ${!isExpanded ? "hidden md:block" : "block"}`}>
                              <span className="text-[10px] text-text-muted md:hidden font-semibold mb-0.5 block">HSN/SAC</span>
                              <Input englishMode={true} variant="unstyled"  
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
                          {billClass === "tax" && (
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
                          )}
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

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Step 3: Adjustments */}
          <Card className="h-full">
            <CardContent className="pt-3 pb-3 space-y-2 flex flex-col h-full">
              <h3 className="font-semibold text-lg flex items-center gap-2">
                <span className="bg-primary/10 text-primary w-6 h-6 rounded-full flex items-center justify-center text-xs">3</span> 
                Adjustments
              </h3>
              <div className="flex flex-col gap-1.5 flex-1">
                  {billClass === "tax" && (
                    <div className="border border-border/40 rounded-md bg-surface overflow-hidden transition-all">
                      <div className="flex items-center justify-between py-1 px-2">
                        <div 
                          className={`flex items-center gap-2 ${showTransport ? "cursor-pointer hover:text-primary" : ""}`}
                          onClick={() => showTransport && toggleCollapse("transport")}
                        >
                          <Label className={`flex items-center gap-2 text-[13px] font-medium ${showTransport ? "cursor-pointer" : ""}`}>Transport / E-Way Bill</Label>
                          {showTransport && (
                            !expandedSections["transport"] ? <ChevronDown className="w-3.5 h-3.5 text-text-muted" /> : <ChevronUp className="w-3.5 h-3.5 text-text-muted" />
                          )}
                        </div>
                        <Switch checked={showTransport} onCheckedChange={(val) => { setShowTransport(val); if (val) setExpandedSections(p => ({...p, transport: true})); else setExpandedSections(p => ({...p, transport: false})) }} />
                      </div>
                      {showTransport && expandedSections["transport"] && (
                        <div className="px-2 pb-2 pt-0 border-t border-border/40 bg-black/5 animate-in slide-in-from-top-2">
                          <div className="grid gap-1.5 grid-cols-1 md:grid-cols-3 mt-1.5 mb-1.5">
                            <FloatingInput englishMode={true} variant="standard" label="Vehicle Number" placeholder="Vehicle Number" value={vehicleNumber} onChange={e => setVehicleNumber(e.target.value.toUpperCase())} />
                            <FloatingInput englishMode={true} variant="standard" label="E-Way Bill Number" placeholder="E-Way Bill Number" value={ewayBillNumber} onChange={e => setEwayBillNumber(e.target.value.toUpperCase())} />
                            <FloatingInput englishMode={englishMode} variant="standard" label="Dispatch From Name" placeholder="Dispatch From Name" value={dispatchFromName} onChange={e => setDispatchFromName(e.target.value)} />
                          </div>
                          <FloatingInput  variant="standard" label="Dispatch From Address" placeholder="Dispatch From Address" 
                            multiline={true}
                            
                            value={dispatchFromAddress}
                            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setDispatchFromAddress(e.target.value)}
                            className="w-full"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  <div className="border border-border/40 rounded-md bg-surface overflow-hidden transition-all">
                    <div className="flex items-center justify-between py-1 px-2">
                      <div 
                        className={`flex items-center gap-2 ${showNotes ? "cursor-pointer hover:text-primary" : ""}`}
                        onClick={() => showNotes && toggleCollapse("notes")}
                      >
                        <Label className={`text-[13px] font-medium ${showNotes ? "cursor-pointer" : ""}`}>Notes / Remarks</Label>
                        {showNotes && (
                          expandedSections["notes"] ? <ChevronUp className="w-3.5 h-3.5 text-text-muted" /> : <ChevronDown className="w-3.5 h-3.5 text-text-muted" />
                        )}
                      </div>
                      <Switch checked={showNotes} onCheckedChange={(val) => { setShowNotes(val); if (val) setExpandedSections(p => ({...p, notes: true})); else setExpandedSections(p => ({...p, notes: false})) }} />
                    </div>
                    {showNotes && expandedSections["notes"] && (
                      <div className="px-2 pb-2 pt-0 border-t border-border/40 bg-black/5 animate-in slide-in-from-top-2">
                        <div className="mt-1.5">
                          <FloatingInput englishMode={englishMode} variant="standard" label="Payment Terms / Notes" placeholder="Payment Terms / Notes"
                            multiline={true}
                            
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

                  {billClass === "tax" && (
                    <div className="flex items-center justify-between border border-border/40 rounded-md py-1 px-2 bg-surface">
                      <Label className="text-[13px] font-medium">Round Off Total</Label>
                      <Switch checked={roundOff} onCheckedChange={setRoundOff} />
                    </div>
                  )}
                </div> 
              
            </CardContent>
          </Card>

          {/* Live Summary Panel */}
          <Card className="h-full">
            <CardContent className="pt-2 pb-2 px-3 bg-surface shadow-sm rounded-lg border border-border flex flex-col h-full">
              <h3 className="font-semibold text-base mb-1.5 text-primary border-b border-border/50 pb-1">Bill Summary</h3>
              
              <div className="space-y-0.5 text-sm flex-1">
                <div className="flex justify-between">
                  <span className="text-text-secondary text-[13px]">{billClass === "tax" ? "Subtotal (Taxable)" : "Subtotal"}</span>
                  <span className="font-mono text-[13px]">₹{parseMonetary(subTotal).toFixed(2)}</span>
                </div>
                {billClass === "tax" && taxDetails.map((tax, idx) => (
                  <div key={idx} className="flex justify-between text-text-secondary text-xs">
                    <span>{tax.taxType} @ {tax.taxRate}% (on ₹{tax.taxableAmount.toFixed(2)})</span>
                    <span className="font-mono">₹{tax.taxAmount.toFixed(2)}</span>
                  </div>
                ))}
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
                  <span className="font-mono">₹{parseMonetary(grandTotal - (roundOffAmount || 0)).toFixed(2)}</span>
                </div>
                
                {advancePaid && (
                  <>
                  <div className="flex justify-between items-center py-1.5 px-2 rounded bg-primary/5 border border-primary/20 shadow-sm mt-1 mb-1 transition-all">
                      <div className="flex flex-col gap-1">
                        <span className="text-primary font-bold text-[13px]">Advance (₹)</span>
                        <Select value={paymentMode} onValueChange={(val: any) => setPaymentMode(val)}>
                          <SelectTrigger className="h-6 w-24 text-[10px] bg-white border-primary/20 text-primary font-medium px-2">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="cash">Cash</SelectItem>
                            <SelectItem value="bank">Bank</SelectItem>
                            <SelectItem value="upi">UPI</SelectItem>
                            <SelectItem value="cheque">Cheque</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="flex items-center gap-1.5 w-40">
                        <button type="button" onClick={() => setAdvanceAmount(grandTotal)} className="text-[10px] bg-primary text-white px-2 py-1 h-8 rounded font-bold hover:bg-primary/90 transition-all shadow-sm active:scale-95 uppercase tracking-wide">Full</button>
                        <Input variant="unstyled" isMonetary={true}
                          type="number"
                          className="w-full h-8 text-right bg-surface border border-primary/30 rounded focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none font-mono text-[15px] font-bold text-primary px-1.5 shadow-inner transition-colors"
                          value={advanceAmount || ''}
                          placeholder="0.00"
                          onChange={e => setAdvanceAmount(Number(e.target.value))}
                        />
                      </div>
                    </div>
                  <div className={`flex justify-between font-bold pt-1.5 border-t border-border/50 mt-1 mb-1 ${balanceDue > 0 ? 'text-error' : 'text-success'}`}>
                    <span className="text-[13px]">Balance Due</span>
                    <span className="font-mono">₹{parseMonetary(Math.max(0, balanceDue)).toFixed(2)}</span>
                  </div>
                </>
                )}
                <div className="pt-2 mt-auto hidden md:flex gap-2">
                  <Button variant="outline" onClick={() => setPreviewOpen(true)} className="flex-1 h-8 text-[13px] border-violet-200 text-violet-700 hover:bg-violet-50">
                    <Eye className="w-4 h-4 mr-2" /> Preview
                  </Button>
                  <Button onClick={handleSave} disabled={isSaving} className="flex-1 h-8 text-[13px]">
                    <Save className="mr-1.5 h-3.5 w-3.5" /> Save Bill
                  </Button>
                </div>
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
        templateType={billClass === "tax" ? "purchase_tax" : "rough"}
        data={{
          type: "purchase",
          title: billClass === "tax" ? "PURCHASE TAX BILL" : "PURCHASE BILL",
          documentType: billClass === "tax" ? "PURCHASE TAX BILL" : "PURCHASE BILL",
          documentNo: billNumber || defaultBillNumber || "AUTO",
          billNumber: billNumber || defaultBillNumber || "AUTO",
          date: billDate,
          createdAt: isEditMode && existingPurchase ? (existingPurchase.createdAt || existingPurchase.created_at) : undefined,
          created_at: isEditMode && existingPurchase ? (existingPurchase.createdAt || existingPurchase.created_at) : undefined,
          bill: isEditMode && existingPurchase ? existingPurchase : undefined,
          isEdit: isEditMode,
          id: editPurchaseId,
          partyId: partyId,
          party: suppliers.find(s => s.id === partyId),
          partyName: partyName || (partyId ? suppliers.find(s => s.id === partyId)?.name || suppliers.find(s => s.id === partyId)?.nameTamil : undefined) || "Cash Purchase",
          refNoAndDate: showTransport ? ewayBillNumber : "",
          vehicleNo: showTransport ? vehicleNumber : "",
          paymentTerms: notes,
          dispatchFromName: dispatchFromName,
          dispatchFromAddress: dispatchFromAddress,
          gstin: gstin,
          phone: phone,
          showFooterMessage,
          footerMessageEnglish: showFooterMessage ? footerMessageEnglish : null,
          footerMessageTamil: showFooterMessage ? footerMessageTamil : null,
          address: address,
          items: items.map(i => ({
            itemName: i.itemName,
            hsnCode: billClass === "tax" ? i.hsnCode : "",
            unit: i.unit,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
            taxRate: billClass === "tax" ? i.taxRate : 0,
            total: i.total
          })),
          subTotal,
          taxAmount: billClass === "tax" ? totalTax : 0,
          totalAmount: grandTotal,
          roundOffAmount,
          amountPaid: advancePaid && Number(advanceAmount) > 0 ? Number(advanceAmount) : undefined,
          balanceDue: advancePaid && Number(advanceAmount) > 0 ? balanceDue : undefined,
          settings,
          notes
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
              navigate("/purchase/history")
            }
          }}
          templateType={billClass === "tax" ? "purchase_tax" : (billClass || "rough")}
          data={savedBillPreviewData}
        />
      )}
      
      <ItemSelectorModal 
        open={itemSelectorOpen} 
        onClose={() => setItemSelectorOpen(false)} 
        onSelect={addItemFromChip}
        context="purchase"
        englishMode={englishMode}
      />
      
      {draftPrompt.show && (
        <div className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-surface rounded-xl shadow-xl max-w-md w-full p-6 animate-in fade-in zoom-in-95 duration-200">
            <h3 className="font-semibold text-lg text-text-primary mb-2">Unsaved Draft Found</h3>
            <p className="text-sm text-text-secondary mb-6">You have an unsaved purchase bill draft. Would you like to restore it or start a new bill?</p>
            <div className="flex justify-end gap-3">
              <Button 
                variant="outline" 
                onClick={() => {
                  localStorage.removeItem('purchases_draft')
                  setDraftPrompt({ show: false, draftData: null })
                }}
              >
                New Bill
              </Button>
              <Button 
                onClick={() => {
                  const draft = draftPrompt.draftData
                  if (draft.partyId) setPartyId(draft.partyId)
                  if (draft.partyName) setPartyName(draft.partyName)
                  if (draft.phone) setPhone(draft.phone)
                  if (draft.gstin) setGstin(draft.gstin.toUpperCase())
                  if (draft.address) setAddress(draft.address)
                  if (draft.billClass) setBillClass(draft.billClass)
                  if (draft.priceType) setPriceType(draft.priceType)
                  if (draft.taxMode) setTaxMode(draft.taxMode)
                  if (draft.paymentMode) setPaymentMode(draft.paymentMode)
                  if (draft.items && draft.items.length > 0) {
                    setItems(draft.items.map((i: any) => ({ ...i, unit: i.unit === "KGS" || i.unit === "UNIT" || !i.unit ? "KG" : i.unit })))
                  }
                  if (draft.advanceAmount) setAdvanceAmount(draft.advanceAmount)
                  if (draft.advancePaid !== undefined) setAdvancePaid(draft.advancePaid)
                  if (draft.inventoryMode) setInventoryMode(draft.inventoryMode)
                  if (draft.vehicleNumber) setVehicleNumber(draft.vehicleNumber.toUpperCase())
                  if (draft.ewayBillNumber) setEwayBillNumber(draft.ewayBillNumber)
                  if (draft.dispatchFromName) setDispatchFromName(draft.dispatchFromName)
                  if (draft.dispatchFromAddress) setDispatchFromAddress(draft.dispatchFromAddress)
                  if (draft.notes) setNotes(draft.notes)
                  if (draft.roundOff !== undefined) setRoundOff(draft.roundOff)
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
              <h3 className="font-semibold text-lg text-text-primary">Unsaved Bill</h3>
              <p className="text-sm text-text-secondary mt-1">You have an active bill. What would you like to do?</p>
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
                Save Bill & Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
