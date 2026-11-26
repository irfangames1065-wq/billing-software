import React, { useState, useEffect, useMemo, useRef } from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { useToast } from "@/hooks/use-toast"
import {
  Truck,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Copy,
  Download,
  Upload,
  ExternalLink,
  ChevronRight,
  ChevronLeft,
  Search,
  Save,
  Trash2,
  Sparkles,
  Info,
  Calendar,
  Building,
  User,
  ShieldCheck,
  Eye,
  Printer,
  RefreshCw,
  Plus
} from "lucide-react"
import {
  useEwayBills,
  useEwayByBill,
  usePrepareEwayDraft,
  useRecordEbn,
  useUpdatePartB,
  useUploadOfficialPdf,
  useCancelEway,
  useExtractInvoice,
  EwayPayload,
  EwayItem
} from "@/modules/eway/api"
import { useSales } from "@/modules/sales/api"
import { useSettings } from "@/modules/settings/api"

const STATE_CODES: Record<number, string> = {
  1: "Jammu and Kashmir",
  2: "Himachal Pradesh",
  3: "Punjab",
  4: "Chandigarh",
  5: "Uttarakhand",
  6: "Haryana",
  7: "Delhi",
  8: "Rajasthan",
  9: "Uttar Pradesh",
  10: "Bihar",
  11: "Sikkim",
  12: "Arunachal Pradesh",
  13: "Nagaland",
  14: "Manipur",
  15: "Mizoram",
  16: "Tripura",
  17: "Meghalaya",
  18: "Assam",
  19: "West Bengal",
  20: "Jharkhand",
  21: "Odisha",
  22: "Chhattisgarh",
  23: "Madhya Pradesh",
  24: "Gujarat",
  26: "Dadra & Nagar Haveli and Daman & Diu",
  27: "Maharashtra",
  29: "Karnataka",
  30: "Goa",
  31: "Lakshadweep",
  32: "Kerala",
  33: "Tamil Nadu",
  34: "Puducherry",
  35: "Andaman and Nicobar Islands",
  36: "Telangana",
  37: "Andhra Pradesh",
  38: "Ladakh",
  97: "Other Territory"
}

const TRANSPORT_MODES: Record<string, string> = {
  "1": "Road",
  "2": "Rail",
  "3": "Air",
  "4": "Ship"
}

interface EwayUnifiedModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialBillId?: string | null
  onSuccess?: () => void
}

export interface EwaySuiteContentProps {
  initialBillId?: string | null
  onClose?: () => void
  onSuccess?: () => void
}

export function EwaySuiteContent({
  initialBillId,
  onClose,
  onSuccess
}: EwaySuiteContentProps) {
  const { toast } = useToast()
  const { data: salesBills = [] } = useSales()
  const { data: settingsData } = useSettings()

  const [currentStep, setCurrentStep] = useState<number>(initialBillId ? 2 : 1)
  const [selectedBillId, setSelectedBillId] = useState<string | null>(initialBillId || null)
  const [extensionActive, setExtensionActive] = useState(false)
  const [copiedField, setCopiedField] = useState<string | null>(null)
  const [searchBillQuery, setSearchBillQuery] = useState("")

  // Form payload
  const [formData, setFormData] = useState<Partial<EwayPayload>>({
    supplyType: "O",
    subSupplyType: "1",
    docType: "INV",
    docNo: "INV-001",
    docDate: new Date().toISOString().split("T")[0],
    fromGstin: "33AAACB2212P1Z0",
    fromTrdName: "Panthanathammal Scrap",
    fromAddr1: "Ramanathapuram",
    fromPlace: "Ramanathapuram",
    fromPincode: 623504,
    fromStateCode: 33,
    toGstin: "URP",
    toTrdName: "Customer",
    toAddr1: "Customer Address",
    toPlace: "Destination",
    toPincode: 623501,
    toStateCode: 33,
    transactionType: 1,
    totalValue: 0,
    cgstValue: 0,
    sgstValue: 0,
    igstValue: 0,
    totInvValue: 0,
    transMode: "1",
    transDistance: 50,
    vehicleNo: "",
    vehicleType: "R",
    itemList: []
  })

  // EBN record inputs
  const [ebnInput, setEbnInput] = useState("")
  const [ebnDateInput, setEbnDateInput] = useState(new Date().toISOString().split("T")[0])
  const [validUntilInput, setValidUntilInput] = useState("")
  const [cancelReasonInput, setCancelReasonInput] = useState("")
  const [showCancelDialog, setShowCancelDialog] = useState(false)

  // Part-B update inputs
  const [partBVehicleNo, setPartBVehicleNo] = useState("")
  const [partBPlace, setPartBPlace] = useState("")
  const [partBReason, setPartBReason] = useState("Transshipment")

  // API mutations
  const { data: billEwayData, refetch: refetchBillEway } = useEwayByBill(selectedBillId)
  const { mutateAsync: prepareDraft, isPending: isSavingDraft } = usePrepareEwayDraft()
  const { mutateAsync: recordEbn, isPending: isRecordingEbn } = useRecordEbn()
  const { mutateAsync: updatePartB, isPending: isUpdatingPartB } = useUpdatePartB()
  const { mutateAsync: uploadPdf, isPending: isUploadingPdf } = useUploadOfficialPdf()
  const { mutateAsync: cancelEway, isPending: isCancelling } = useCancelEway()
  const { mutateAsync: extractInvoice, isPending: isExtracting } = useExtractInvoice()

  const fileInputRef = useRef<HTMLInputElement>(null)
  const pdfInputRef = useRef<HTMLInputElement>(null)

  // Check extension status
  useEffect(() => {
    const isInstalled = typeof document !== "undefined" &&
      (document.documentElement.getAttribute("data-patchopt-extension-installed") === "true" || document.documentElement.getAttribute("data-gen2k-extension-installed") === "true")
    setExtensionActive(isInstalled)

    const handleMsg = (e: MessageEvent) => {
      if (e.source !== window || !e.data) return
      if ((e.data?.type === "PATCHOPT_EXTENSION_STATUS" || e.data?.type === "GEN2K_EXTENSION_STATUS") && e.data?.installed) {
        setExtensionActive(true)
      }
      if (e.data?.type === "PATCHOPT_EBN_CAPTURED" && e.data?.data?.ebn) {
        toast({
          title: "Government EBN Captured!",
          description: `Auto-captured official E-Way Bill Number: ${e.data.data.ebn}`,
          variant: "success",
        })
        setEbnInput(e.data.data.ebn)
        setCurrentStep(5)
      } else if (e.data?.type === "GEN2K_EBN_CAPTURED" && e.data?.ebn) {
        toast({
          title: "Government EBN Captured!",
          description: `Auto-captured official E-Way Bill Number: ${e.data.ebn}`,
          variant: "success",
        })
        setEbnInput(e.data.ebn)
        setCurrentStep(5)
      }
    }

    window.addEventListener("message", handleMsg)
    window.postMessage({ type: "PATCHOPT_PING_EXTENSION" }, window.location.origin)
    window.postMessage({ type: "GEN2K_QUERY_EXTENSION" }, window.location.origin)
    return () => window.removeEventListener("message", handleMsg)
  }, [toast])

  // If initialBillId provided or selected, load data
  useEffect(() => {
    if (initialBillId) {
      setSelectedBillId(initialBillId)
      setCurrentStep(2)
    }
  }, [initialBillId])

  useEffect(() => {
    if (billEwayData) {
      if (billEwayData.exists && billEwayData.data) {
        setFormData(billEwayData.data)
        if (billEwayData.data.ewayBillNumber) {
          setEbnInput(billEwayData.data.ewayBillNumber)
        }
        if (billEwayData.data.vehicleNo) {
          setPartBVehicleNo(billEwayData.data.vehicleNo)
        }
      } else if (billEwayData.preparedDraft) {
        setFormData(billEwayData.preparedDraft)
      }
    }
  }, [billEwayData])

  // Validation function
  const validationResults = useMemo(() => {
    const errors: string[] = []
    const warnings: string[] = []

    const fromGst = (formData.fromGstin || "").trim().toUpperCase()
    if (!fromGst) errors.push("Supplier GSTIN is required")
    else if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(fromGst)) {
      errors.push("Supplier GSTIN format is invalid (must be 15 chars)")
    }

    if (!formData.fromTrdName?.trim()) errors.push("Supplier Name is required")
    if (!formData.fromAddr1?.trim()) errors.push("Supplier Address is required")
    if (!formData.fromPincode || !/^[1-9][0-9]{5}$/.test(String(formData.fromPincode))) {
      errors.push("Valid 6-digit Supplier Pincode is required")
    }

    const toGst = (formData.toGstin || "").trim().toUpperCase()
    if (!toGst) errors.push("Recipient GSTIN (or 'URP') is required")
    else if (toGst !== "URP" && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(toGst)) {
      errors.push("Recipient GSTIN must be a 15-char GSTIN or 'URP'")
    }

    if (!formData.toTrdName?.trim() || formData.toTrdName.trim().toLowerCase() === "customer") {
      warnings.push("Recipient Name is generic ('Customer'). Consider entering actual party name.")
    }

    if (!formData.docNo?.trim() || formData.docNo === "INV-NEW") {
      warnings.push("Document Number is placeholder ('" + formData.docNo + "')")
    }

    if (!formData.itemList || formData.itemList.length === 0) {
      errors.push("At least one line item is required")
    } else {
      formData.itemList.forEach((item, idx) => {
        if (!item.productName?.trim()) errors.push(`Item #${idx + 1} name is missing`)
        if (!item.hsnCode) warnings.push(`Item #${idx + 1} HSN code is missing`)
        if (Number(item.taxableAmount || 0) <= 0) warnings.push(`Item #${idx + 1} taxable amount is 0`)
      })
    }

    if (!formData.vehicleNo?.trim()) {
      warnings.push("Vehicle number is not entered (Part-A only)")
    } else if (!/^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{4}$/.test(formData.vehicleNo.trim().toUpperCase().replace(/[^A-Z0-9]/g, ""))) {
      warnings.push("Vehicle number may not conform to standard format (e.g. TN65AB1234)")
    }

    return { errors, warnings, isValid: errors.length === 0 }
  }, [formData])

  // Select Bill handler
  const handleSelectBill = (bill: any) => {
    setSelectedBillId(bill.id)
    const isInterState = Number(bill.party?.gstin?.substring(0, 2) || 33) !== 33

    const items: EwayItem[] = (bill.items || []).map((i: any, idx: number) => {
      const qty = Number(i.quantity || 1)
      const rate = Number(i.unitPrice || 0)
      const taxable = qty * rate
      const taxRate = Number(i.taxRate || 18)
      return {
        itemNo: idx + 1,
        productName: i.itemName,
        productDesc: i.itemName,
        hsnCode: i.hsnCode || 7204,
        quantity: qty,
        qtyUnit: i.unit || "KGS",
        cgstRate: isInterState ? 0 : taxRate / 2,
        sgstRate: isInterState ? 0 : taxRate / 2,
        igstRate: isInterState ? taxRate : 0,
        taxableAmount: taxable
      }
    })

    const taxDetails = bill.taxDetails?.[0] || {}

    const nextData: Partial<EwayPayload> = {
      billId: bill.id,
      docType: bill.billClass === "tax" ? "INV" : "BIL",
      docNo: bill.billNumber,
      docDate: bill.date ? new Date(bill.date).toISOString().split("T")[0] : new Date().toISOString().split("T")[0],
      fromGstin: "33AAACB2212P1Z0",
      fromTrdName: "Panthanathammal Scrap",
      fromAddr1: "Ramanathapuram",
      fromPlace: "Ramanathapuram",
      fromPincode: 623504,
      fromStateCode: 33,
      toGstin: bill.party?.gstin || "URP",
      toTrdName: bill.partyName || bill.party?.name || "Customer",
      toAddr1: bill.partyAddress || bill.party?.address || "Address Line",
      toPlace: "Destination",
      toPincode: 623501,
      toStateCode: bill.party?.gstin ? Number(bill.party.gstin.substring(0, 2)) : 33,
      transactionType: 1,
      totalValue: Number(bill.subTotal || bill.subtotal || bill.totalAmount),
      cgstValue: Number(taxDetails.cgstAmount || 0),
      sgstValue: Number(taxDetails.sgstAmount || 0),
      igstValue: Number(taxDetails.igstAmount || 0),
      totInvValue: Number(bill.totalAmount),
      transMode: "1",
      transDistance: 50,
      vehicleNo: (bill.vehicleNumber || "").toUpperCase().replace(/[^A-Z0-9]/g, ""),
      itemList: items
    }

    setFormData(nextData)
    if (typeof window !== "undefined" && nextData.docNo) {
      window.postMessage(
        { type: "PATCHOPT_SET_ACTIVE_INVOICE", payload: nextData },
        window.location.origin
      )
    }

    setCurrentStep(2)
  }

  // Save Draft
  const handleSaveDraft = async () => {
    try {
      const res = await prepareDraft({
        ...formData,
        status: validationResults.isValid ? "prepared" : "draft"
      })
      toast({
        title: "Draft Saved",
        description: `E-Way Bill preparation draft saved successfully (${formData.docNo}).`,
        variant: "success",
      })
      if (res?.data?.id) {
        setFormData(prev => ({ ...prev, id: res.data.id }))
      }
    } catch (err: any) {
      toast({
        title: "Error Saving Draft",
        description: err.message || "Failed to persist draft to database.",
        variant: "destructive",
      })
    }
  }

  // Transfer / Proceed to EBN
  const handleTransferToPortal = async () => {
    await handleSaveDraft()

    // Dispatch via window.postMessage for companion extension if active
    window.postMessage({
      type: "GEN2K_SET_EWAY_PAYLOAD",
      payload: formData
    }, "*")

    // Copy to clipboard
    try {
      await navigator.clipboard.writeText(JSON.stringify(formData, null, 2))
    } catch {}

    setCurrentStep(5)

    toast({
      title: "Statutory Draft Prepared In-App!",
      description: "Proceeding to official 12-digit EBN recording and statutory actions.",
      variant: "success",
    })
  }

  // Download NIC JSON
  const handleDownloadNicJson = () => {
    const d = new Date(formData.docDate || new Date())
    const formattedDate = `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`

    const nicBill = {
      userGstin: formData.fromGstin,
      supplyType: formData.supplyType || "O",
      subSupplyType: String(formData.subSupplyType || "1"),
      subSupplyDesc: "",
      docType: formData.docType || "INV",
      docNo: formData.docNo,
      docDate: formattedDate,
      fromGstin: formData.fromGstin,
      fromTrdName: formData.fromTrdName,
      fromAddr1: formData.fromAddr1 || "",
      fromAddr2: formData.fromAddr2 || "",
      fromPlace: formData.fromPlace || "Place",
      fromPincode: Number(formData.fromPincode) || 623510,
      fromStateCode: Number(formData.fromStateCode) || 33,
      actFromStateCode: Number(formData.actFromStateCode || formData.fromStateCode) || 33,
      toGstin: formData.toGstin || "URP",
      toTrdName: formData.toTrdName,
      toAddr1: formData.toAddr1 || "",
      toAddr2: formData.toAddr2 || "",
      toPlace: formData.toPlace || "Destination",
      toPincode: Number(formData.toPincode) || 623501,
      toStateCode: Number(formData.toStateCode) || 33,
      actToStateCode: Number(formData.actToStateCode || formData.toStateCode) || 33,
      transactionType: Number(formData.transactionType || 1),
      totalValue: Number(formData.totalValue || 0),
      cgstValue: Number(formData.cgstValue || 0),
      sgstValue: Number(formData.sgstValue || 0),
      igstValue: Number(formData.igstValue || 0),
      cessValue: Number(formData.cessValue || 0),
      cessNonAdvolValue: 0,
      otherValue: Number(formData.otherValue || 0),
      totInvValue: Number(formData.totInvValue || 0),
      transporterId: formData.transporterId || "",
      transporterName: formData.transporterName || "",
      transDocNo: formData.transDocNo || "",
      transDocDate: formData.transDocDate || "",
      transMode: String(formData.transMode || "1"),
      transDistance: String(formData.transDistance || 50),
      vehicleNo: formData.vehicleNo || "",
      vehicleType: formData.vehicleType || "R",
      itemList: (formData.itemList || []).map((i, idx) => ({
        itemNo: idx + 1,
        productName: i.productName || "Iron Scrap",
        productDesc: i.productDesc || i.productName || "Goods",
        hsnCode: Number(String(i.hsnCode).replace(/\D/g, "") || 7204),
        quantity: Number(i.quantity || 1),
        qtyUnit: i.qtyUnit || "KGS",
        cgstRate: Number(i.cgstRate || 0),
        sgstRate: Number(i.sgstRate || 0),
        igstRate: Number(i.igstRate || 0),
        cessRate: Number(i.cessRate || 0),
        cessNonadvol: 0,
        taxableAmount: Number(i.taxableAmount || 0)
      }))
    }

    const payload = {
      version: "1.0.1118",
      billLists: [nicBill]
    }

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `EWB_${(formData.docNo || "DRAFT").replace(/[^A-Za-z0-9_-]/g, "_")}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)

    toast({
      title: "NIC Bulk JSON Downloaded",
      description: "Upload this file directly to ewaybillgst.gov.in under 'e-Waybill -> Generate Bulk'.",
      variant: "success",
    })
  }

  // Copy quick field
  const handleCopyField = (val: any, label: string) => {
    navigator.clipboard.writeText(String(val || ""))
    setCopiedField(label)
    setTimeout(() => setCopiedField(null), 2000)
    toast({
      title: `Copied ${label}`,
      description: String(val || ""),
      duration: 1500,
    })
  }

  // Record Government EBN
  const handleRecordEbn = async () => {
    if (!ebnInput.trim() || ebnInput.trim().replace(/\D/g, "").length !== 12) {
      toast({
        title: "Invalid EBN",
        description: "Official Government EBN must be exactly 12 numeric digits.",
        variant: "destructive",
      })
      return
    }

    try {
      const ewayId = formData.id || selectedBillId
      if (!ewayId) {
        const saved = await prepareDraft({
          ...formData,
          status: "generated",
          ewayBillNumber: ebnInput.trim().replace(/\D/g, "")
        })
        toast({
          title: "EBN Recorded Successfully!",
          description: `Government E-Way Bill #${ebnInput} recorded.`,
          variant: "success",
        })
        onSuccess?.()
        return
      }

      await recordEbn({
        id: ewayId,
        data: {
          ewayBillNumber: ebnInput.trim().replace(/\D/g, ""),
          ewayBillDate: ebnDateInput,
          validUntil: validUntilInput || undefined,
          vehicleNo: formData.vehicleNo || undefined
        }
      })

      toast({
        title: "EBN Recorded Successfully!",
        description: `Government E-Way Bill #${ebnInput} recorded.`,
        variant: "success",
      })
      refetchBillEway()
      onSuccess?.()
    } catch (err: any) {
      toast({
        title: "Error Recording EBN",
        description: err.message || "Failed to record official EBN.",
        variant: "destructive",
      })
    }
  }

  // Update Part-B
  const handleUpdatePartB = async () => {
    if (!partBVehicleNo.trim()) {
      toast({
        title: "Vehicle Number Required",
        description: "Please specify new vehicle number for Part-B update.",
        variant: "destructive",
      })
      return
    }

    try {
      const ewayId = formData.id || selectedBillId
      if (!ewayId) return

      await updatePartB({
        id: ewayId,
        data: {
          vehicleNo: partBVehicleNo.trim().toUpperCase().replace(/[^A-Z0-9]/g, ""),
          fromPlace: partBPlace || formData.fromPlace || "Transport Hub",
          fromStateCode: Number(formData.fromStateCode || 33),
          reasonCode: partBReason
        }
      })

      toast({
        title: "Part-B Updated",
        description: `Vehicle updated to ${partBVehicleNo.toUpperCase()}`,
        variant: "success",
      })
      setFormData(prev => ({ ...prev, vehicleNo: partBVehicleNo.toUpperCase() }))
      refetchBillEway()
    } catch (err: any) {
      toast({
        title: "Part-B Update Failed",
        description: err.message || "Could not update transport vehicle.",
        variant: "destructive",
      })
    }
  }

  // Upload Official PDF
  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const ewayId = formData.id || selectedBillId
    if (!ewayId) {
      toast({
        title: "Save Bill First",
        description: "Please save draft or record EBN before attaching PDF.",
        variant: "destructive",
      })
      return
    }

    try {
      const res = await uploadPdf({ id: ewayId, file })
      toast({
        title: "Official PDF Attached",
        description: "Government PDF attached to E-Way Bill record.",
        variant: "success",
      })
      setFormData(prev => ({ ...prev, officialPdfUrl: res.url }))
      refetchBillEway()
    } catch (err: any) {
      toast({
        title: "PDF Upload Failed",
        description: err.message || "Could not upload document.",
        variant: "destructive",
      })
    }
  }

  // Cancel E-Way Bill
  const handleCancelEway = async () => {
    if (!cancelReasonInput.trim()) {
      toast({
        title: "Cancellation Reason Required",
        description: "Please enter the reason for cancelling this E-Way Bill.",
        variant: "destructive",
      })
      return
    }

    try {
      const ewayId = formData.id || selectedBillId
      if (!ewayId) return

      await cancelEway({ id: ewayId, cancelReason: cancelReasonInput.trim() })
      toast({
        title: "E-Way Bill Cancelled",
        description: "Marked as cancelled in local database.",
        variant: "success",
      })
      setShowCancelDialog(false)
      setFormData(prev => ({ ...prev, status: "cancelled", cancelReason: cancelReasonInput.trim() }))
      refetchBillEway()
      onSuccess?.()
    } catch (err: any) {
      toast({
        title: "Cancellation Failed",
        description: err.message || "Failed to cancel E-Way Bill.",
        variant: "destructive",
      })
    }
  }

  // Filtered sales bills for step 1
  const filteredSalesBills = useMemo(() => {
    return (salesBills as any[]).filter(b => {
      if (b.type !== "sale") return false
      if (!searchBillQuery.trim()) return true
      const q = searchBillQuery.toLowerCase()
      return (
        (b.billNumber || "").toLowerCase().includes(q) ||
        (b.partyName || b.party?.name || "").toLowerCase().includes(q) ||
        (b.party?.gstin || "").toLowerCase().includes(q)
      )
    })
  }, [salesBills, searchBillQuery])

  return (
    <div className="flex flex-col flex-1 h-full overflow-hidden bg-surface">
        {/* Fixed Header */}
        <div className="p-4 sm:p-5 border-b border-border bg-muted/40 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-primary/10 text-primary">
                <Truck className="w-5 h-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold text-text-primary flex items-center gap-2">
                  <span>E-Way Bill Suite v2.0</span>
                  {formData.status === "generated" && (
                    <Badge variant="success" className="text-[11px] font-mono">
                      EBN: {formData.ewayBillNumber}
                    </Badge>
                  )}
                  {formData.status === "cancelled" && (
                    <Badge variant="destructive" className="text-[11px]">
                      CANCELLED
                    </Badge>
                  )}
                  {formData.status === "draft" && (
                    <Badge variant="secondary" className="text-[11px]">
                      DRAFT
                    </Badge>
                  )}
                </DialogTitle>
                <DialogDescription className="text-xs text-text-muted mt-0.5">
                  Unified statutory portal generation, verification, and EBN management
                </DialogDescription>
              </div>
            </div>

            {/* Extension Active Badge */}
            <div className="flex items-center gap-2">
              <div
                className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                  extensionActive
                    ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/20"
                    : "bg-amber-500/10 text-amber-600 border border-amber-500/20"
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${extensionActive ? "bg-emerald-500 animate-pulse" : "bg-amber-500"}`} />
                <span>{extensionActive ? "Assistant Bridge Active" : "Assistant Standby"}</span>
              </div>
            </div>
          </div>

          {/* Stepper Navigation */}
          <div className="grid grid-cols-5 gap-1.5 sm:gap-2 mt-4 pt-3 border-t border-border/60">
            {[
              { num: 1, label: "1. Select Bill" },
              { num: 2, label: "2. Parties & Tax" },
              { num: 3, label: "3. Transport" },
              { num: 4, label: "4. Review & Send" },
              { num: 5, label: "5. EBN & Official" },
            ].map(step => (
              <button
                key={step.num}
                onClick={() => setCurrentStep(step.num)}
                className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-semibold transition-all ${
                  currentStep === step.num
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : currentStep > step.num
                    ? "bg-primary/10 text-primary hover:bg-primary/20"
                    : "bg-muted text-text-muted hover:bg-muted/80"
                }`}
              >
                <span>{step.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {/* STEP 1: BILL SELECTION & MANUAL CREATION */}
          {currentStep === 1 && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-text-primary">Step 1: Choose Sales Bill or Start Manual</h3>
                  <p className="text-xs text-text-muted">Select an outward tax invoice (Bills &ge; ₹50,000 mandate E-Way generation)</p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedBillId(null)
                    setFormData(prev => ({ ...prev, docNo: `INV-${Date.now().toString(36).toUpperCase()}` }))
                    setCurrentStep(2)
                  }}
                  className="gap-1.5 text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5 text-primary" />
                  <span>Create Manual E-Way Bill</span>
                </Button>
              </div>

              {/* Bill Search Bar */}
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
                <Input
                  placeholder="Search invoice number, customer name, GSTIN..."
                  value={searchBillQuery}
                  onChange={e => setSearchBillQuery(e.target.value)}
                  className="pl-9 text-xs h-9 bg-surface"
                />
              </div>

              {/* Bills List */}
              <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                {filteredSalesBills.length === 0 ? (
                  <div className="text-center py-10 border border-dashed rounded-xl border-border">
                    <FileText className="w-8 h-8 text-text-muted mx-auto mb-2 opacity-50" />
                    <p className="text-xs text-text-muted">No sales invoices found matching your query.</p>
                  </div>
                ) : (
                  filteredSalesBills.map((b: any) => {
                    const total = Number(b.totalAmount || 0)
                    const isMandatory = total >= 50000 && !b.ewayBillNumber
                    const hasEbn = Boolean(b.ewayBillNumber)

                    return (
                      <div
                        key={b.id}
                        onClick={() => handleSelectBill(b)}
                        className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 group ${
                          selectedBillId === b.id
                            ? "border-primary bg-primary/5 shadow-sm"
                            : "border-border bg-surface hover:border-primary/50"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className="p-2.5 rounded-lg bg-primary/10 text-primary group-hover:scale-105 transition-transform">
                            <FileText className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-xs text-text-primary">{b.billNumber}</span>
                              <Badge variant={b.billClass === "tax" ? "default" : "secondary"} className="text-[10px]">
                                {b.billClass === "tax" ? "Tax Invoice" : "Bill of Supply"}
                              </Badge>
                              {hasEbn && (
                                <Badge variant="success" className="text-[10px] font-mono">
                                  EBN: {b.ewayBillNumber}
                                </Badge>
                              )}
                              {isMandatory && (
                                <Badge variant="destructive" className="text-[10px] bg-amber-500/10 text-amber-700 border-amber-500/30">
                                  Mandatory (&ge;₹50k)
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-text-muted mt-0.5">
                              {b.partyName || b.party?.name || "Cash Customer"} &bull; GSTIN: {b.party?.gstin || "URP"} &bull; Date:{" "}
                              {new Date(b.date).toLocaleDateString()}
                            </p>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="font-mono font-bold text-sm text-text-primary block">₹{total.toFixed(2)}</span>
                          <span className="text-[11px] text-primary group-hover:underline flex items-center gap-1 justify-end font-semibold">
                            Select &rarr;
                          </span>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          )}

          {/* STEP 2: PARTIES & TAX DATA REVIEW */}
          {currentStep === 2 && (
            <div className="space-y-5">
              <div>
                <h3 className="text-sm font-bold text-text-primary">Step 2: Review Invoice & Party Mapping</h3>
                <p className="text-xs text-text-muted">Verify document identifiers, dispatch yard, and customer details</p>
              </div>

              {/* Invoice Identifiers */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl border border-border bg-muted/20">
                <div>
                  <Label className="text-[11px] text-text-muted">Document Number</Label>
                  <Input
                    value={formData.docNo || ""}
                    onChange={e => setFormData({ ...formData, docNo: e.target.value })}
                    className="h-8 text-xs font-mono font-bold mt-1 bg-surface"
                  />
                </div>
                <div>
                  <Label className="text-[11px] text-text-muted">Document Date</Label>
                  <Input
                    type="date"
                    value={typeof formData.docDate === "string" ? formData.docDate.split("T")[0] : ""}
                    onChange={e => setFormData({ ...formData, docDate: e.target.value })}
                    className="h-8 text-xs font-mono mt-1 bg-surface"
                  />
                </div>
                <div>
                  <Label className="text-[11px] text-text-muted">Supply Type</Label>
                  <select
                    value={formData.supplyType || "O"}
                    onChange={e => setFormData({ ...formData, supplyType: e.target.value })}
                    className="w-full h-8 px-2 rounded-md border border-border text-xs mt-1 bg-surface"
                  >
                    <option value="O">Outward (O)</option>
                    <option value="I">Inward (I)</option>
                  </select>
                </div>
                <div>
                  <Label className="text-[11px] text-text-muted">Document Type</Label>
                  <select
                    value={formData.docType || "INV"}
                    onChange={e => setFormData({ ...formData, docType: e.target.value })}
                    className="w-full h-8 px-2 rounded-md border border-border text-xs mt-1 bg-surface"
                  >
                    <option value="INV">Tax Invoice (INV)</option>
                    <option value="BIL">Bill of Supply (BIL)</option>
                    <option value="CHL">Delivery Challan (CHL)</option>
                    <option value="OTH">Others (OTH)</option>
                  </select>
                </div>
              </div>

              {/* Parties Grid (Supplier & Buyer) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Supplier (From) */}
                <div className="p-4 rounded-xl border border-border bg-surface space-y-3">
                  <div className="flex items-center gap-2 pb-2 border-b border-border">
                    <Building className="w-4 h-4 text-primary" />
                    <span className="text-xs font-bold text-text-primary">Supplier Details (From)</span>
                  </div>
                  <div className="space-y-2">
                    <div>
                      <Label className="text-[11px] text-text-muted">Trade Name</Label>
                      <Input
                        value={formData.fromTrdName || ""}
                        onChange={e => setFormData({ ...formData, fromTrdName: e.target.value })}
                        className="h-8 text-xs mt-0.5 bg-surface"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <Label className="text-[11px] text-text-muted">GSTIN</Label>
                        <Input
                          value={formData.fromGstin || ""}
                          onChange={e => setFormData({ ...formData, fromGstin: e.target.value.toUpperCase() })}
                          className="h-8 text-xs font-mono uppercase mt-0.5 bg-surface"
                        />
                      </div>
                      <div>
                        <Label className="text-[11px] text-text-muted">PIN Code</Label>
                        <Input
                          value={formData.fromPincode || ""}
                          onChange={e => setFormData({ ...formData, fromPincode: e.target.value })}
                          className="h-8 text-xs font-mono mt-0.5 bg-surface"
                        />
                      </div>
                    </div>
                    <div>
                      <Label className="text-[11px] text-text-muted">Dispatch Address</Label>
                      <Input
                        value={formData.fromAddr1 || ""}
                        onChange={e => setFormData({ ...formData, fromAddr1: e.target.value })}
                        className="h-8 text-xs mt-0.5 bg-surface"
                      />
                    </div>
                  </div>
                </div>

                {/* Recipient (To) */}
                <div className="p-4 rounded-xl border border-border bg-surface space-y-3">
                  <div className="flex items-center gap-2 pb-2 border-b border-border">
                    <User className="w-4 h-4 text-primary" />
                    <span className="text-xs font-bold text-text-primary">Recipient Details (To)</span>
                  </div>
                  <div className="space-y-2">
                    <div>
                      <Label className="text-[11px] text-text-muted">Customer Name</Label>
                      <Input
                        value={formData.toTrdName || ""}
                        onChange={e => setFormData({ ...formData, toTrdName: e.target.value })}
                        className="h-8 text-xs mt-0.5 bg-surface"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <Label className="text-[11px] text-text-muted">GSTIN (or 'URP')</Label>
                        <Input
                          value={formData.toGstin || ""}
                          onChange={e => setFormData({ ...formData, toGstin: e.target.value.toUpperCase() })}
                          className="h-8 text-xs font-mono uppercase mt-0.5 bg-surface"
                        />
                      </div>
                      <div>
                        <Label className="text-[11px] text-text-muted">Destination PIN Code</Label>
                        <Input
                          value={formData.toPincode || ""}
                          onChange={e => setFormData({ ...formData, toPincode: e.target.value })}
                          className="h-8 text-xs font-mono mt-0.5 bg-surface"
                        />
                      </div>
                    </div>
                    <div>
                      <Label className="text-[11px] text-text-muted">Delivery Address</Label>
                      <Input
                        value={formData.toAddr1 || ""}
                        onChange={e => setFormData({ ...formData, toAddr1: e.target.value })}
                        className="h-8 text-xs mt-0.5 bg-surface"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Items Summary Table */}
              <div className="p-4 rounded-xl border border-border bg-surface space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-text-primary">Line Items & Statutory Tax Rates</span>
                  <span className="text-xs text-text-muted font-mono">{formData.itemList?.length || 0} items</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="border-b border-border text-text-muted font-medium">
                        <th className="pb-2">#</th>
                        <th className="pb-2">Product Name</th>
                        <th className="pb-2">HSN</th>
                        <th className="pb-2 text-right">Qty</th>
                        <th className="pb-2 text-right">Taxable Value</th>
                        <th className="pb-2 text-right">CGST</th>
                        <th className="pb-2 text-right">SGST</th>
                        <th className="pb-2 text-right">IGST</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50 font-mono">
                      {(formData.itemList || []).map((item, idx) => (
                        <tr key={idx} className="hover:bg-muted/30">
                          <td className="py-2 text-text-muted">{idx + 1}</td>
                          <td className="py-2 font-sans font-medium text-text-primary">{item.productName}</td>
                          <td className="py-2">{item.hsnCode}</td>
                          <td className="py-2 text-right">{item.quantity} {item.qtyUnit}</td>
                          <td className="py-2 text-right font-bold">₹{Number(item.taxableAmount || 0).toFixed(2)}</td>
                          <td className="py-2 text-right">{item.cgstRate}%</td>
                          <td className="py-2 text-right">{item.sgstRate}%</td>
                          <td className="py-2 text-right">{item.igstRate}%</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t border-border font-bold">
                        <td colSpan={4} className="pt-2 text-right text-text-muted">Total Invoice Value:</td>
                        <td className="pt-2 text-right font-mono text-primary text-sm">
                          ₹{Number(formData.totInvValue || 0).toFixed(2)}
                        </td>
                        <td colSpan={3}></td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: TRANSPORT & PART-B DETAILS */}
          {currentStep === 3 && (
            <div className="space-y-5">
              <div>
                <h3 className="text-sm font-bold text-text-primary">Step 3: Transport & Part-B Details</h3>
                <p className="text-xs text-text-muted">Assign carrier, approx distance, vehicle registration, and transporter ID</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl border border-border bg-surface">
                <div>
                  <Label className="text-xs font-semibold text-text-primary">Mode of Transport</Label>
                  <select
                    value={formData.transMode || "1"}
                    onChange={e => setFormData({ ...formData, transMode: e.target.value })}
                    className="w-full h-9 px-3 rounded-lg border border-border text-xs mt-1.5 bg-surface"
                  >
                    <option value="1">1 - Road</option>
                    <option value="2">2 - Rail</option>
                    <option value="3">3 - Air</option>
                    <option value="4">4 - Ship</option>
                  </select>
                </div>

                <div>
                  <Label className="text-xs font-semibold text-text-primary">Approx Distance (KM)</Label>
                  <Input
                    type="number"
                    value={formData.transDistance || ""}
                    onChange={e => setFormData({ ...formData, transDistance: e.target.value })}
                    placeholder="e.g. 50"
                    className="h-9 text-xs font-mono mt-1.5 bg-surface"
                  />
                  <span className="text-[10px] text-text-muted mt-1 block">Government portal validates pincode distance</span>
                </div>

                <div>
                  <Label className="text-xs font-semibold text-text-primary">Vehicle Number (Road)</Label>
                  <Input
                    value={formData.vehicleNo || ""}
                    onChange={e => setFormData({ ...formData, vehicleNo: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") })}
                    placeholder="e.g. TN65AB1234"
                    className="h-9 text-xs font-mono font-bold uppercase mt-1.5 bg-surface"
                  />
                  <span className="text-[10px] text-text-muted mt-1 block">Format: No spaces or special characters</span>
                </div>

                <div>
                  <Label className="text-xs font-semibold text-text-primary">Vehicle Type</Label>
                  <select
                    value={formData.vehicleType || "R"}
                    onChange={e => setFormData({ ...formData, vehicleType: e.target.value })}
                    className="w-full h-9 px-3 rounded-lg border border-border text-xs mt-1.5 bg-surface"
                  >
                    <option value="R">Regular (R)</option>
                    <option value="O">Over Dimensional Cargo (ODC - O)</option>
                  </select>
                </div>

                <div>
                  <Label className="text-xs font-semibold text-text-primary">Transporter ID (TRANSIN / GSTIN)</Label>
                  <Input
                    value={formData.transporterId || ""}
                    onChange={e => setFormData({ ...formData, transporterId: e.target.value.toUpperCase() })}
                    placeholder="15-character ID (Optional if direct transport)"
                    className="h-9 text-xs font-mono uppercase mt-1.5 bg-surface"
                  />
                </div>

                <div>
                  <Label className="text-xs font-semibold text-text-primary">Transporter Name</Label>
                  <Input
                    value={formData.transporterName || ""}
                    onChange={e => setFormData({ ...formData, transporterName: e.target.value })}
                    placeholder="Carrier company name"
                    className="h-9 text-xs mt-1.5 bg-surface"
                  />
                </div>

                <div>
                  <Label className="text-xs font-semibold text-text-primary">Transporter Doc No (LR / RR)</Label>
                  <Input
                    value={formData.transDocNo || ""}
                    onChange={e => setFormData({ ...formData, transDocNo: e.target.value })}
                    placeholder="Lorry receipt number"
                    className="h-9 text-xs font-mono mt-1.5 bg-surface"
                  />
                </div>

                <div>
                  <Label className="text-xs font-semibold text-text-primary">Transporter Doc Date</Label>
                  <Input
                    type="date"
                    value={formData.transDocDate || ""}
                    onChange={e => setFormData({ ...formData, transDocDate: e.target.value })}
                    className="h-9 text-xs font-mono mt-1.5 bg-surface"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: REVIEW, VALIDATION & PORTAL TRANSFER */}
          {currentStep === 4 && (
            <div className="space-y-5">
              <div>
                <h3 className="text-sm font-bold text-text-primary">Step 4: Statutory Review & Portal Bridge</h3>
                <p className="text-xs text-text-muted">Verify statutory fields and send payload directly to the official government portal</p>
              </div>

              {/* Validation Status Box */}
              <div
                className={`p-4 rounded-xl border ${
                  validationResults.errors.length > 0
                    ? "bg-destructive/10 border-destructive/30 text-destructive"
                    : validationResults.warnings.length > 0
                    ? "bg-amber-500/10 border-amber-500/30 text-amber-800"
                    : "bg-emerald-500/10 border-emerald-500/30 text-emerald-800"
                }`}
              >
                <div className="flex items-center gap-2 font-bold text-xs mb-1">
                  {validationResults.errors.length > 0 ? (
                    <>
                      <AlertTriangle className="w-4 h-4" />
                      <span>Validation Errors ({validationResults.errors.length})</span>
                    </>
                  ) : validationResults.warnings.length > 0 ? (
                    <>
                      <AlertTriangle className="w-4 h-4" />
                      <span>Ready with Warnings ({validationResults.warnings.length})</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>All Statutory Fields Verified Valid ✓</span>
                    </>
                  )}
                </div>
                {validationResults.errors.map((e, idx) => (
                  <p key={idx} className="text-[11.5px] ml-6 leading-tight">&bull; {e}</p>
                ))}
                {validationResults.warnings.map((w, idx) => (
                  <p key={idx} className="text-[11.5px] ml-6 text-amber-700 leading-tight">&bull; {w}</p>
                ))}
              </div>

              {/* Transfer Actions Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* In-App Statutory EBN Bridge */}
                <div className="p-4 rounded-xl border border-border bg-surface flex flex-col justify-between space-y-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 font-bold text-xs text-text-primary">
                      <Sparkles className="w-4 h-4 text-primary" />
                      <span>In-App Statutory EBN Preparation</span>
                    </div>
                    <p className="text-[11px] text-text-muted leading-relaxed">
                      Verifies statutory schema, saves internal draft, and advances to EBN recording & NIC export.
                    </p>
                  </div>
                  <Button
                    onClick={handleTransferToPortal}
                    className="w-full gap-2 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Save & Proceed to EBN</span>
                  </Button>
                </div>

                {/* Official NIC Bulk JSON Download */}
                <div className="p-4 rounded-xl border border-border bg-surface flex flex-col justify-between space-y-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 font-bold text-xs text-text-primary">
                      <Download className="w-4 h-4 text-emerald-600" />
                      <span>Download NIC Bulk JSON</span>
                    </div>
                    <p className="text-[11px] text-text-muted leading-relaxed">
                      Download official JSON file conforming to Schema v1.0.1118 for bulk offline import on the portal.
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    onClick={handleDownloadNicJson}
                    className="w-full gap-2 text-xs font-semibold border-emerald-500/30 text-emerald-700 hover:bg-emerald-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download JSON File</span>
                  </Button>
                </div>
              </div>

              {/* Quick Copy Fields */}
              <div className="p-4 rounded-xl border border-border bg-surface space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-text-primary">Quick Copy Fields (1-Click)</span>
                  <span className="text-[10px] text-text-muted">Click any box to copy value to clipboard</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { label: "Invoice No", val: formData.docNo },
                    { label: "Date", val: formData.docDate },
                    { label: "Supplier GSTIN", val: formData.fromGstin },
                    { label: "Supplier PIN", val: formData.fromPincode },
                    { label: "Customer GSTIN", val: formData.toGstin },
                    { label: "Customer PIN", val: formData.toPincode },
                    { label: "Vehicle No", val: formData.vehicleNo },
                    { label: "Total Value", val: `₹${Number(formData.totInvValue || 0).toFixed(2)}` },
                  ].map(f => (
                    <div
                      key={f.label}
                      onClick={() => handleCopyField(f.val, f.label)}
                      className="p-2 rounded-lg border border-border bg-muted/30 hover:border-primary/50 cursor-pointer transition-colors"
                    >
                      <span className="text-[10px] text-text-muted block">{f.label}</span>
                      <strong className="text-xs font-mono text-text-primary block truncate">{String(f.val || "—")}</strong>
                      {copiedField === f.label && (
                        <span className="text-[9px] text-emerald-600 font-bold">Copied!</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 5: OFFICIAL EBN RECORDING & PART-B UPDATE */}
          {currentStep === 5 && (
            <div className="space-y-6">
              <div>
                <h3 className="text-sm font-bold text-text-primary">Step 5: Record Official Government EBN & Part-B</h3>
                <p className="text-xs text-text-muted">Record the generated 12-digit EBN, manage vehicle updates, or attach official PDF</p>
              </div>

              {/* EBN Recording Card */}
              <div className="p-4 sm:p-5 rounded-xl border border-border bg-surface space-y-4">
                <div className="flex items-center gap-2 font-bold text-xs text-text-primary pb-2 border-b border-border">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>Official Government E-Way Bill Number (EBN)</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <Label className="text-xs font-semibold text-text-primary">12-Digit Government EBN</Label>
                    <Input
                      value={ebnInput}
                      onChange={e => setEbnInput(e.target.value.replace(/\D/g, "").slice(0, 12))}
                      placeholder="e.g. 231012345678"
                      className="h-10 text-sm font-mono font-bold tracking-wider mt-1.5 bg-surface text-emerald-700"
                    />
                    <span className="text-[10px] text-text-muted mt-1 block">
                      Generated on ewaybillgst.gov.in upon successful submission
                    </span>
                  </div>

                  <div>
                    <Label className="text-xs font-semibold text-text-primary">Valid Until (Optional)</Label>
                    <Input
                      type="datetime-local"
                      value={validUntilInput}
                      onChange={e => setValidUntilInput(e.target.value)}
                      className="h-10 text-xs font-mono mt-1.5 bg-surface"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    onClick={handleRecordEbn}
                    disabled={isRecordingEbn || !ebnInput || ebnInput.length !== 12}
                    className="gap-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{isRecordingEbn ? "Recording..." : "Record Official EBN"}</span>
                  </Button>
                </div>
              </div>

              {/* Part-B Vehicle Update Card */}
              <div className="p-4 sm:p-5 rounded-xl border border-border bg-surface space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-border">
                  <div className="flex items-center gap-2 font-bold text-xs text-text-primary">
                    <Truck className="w-4 h-4 text-primary" />
                    <span>Part-B Vehicle / Transport Update</span>
                  </div>
                  <Badge variant="outline" className="text-[10px] font-mono">
                    Current: {formData.vehicleNo || "N/A"}
                  </Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <Label className="text-xs font-semibold text-text-primary">New Vehicle Number</Label>
                    <Input
                      value={partBVehicleNo}
                      onChange={e => setPartBVehicleNo(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                      placeholder="e.g. TN65CD5678"
                      className="h-9 text-xs font-mono font-bold uppercase mt-1.5 bg-surface"
                    />
                  </div>

                  <div>
                    <Label className="text-xs font-semibold text-text-primary">From Place</Label>
                    <Input
                      value={partBPlace}
                      onChange={e => setPartBPlace(e.target.value)}
                      placeholder="e.g. Madurai Hub"
                      className="h-9 text-xs mt-1.5 bg-surface"
                    />
                  </div>

                  <div>
                    <Label className="text-xs font-semibold text-text-primary">Update Reason</Label>
                    <select
                      value={partBReason}
                      onChange={e => setPartBReason(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg border border-border text-xs mt-1.5 bg-surface"
                    >
                      <option value="Transshipment">Transshipment / Vehicle Change</option>
                      <option value="Breakdown">Vehicle Breakdown</option>
                      <option value="First Time Part B">First Time Part-B Entry</option>
                      <option value="Others">Others</option>
                    </select>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    onClick={handleUpdatePartB}
                    disabled={isUpdatingPartB || !partBVehicleNo.trim()}
                    size="sm"
                    className="gap-2 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isUpdatingPartB ? "animate-spin" : ""}`} />
                    <span>{isUpdatingPartB ? "Updating..." : "Update Part-B Vehicle"}</span>
                  </Button>
                </div>
              </div>

              {/* Official PDF Document & Cancellation */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* PDF Attachment */}
                <div className="p-4 rounded-xl border border-border bg-surface space-y-3">
                  <div className="flex items-center gap-2 font-bold text-xs text-text-primary">
                    <FileText className="w-4 h-4 text-primary" />
                    <span>Official PDF Document</span>
                  </div>
                  <p className="text-[11px] text-text-muted leading-relaxed">
                    Attach the official PDF downloaded from the Government portal for permanent archive and audits.
                  </p>
                  <input
                    type="file"
                    ref={pdfInputRef}
                    accept=".pdf"
                    onChange={handlePdfUpload}
                    className="hidden"
                  />
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => pdfInputRef.current?.click()}
                      disabled={isUploadingPdf}
                      className="gap-1.5 text-xs font-semibold"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{isUploadingPdf ? "Uploading..." : "Upload Official PDF"}</span>
                    </Button>
                    {formData.officialPdfUrl && (
                      <a
                        href={formData.officialPdfUrl}
                        download={`EWAY_${formData.ewayBillNumber || "ARCHIVE"}.pdf`}
                        className="inline-flex items-center gap-1 text-xs text-primary hover:underline font-semibold"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Download Archived PDF</span>
                      </a>
                    )}
                  </div>
                </div>

                {/* Cancel E-Way Bill */}
                <div className="p-4 rounded-xl border border-border bg-surface space-y-3">
                  <div className="flex items-center gap-2 font-bold text-xs text-destructive">
                    <Trash2 className="w-4 h-4" />
                    <span>Cancel E-Way Bill Record</span>
                  </div>
                  <p className="text-[11px] text-text-muted leading-relaxed">
                    If cancelled on the Government portal within 24 hours, record the cancellation here.
                  </p>
                  {showCancelDialog ? (
                    <div className="space-y-2 pt-1">
                      <Input
                        value={cancelReasonInput}
                        onChange={e => setCancelReasonInput(e.target.value)}
                        placeholder="Reason for cancellation..."
                        className="h-8 text-xs bg-surface"
                      />
                      <div className="flex items-center gap-2">
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={handleCancelEway}
                          disabled={isCancelling || !cancelReasonInput.trim()}
                          className="h-7 text-xs font-semibold"
                        >
                          Confirm Cancellation
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setShowCancelDialog(false)}
                          className="h-7 text-xs"
                        >
                          Back
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowCancelDialog(true)}
                      className="gap-1.5 text-xs font-semibold text-destructive hover:bg-destructive/10 border-destructive/30"
                    >
                      <span>Cancel Bill Record</span>
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Fixed Footer with Step Navigation & Save Actions */}
        <div className="p-4 border-t border-border bg-muted/40 shrink-0 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {currentStep > 1 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentStep(prev => prev - 1)}
                className="gap-1.5 text-xs"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={handleSaveDraft}
              disabled={isSavingDraft}
              className="gap-1.5 text-xs text-text-secondary"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isSavingDraft ? "Saving..." : "Save Draft"}</span>
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onClose ? onClose() : undefined}
              className="text-xs"
            >
              Close
            </Button>

            {currentStep < 5 && (
              <Button
                size="sm"
                onClick={() => setCurrentStep(prev => prev + 1)}
                className="gap-1.5 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm"
              >
                <span>Continue to Step {currentStep + 1}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Button>
            )}

            {currentStep === 5 && (
              <Button
                size="sm"
                onClick={() => {
                  toast({
                    title: "E-Way Bill Suite Complete",
                    description: "All steps finished.",
                    variant: "success",
                  })
                  if (onSuccess) onSuccess()
                  if (onClose) onClose()
                }}
                className="gap-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Finish & Return</span>
              </Button>
            )}
          </div>
        </div>
    </div>
  )
}

export function EwayUnifiedModal({
  open,
  onOpenChange,
  initialBillId,
  onSuccess
}: EwayUnifiedModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl w-[95vw] max-h-[92vh] flex flex-col p-0 overflow-hidden rounded-2xl bg-surface border-border shadow-2xl">
        <EwaySuiteContent
          initialBillId={initialBillId}
          onClose={() => onOpenChange(false)}
          onSuccess={onSuccess}
        />
      </DialogContent>
    </Dialog>
  )
}

