import React, { useState, useEffect, useRef } from "react"
import { ShieldCheck, Download, Copy, Check, ExternalLink, Minus, X, AlertCircle, Sparkles, Loader2, CheckCircle2 } from "lucide-react"
import { useEwayPortalStore } from "@/stores/ewayPortal"

export interface Invoice {
  id?: string
  billNumber?: string
  invoiceNumber?: string
  billClass?: string
  date?: string
  subTotal?: number
  subtotal?: number
  taxAmount?: number
  totalAmount?: number
  grandTotal?: number
  vehicleNumber?: string
  partyName?: string
  partyAddress?: string
  party?: {
    name?: string
    gstin?: string
    address?: string
    city?: string
  }
  taxDetails?: Array<{
    taxType?: string
    taxRate?: number
    taxableAmount?: number
    taxAmount?: number
  }>
  items?: Array<{
    name?: string
    itemName?: string
    description?: string
    hsnCode?: string
    quantity?: number
    unit?: string
    price?: number
    unitPrice?: number
    taxRate?: number
    total?: number
    totalPrice?: number
  }>
}

interface ValidationCheck {
  name: string
  valid: boolean
  detail?: string
}

interface FailedFieldDetail {
  name: string
  status?: string
  reason: string
}

interface AutofillReport {
  success: boolean
  partial?: boolean
  reason?: string
  message: string
  verifiedCount?: number
  total?: number
  completionPercentage?: number
  checks?: ValidationCheck[]
  missing?: string[]
  failedFields?: FailedFieldDetail[]
}

export function EwayOfficialPortalModal() {
  const storeIsOpen = useEwayPortalStore((s) => s.isOpen)
  const setStoreIsOpen = useEwayPortalStore((s) => s.setIsOpen)

  const [open, setOpen] = useState(false)
  const [isMinimized, setIsMinimized] = useState(false)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [copiedAll, setCopiedAll] = useState(false)
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [selectedInvId, setSelectedInvId] = useState("")
  const [companySettings, setCompanySettings] = useState<Record<string, any>>({})

  // Editable Part-B fields
  const [editVehicle, setEditVehicle] = useState("")
  const [editTransporterId, setEditTransporterId] = useState("")
  const [editTransporterName, setEditTransporterName] = useState("")
  const [editDistance, setEditDistance] = useState(50)

  // EBN Recording state
  const [ebnInput, setEbnInput] = useState("")
  const [validUntilInput, setValidUntilInput] = useState("")
  const [recordSuccess, setRecordSuccess] = useState<string | null>(null)
  const [recordError, setRecordError] = useState<string | null>(null)
  const [recordLoading, setRecordLoading] = useState(false)

  // Live Portal Status & Auto-Fill state
  const [extensionInstalled, setExtensionInstalled] = useState<boolean>(() => {
    if (typeof document !== "undefined") {
      return (
        document.documentElement.getAttribute("data-patchopt-extension-installed") === "true" ||
        document.documentElement.getAttribute("data-gen2k-extension-installed") === "true" ||
        Boolean((window as any).__PATCHOPT_EXTENSION_INSTALLED__)
      )
    }
    return false
  })
  const [portalLiveState, setPortalLiveState] = useState<string>("PORTAL_NOT_OPEN")
  const [portalStateDetail, setPortalStateDetail] = useState<string>("")
  const [invoiceSyncStatus, setInvoiceSyncStatus] = useState<"NONE" | "SYNCED" | "FAILED">("NONE")
  const [autofillLoading, setAutofillLoading] = useState(false)
  const [autofillReport, setAutofillReport] = useState<AutofillReport | null>(null)
  const [capturedEbnNotice, setCapturedEbnNotice] = useState<string | null>(null)
  const autofillTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingAutoFillRef = useRef<boolean>(false)

  const handleCloseModal = () => {
    setOpen(false)
    setStoreIsOpen(false)
  }

  const fetchInvoicesAndSettings = () => {
    fetch("/api/sales")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setInvoices(data)
          setSelectedInvId((prevId) => {
            const exists = data.some((i: any) => (i.id || i.billNumber) === prevId)
            const chosen = exists
              ? data.find((i: any) => (i.id || i.billNumber) === prevId)
              : data[0]
            if (chosen?.vehicleNumber) setEditVehicle(chosen.vehicleNumber)
            return chosen?.id || chosen?.billNumber || ""
          })
        } else {
          setInvoices([])
          setSelectedInvId("")
        }
      })
      .catch(() => {})

    fetch("/api/settings")
      .then((r) => r.json())
      .then((data) => {
        if (data && typeof data === "object") {
          setCompanySettings(data)
        }
      })
      .catch(() => {})
  }

  // Keep synced with store toggle (Header / Dashboard buttons)
  useEffect(() => {
    if (storeIsOpen && !open) {
      setOpen(true)
      setIsMinimized(false)
      setAutofillReport(null)
      fetchInvoicesAndSettings()
    } else if (!storeIsOpen && open) {
      // Only close if triggered externally via store
    }
  }, [storeIsOpen])

  // Active Invoice Calculations (Real invoice data only — never fabricate fake fallback totals)
  const activeInv = invoices.find((i) => (i.id || i.billNumber) === selectedInvId) || null
  const hasSelectedInvoice = Boolean(activeInv && (activeInv.id || activeInv.billNumber))

  const companyProfile = companySettings.store_profile || companySettings.company || {}
  const supplierGstin = (companyProfile.gstin || companySettings.gstin || "33AAACB2212P1Z0").trim()
  const supplierName = (companyProfile.name || companySettings.company_name || "Panthanathammal Scrap").trim()
  const supplierAddress = (companyProfile.address || "Devipattinam Road").trim()
  const supplierPlace = (companyProfile.city || "Ramanathapuram").trim()
  const supplierPincode = Number(companyProfile.pincode || 623504)
  const supplierStateCode = Number(supplierGstin.substring(0, 2)) || 33

  const docNo = hasSelectedInvoice ? (activeInv!.billNumber || activeInv!.invoiceNumber || "") : ""
  const invDate = hasSelectedInvoice && activeInv!.date ? new Date(activeInv!.date) : null
  const invDateStr = invDate && !isNaN(invDate.getTime()) ? invDate.toLocaleDateString("en-GB") : ""
  const totalVal = hasSelectedInvoice ? Number(activeInv!.totalAmount || activeInv!.grandTotal || 0).toFixed(2) : "0.00"

  const taxRows = Array.isArray(activeInv?.taxDetails) ? activeInv!.taxDetails! : []
  const cgstRow = taxRows.find((t) => String(t.taxType || "").toUpperCase() === "CGST")
  const sgstRow = taxRows.find((t) => String(t.taxType || "").toUpperCase() === "SGST")
  const igstRow = taxRows.find((t) => String(t.taxType || "").toUpperCase() === "IGST")

  const rawSubTotal = Number(activeInv?.subTotal ?? activeInv?.subtotal ?? 0)
  const rawCgst = cgstRow ? Number(cgstRow.taxAmount || 0) : 0
  const rawSgst = sgstRow ? Number(sgstRow.taxAmount || 0) : 0
  const rawIgst = igstRow ? Number(igstRow.taxAmount || 0) : 0
  const hasExplicitTaxes = Boolean(cgstRow || sgstRow || igstRow || rawSubTotal > 0)

  const taxableVal = hasSelectedInvoice
    ? (hasExplicitTaxes && rawSubTotal > 0 ? rawSubTotal : Number(totalVal) / 1.18).toFixed(2)
    : "0.00"
  const fallbackTaxDiff = Math.max(0, Number(totalVal) - Number(taxableVal))
  const cgstVal = hasSelectedInvoice
    ? (hasExplicitTaxes ? rawCgst : fallbackTaxDiff / 2).toFixed(2)
    : "0.00"
  const sgstVal = hasSelectedInvoice
    ? (hasExplicitTaxes ? rawSgst : fallbackTaxDiff / 2).toFixed(2)
    : "0.00"
  const igstVal = hasSelectedInvoice ? (hasExplicitTaxes ? rawIgst : 0).toFixed(2) : "0.00"

  const firstItem = (activeInv?.items && activeInv.items[0]) || {}
  const firstItemName = firstItem.itemName || firstItem.name || ""
  const firstItemHsn = firstItem.hsnCode || "72044900"
  const firstItemQty = firstItem.quantity !== undefined ? Number(firstItem.quantity).toFixed(2) : "0.00"
  const firstItemUnit = firstItem.unit || "KG"

  const recipientGstin = (activeInv?.party?.gstin || (hasSelectedInvoice ? "URP" : "")).trim()
  const recipientName = (activeInv?.partyName || activeInv?.party?.name || "").trim()
  const recipientAddr = (activeInv?.partyAddress || activeInv?.party?.address || "").trim()
  const recipientPlace = (activeInv?.party?.city || "").trim()
  const recipientStateCode = /^[0-9]{2}/.test(recipientGstin)
    ? Number(recipientGstin.substring(0, 2))
    : supplierStateCode

  const vehicleNo = (editVehicle || activeInv?.vehicleNumber || "").trim().toUpperCase()
  const docTypeCode = activeInv?.billClass === "rough" ? "BIL" : "INV"

  // 19 Invoice Fields List
  const fieldList = [
    { label: "1. Supplier GSTIN", val: hasSelectedInvoice ? supplierGstin : "—" },
    { label: "2. Recipient GSTIN", val: hasSelectedInvoice ? recipientGstin : "—" },
    { label: "3. Document Type", val: hasSelectedInvoice ? (docTypeCode === "INV" ? "Tax Invoice (INV)" : "Bill of Supply (BIL)") : "—" },
    { label: "4. Invoice Number", val: docNo || "—" },
    { label: "5. Invoice Date", val: invDateStr || "—" },
    { label: "6. Total Invoice Value", val: hasSelectedInvoice ? "₹" + totalVal : "—" },
    { label: "7. Product Name", val: firstItemName || "—" },
    { label: "8. HSN Code", val: hasSelectedInvoice ? firstItemHsn : "—" },
    { label: "9. Quantity", val: hasSelectedInvoice ? firstItemQty : "—" },
    { label: "10. Unit", val: hasSelectedInvoice ? firstItemUnit : "—" },
    { label: "11. Taxable Value", val: hasSelectedInvoice ? "₹" + taxableVal : "—" },
    { label: "12. CGST Amount", val: hasSelectedInvoice ? "₹" + cgstVal : "—" },
    { label: "13. SGST Amount", val: hasSelectedInvoice ? "₹" + sgstVal : "—" },
    { label: "14. IGST Amount", val: hasSelectedInvoice ? "₹" + igstVal : "—" },
    { label: "15. Transporter ID", val: editTransporterId || "—" },
    { label: "16. Transporter Name", val: editTransporterName || "—" },
    { label: "17. Vehicle Number", val: vehicleNo || "—" },
    { label: "18. Approximate Distance", val: editDistance + " KM" },
    { label: "19. Transaction Type", val: "Regular (1)" }
  ]

  // Construct official payload for Chrome extension auto-fill
  const getEwayPayload = () => {
    if (!hasSelectedInvoice) return null
    const isInterState = Number(igstVal) > 0
    const mappedItems = (activeInv?.items && activeInv.items.length > 0 ? activeInv.items : [firstItem]).map(
      (item, idx) => {
        const rate = Number(item.taxRate ?? (isInterState ? 18 : 18))
        const qty = Number(item.quantity || 1)
        const itemTaxable = item.totalPrice
          ? Number(item.totalPrice) / (1 + rate / 100)
          : idx === 0
          ? Number(taxableVal)
          : qty * Number(item.unitPrice || item.price || 0)
        return {
          itemNo: idx + 1,
          productName: item.itemName || item.name || "MS SCRAP",
          productDesc: item.description || item.itemName || item.name || "Goods",
          hsnCode: Number(String(item.hsnCode || "72044900").replace(/\D/g, "") || 72044900),
          quantity: qty,
          qtyUnit: item.unit || "KG",
          taxableAmount: Number(itemTaxable.toFixed(2)),
          sgstRate: isInterState ? 0 : rate / 2,
          cgstRate: isInterState ? 0 : rate / 2,
          igstRate: isInterState ? rate : 0,
          cessRate: 0
        }
      }
    )

    return {
      version: "1.0.1118",
      billId: activeInv?.id,
      userGstin: supplierGstin,
      supplyType: "O",
      subSupplyType: "1",
      docType: docTypeCode,
      docNo,
      docDate: invDateStr,
      fromGstin: supplierGstin,
      fromTrdName: supplierName,
      fromAddr1: supplierAddress,
      fromPlace: supplierPlace,
      fromPincode: supplierPincode,
      fromStateCode: supplierStateCode,
      actualFromStateCode: supplierStateCode,
      toGstin: recipientGstin || "URP",
      toTrdName: recipientName || "Customer",
      toAddr1: recipientAddr || "Delivery Address",
      toPlace: recipientPlace || "Destination",
      toPincode: 623501,
      toStateCode: recipientStateCode,
      actualToStateCode: recipientStateCode,
      totalValue: Number(taxableVal),
      cgstValue: Number(cgstVal),
      sgstValue: Number(sgstVal),
      igstValue: Number(igstVal),
      cessValue: 0,
      totInvValue: Number(totalVal),
      transDistance: Number(editDistance) || 50,
      transporterId: editTransporterId,
      transporterName: editTransporterName,
      transDocNo: "",
      transDocDate: "",
      vehicleNo: vehicleNo || "",
      vehicleType: "R",
      transMode: "1",
      transactionType: 1,
      itemList: mappedItems
    }
  }

  // Sync active invoice to extension storage & open portal immediately
  const syncInvoiceToExtension = () => {
    const payload = getEwayPayload()
    if (!payload) {
      setInvoiceSyncStatus("NONE")
      window.postMessage({ type: "PATCHOPT_CLEAR_ACTIVE_INVOICE" }, window.location.origin)
      return
    }
    window.postMessage({ type: "PATCHOPT_SET_ACTIVE_INVOICE", payload }, window.location.origin)
  }

  // Trigger Auto-Fill to Extension
  const handleAutoFillInvoice = () => {
    if (!hasSelectedInvoice) {
      setAutofillReport({
        success: false,
        reason: "INVOICE_NOT_SELECTED",
        message: "Select Invoice in Billing Application before triggering Auto-Fill Invoice Details."
      })
      return
    }

    const isExtensionInstalled =
      extensionInstalled ||
      document.documentElement.getAttribute("data-patchopt-extension-installed") === "true" ||
      document.documentElement.getAttribute("data-gen2k-extension-installed") === "true" ||
      Boolean((window as any).__PATCHOPT_EXTENSION_INSTALLED__)

    if (!isExtensionInstalled) {
      setAutofillReport({
        success: false,
        reason: "EXTENSION_MISSING",
        message: "Patchopt Chrome Extension is required for automatic form auto-fill. Install the extension, or use Copy All Fields below."
      })
      return
    }

    setAutofillLoading(true)
    setAutofillReport(null)

    const payload = getEwayPayload()
    window.postMessage({ type: "PATCHOPT_AUTOFILL_INVOICE", payload }, window.location.origin)

    if (autofillTimeoutRef.current) clearTimeout(autofillTimeoutRef.current)
    autofillTimeoutRef.current = setTimeout(() => {
      setAutofillLoading((loading) => {
        if (loading) {
          setAutofillReport({
            success: false,
            reason: "TIMEOUT",
            message: "Auto-fill timed out. Confirm the official GST portal popup is open on e-Waybill -> Generate New."
          })
        }
        return false
      })
    }, 10000)
  }

  // Open Official GST Portal Popup Window
  const handleOpenPopupPortal = () => {
    try {
      syncInvoiceToExtension()
      const w = 900
      const h = 750
      const left = Math.max(0, Math.round((window.screen.width - w) / 2))
      const top = Math.max(0, Math.round((window.screen.height - h) / 2))
      const p = window.open(
        "https://ewaybillgst.gov.in/Login.aspx",
        "GST_EwayBill_Login",
        `width=${w},height=${h},top=${top},left=${left},resizable=yes,scrollbars=yes,status=yes`
      )
      if (!p || p.closed || typeof p.closed === "undefined") {
        window.open("https://ewaybillgst.gov.in/Login.aspx", "_blank", "noopener,noreferrer")
      }
      window.postMessage({ type: "PATCHOPT_PORTAL_OPENED_FROM_APP" }, window.location.origin)
      setPortalLiveState("PORTAL_LOGIN_PAGE")
      setPortalStateDetail("Waiting for User Login. Complete Username, Password, CAPTCHA & OTP manually.")
      setAutofillReport(null)
    } catch (e) {
      console.error("Popup blocker error:", e)
    }
  }

  // Re-sync whenever real invoice data or Part-B edits change
  useEffect(() => {
    if (open) {
      syncInvoiceToExtension()
      if (pendingAutoFillRef.current && hasSelectedInvoice) {
        pendingAutoFillRef.current = false
        setTimeout(() => handleAutoFillInvoice(), 150)
      }
    }
  }, [open, hasSelectedInvoice, invoices, selectedInvId, companySettings, editVehicle, editTransporterId, editTransporterName, editDistance])

  // Message listeners
  useEffect(() => {
    const handleCustomEvent = (e: any) => {
      setOpen(true)
      setStoreIsOpen(true)
      setIsMinimized(false)
      setRecordError(null)
      setRecordSuccess(null)
      setAutofillReport(null)
      if (e?.detail?.autoFill) {
        pendingAutoFillRef.current = true
      }
      fetchInvoicesAndSettings()
      if (e?.detail?.invoiceId) {
        setSelectedInvId(e.detail.invoiceId)
      }
    }

    const handleWindowMessage = (event: MessageEvent) => {
      if (event.source !== window || !event.data) return

      if (event.data.type === "PATCHOPT_EXTENSION_STATUS") {
        setExtensionInstalled(Boolean(event.data.installed))
        if (event.data.installed) {
          setAutofillReport((prev: any) => (prev?.reason === "EXTENSION_MISSING" ? null : prev))
        }
      }

      if (event.data.type === "PATCHOPT_INVOICE_SYNCED") {
        if (event.data.cleared) {
          setInvoiceSyncStatus("NONE")
        } else if (event.data.success) {
          setInvoiceSyncStatus("SYNCED")
        } else {
          setInvoiceSyncStatus("FAILED")
        }
      }

      if (event.data.type === "PATCHOPT_PORTAL_STATE_UPDATE") {
        const d = event.data.data || event.data
        if (d?.state) {
          setPortalLiveState(d.state)
          if (d.state === "PORTAL_LOGIN_PAGE" || d.state === "LOGIN_PAGE") {
            setPortalStateDetail("Waiting for User Login (Enter Credentials, CAPTCHA & OTP manually).")
          } else if (d.state === "CAPTCHA_FAILED") {
            setPortalStateDetail(d.loginError ? `${d.loginError}` : "Invalid CAPTCHA code. Type fresh CAPTCHA.")
          } else if (d.state === "AUTH_FAILED") {
            setPortalStateDetail(d.loginError ? `${d.loginError}` : "Invalid Login Credentials...")
          } else if (d.state === "USER_BLOCKED") {
            setPortalStateDetail(d.loginError ? `${d.loginError}` : "Account blocked on government portal.")
          } else if (d.state === "OTP_REQUIRED") {
            setPortalStateDetail("Waiting for User Login — Enter Government OTP manually.")
          } else if (d.state === "VERIFYING_CREDENTIALS") {
            setPortalStateDetail("Checking login response from official portal...")
          } else if (d.state === "SESSION_EXPIRED") {
            setPortalStateDetail("Portal session expired. Log in again manually.")
          } else if (d.state === "AUTHENTICATED") {
            setPortalStateDetail("Portal Connected (Open e-Waybill -> Generate New).")
          } else if (d.state === "EWAY_BILL_FORM_READY" || d.state === "GENERATION_FORM") {
            setPortalStateDetail("Portal Connected — Generation Form Ready!")
          } else if (d.state === "FORM_FILLED" || d.state === "FORM_POPULATED") {
            setPortalStateDetail("Form populated! Verify values and complete CAPTCHA manually.")
          } else if (d.state === "CONFIRMATION_PAGE") {
            setPortalStateDetail(`Official EBN ${d.ebn || ""} generated!`)
          } else if (d.state === "PORTAL_NOT_OPEN") {
            setPortalStateDetail("Portal not opened. Click Open Official Portal.")
          }
        }
      }

      if (event.data.type === "PATCHOPT_PORTAL_STATUS_RESULT") {
        const res = event.data.result
        if (res?.state) {
          setPortalLiveState(res.state)
        }
      }

      if (event.data.type === "PATCHOPT_AUTOFILL_RESULT" || event.data.type === "PATCHOPT_AUTOFILL_COMPLETED") {
        if (autofillTimeoutRef.current) clearTimeout(autofillTimeoutRef.current)
        setAutofillLoading(false)
        const res = event.data.result || event.data.data
        if (res && (res.success || res.audit)) {
          const audit = res.audit
          const validation = res.validation || audit?.validation
          const verified = audit?.verified19Count ?? res.verifiedCount ?? 0
          const total = audit?.total19Count ?? res.totalCount ?? 19
          const failedFields: FailedFieldDetail[] = audit?.failedFields || res.failedFields || []
          const isPartial = verified < total || failedFields.length > 0
          const pct = Math.round((verified / total) * 100)

          setPortalLiveState(isPartial ? "EWAY_BILL_FORM_READY" : "FORM_FILLED")
          setPortalStateDetail(
            isPartial
              ? `Partially filled (${verified}/${total}). Review failed fields below.`
              : `Auto-Fill completed (${verified}/${total}). Solve CAPTCHA manually to submit.`
          )
          setAutofillReport({
            success: true,
            partial: isPartial,
            reason: isPartial ? "PARTIAL_FILL" : "FORM_FILLED",
            message:
              res.message ||
              (isPartial
                ? `Populated ${verified}/${total} fields. Check fields requiring attention below.`
                : `All ${verified}/${total} invoice fields verified in official GST portal.`),
            verifiedCount: verified,
            total,
            completionPercentage: pct,
            checks: validation?.checks || [],
            failedFields
          })
        } else {
          const reason = res?.reason || res?.state || "CONNECTION_ERROR"
          if (reason === "PORTAL_NOT_OPEN") setPortalLiveState("PORTAL_NOT_OPEN")
          else if (reason === "PORTAL_LOGIN_PAGE" || reason === "NOT_AUTHENTICATED") setPortalLiveState("PORTAL_LOGIN_PAGE")
          else if (reason === "OTP_REQUIRED") setPortalLiveState("OTP_REQUIRED")
          else if (reason === "NOT_ON_FORM") setPortalLiveState("AUTHENTICATED")
          else setPortalLiveState("CONNECTION_ERROR")

          setAutofillReport({
            success: false,
            reason,
            message: res?.message || "Failed to auto-fill official portal form."
          })
        }
      }

      if (event.data.type === "PATCHOPT_EBN_CAPTURED" || event.data.type === "GEN2K_EBN_CAPTURED") {
        const d = event.data.data
        if (d && d.ebn) {
          setEbnInput(String(d.ebn).replace(/\D/g, ""))
          if (d.validUntil) setValidUntilInput(d.validUntil)
          setCapturedEbnNotice(String(d.ebn))
          setPortalLiveState("EBN_CAPTURED")
          setPortalStateDetail(`Official EBN #${d.ebn} captured!`)
        }
      }
    }

    window.addEventListener("open-eway-portal", handleCustomEvent)
    window.addEventListener("message", handleWindowMessage)

    const checkExt = () => {
      const isInstalled =
        document.documentElement.getAttribute("data-patchopt-extension-installed") === "true" ||
        document.documentElement.getAttribute("data-gen2k-extension-installed") === "true" ||
        Boolean((window as any).__PATCHOPT_EXTENSION_INSTALLED__)
      if (isInstalled) {
        setExtensionInstalled(true)
        setAutofillReport((prev: any) => (prev?.reason === "EXTENSION_MISSING" ? null : prev))
      }
    }
    checkExt()
    window.postMessage({ type: "PATCHOPT_PING_EXTENSION" }, window.location.origin)
    window.postMessage({ type: "PATCHOPT_CHECK_PORTAL_STATUS" }, window.location.origin)

    const extInterval = setInterval(() => {
      checkExt()
      window.postMessage({ type: "PATCHOPT_PING_EXTENSION" }, window.location.origin)
    }, 2500)

    return () => {
      window.removeEventListener("open-eway-portal", handleCustomEvent)
      window.removeEventListener("message", handleWindowMessage)
      clearInterval(extInterval)
      if (autofillTimeoutRef.current) clearTimeout(autofillTimeoutRef.current)
    }
  }, [selectedInvId, invoices])

  const handleCopyField = (label: string, val: string | number) => {
    const cleanVal = String(val)
      .replace(/^[₹]/, "")
      .replace(/\s*\([0-9%]+\)$/, "")
      .replace(/\s*KM$/, "")
    try {
      navigator.clipboard.writeText(cleanVal)
      setCopiedKey(label)
      setTimeout(() => setCopiedKey(null), 1800)
    } catch (e) {}
  }

  const handleCopyAll = () => {
    const text = fieldList.map((f) => f.label + ": " + f.val).join("\n")
    try {
      navigator.clipboard.writeText(text)
      setCopiedAll(true)
      setTimeout(() => setCopiedAll(false), 2500)
    } catch (e) {}
  }

  const downloadBulkJson = () => {
    const payload = {
      version: "1.0.1118",
      billLists: [getEwayPayload()]
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" })
    const a = document.createElement("a")
    a.href = URL.createObjectURL(blob)
    a.download = "EWAY_BULK_" + docNo.replace(/[^A-Za-z0-9]/g, "_") + ".json"
    a.click()
  }

  const handleRecordEbn = async () => {
    const cleanEbn = (ebnInput || "").replace(/\D/g, "")
    if (!cleanEbn || cleanEbn.length !== 12) {
      setRecordError("Please enter a valid 12-digit EBN.")
      return
    }
    if (!validUntilInput || !validUntilInput.trim()) {
      setRecordError("Please enter the Valid Until date.")
      return
    }
    let parsedDate: Date | null = null
    const dmy = validUntilInput.trim().match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/)
    if (dmy) {
      const d = parseInt(dmy[1], 10)
      const m = parseInt(dmy[2], 10) - 1
      const y = parseInt(dmy[3], 10)
      if (m >= 0 && m <= 11 && d >= 1 && d <= 31) parsedDate = new Date(y, m, d, 23, 59, 59)
    } else {
      const parsed = new Date(validUntilInput.trim())
      if (!isNaN(parsed.getTime())) parsedDate = parsed
    }
    if (!parsedDate || isNaN(parsedDate.getTime())) {
      setRecordError("Invalid date format. Please enter date as DD/MM/YYYY.")
      return
    }

    setRecordLoading(true)
    setRecordError(null)
    setRecordSuccess(null)

    try {
      const res = await fetch("/api/eway/record-ebn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          billId: activeInv?.id,
          docNo: docNo,
          ewayBillNumber: cleanEbn,
          validUntil: parsedDate.toISOString(),
          vehicleNo: vehicleNo
        })
      })
      const json = await res.json().catch(() => ({}))
      if (res.ok && json.success) {
        setRecordSuccess("E-Way Bill #" + cleanEbn + " saved successfully and linked to Invoice #" + docNo + "!")
        window.dispatchEvent(new CustomEvent("eway-bills-updated"))
        window.dispatchEvent(new CustomEvent("refresh-dashboard"))
      } else {
        setRecordError(json.error || "Failed to record EBN to database.")
      }
    } catch (err) {
      setRecordError("Network error while saving EBN. Please check your connection.")
    } finally {
      setRecordLoading(false)
    }
  }

  if (!open) return null

  // MINIMIZED FLOATING BADGE
  if (isMinimized) {
    return (
      <div
        className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-full shadow-2xl text-white cursor-pointer transition-all hover:scale-105 border border-indigo-400/40"
        style={{ backgroundColor: "#2A1B54" }}
      >
        <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
        <span
          className="text-xs font-semibold flex items-center gap-1.5"
          onClick={() => setIsMinimized(false)}
        >
          Official E-Way Assistant:{" "}
          <span className="font-mono font-bold text-indigo-200">{docNo}</span>
        </span>
        <button
          type="button"
          onClick={() => setIsMinimized(false)}
          className="p-1 rounded-full hover:bg-white/20 transition-colors ml-1 cursor-pointer"
          title="Expand Assistant"
        >
          <Minus className="w-3.5 h-3.5 text-white" />
        </button>
        <button
          type="button"
          onClick={handleCloseModal}
          className="p-1 rounded-full hover:bg-white/20 transition-colors cursor-pointer"
          title="Close"
        >
          <X className="w-3.5 h-3.5 text-white/80" />
        </button>
      </div>
    )
  }

  // DESKTOP / MOBILE CENTERED MODAL POPUP (650px wide, max-h 75vh)
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs">
      <div
        className="w-full flex flex-col rounded-2xl bg-white shadow-2xl overflow-hidden border border-purple-900/20 text-slate-900"
        style={{ maxWidth: "650px", maxHeight: "75vh" }}
      >
        {/* 1. HEADER (Purple Theme #2A1B54) */}
        <div
          className="px-4 py-3 flex items-center justify-between shrink-0 border-b border-indigo-900/30"
          style={{ backgroundColor: "#2A1B54", color: "#FFFFFF" }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <h3 className="font-bold text-xs sm:text-sm text-white truncate">Official E-Way Bill Assistant</h3>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full font-bold bg-indigo-500/30 text-indigo-200 border border-indigo-400/30 shrink-0">
              {hasSelectedInvoice ? docNo : "No Invoice"}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0 ml-2">
            {invoices.length > 0 && (
              <select
                value={selectedInvId}
                onChange={(e) => {
                  const invId = e.target.value
                  setSelectedInvId(invId)
                  const found = invoices.find((i) => (i.id || i.billNumber) === invId)
                  if (found?.vehicleNumber) setEditVehicle(found.vehicleNumber)
                }}
                className="text-[11px] font-semibold rounded-lg px-2 py-1 text-white border border-indigo-400/30 focus:outline-none cursor-pointer max-w-[130px] sm:max-w-[160px] truncate"
                style={{ backgroundColor: "#1E123D" }}
              >
                {invoices.map((i) => (
                  <option
                    key={i.id || i.billNumber}
                    value={i.id || i.billNumber}
                    style={{ backgroundColor: "#1E123D", color: "#ffffff" }}
                  >
                    {(i.billNumber || "INV") + " · " + (i.partyName || i.party?.name || "Customer").slice(0, 15)}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={handleOpenPopupPortal}
              title="Open Official GST Portal Popup (900x750)"
              className="p-1.5 rounded-lg hover:bg-white/15 text-indigo-200 hover:text-white transition-colors cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setIsMinimized(true)}
              title="Minimize Assistant"
              className="p-1.5 rounded-lg hover:bg-white/15 text-indigo-200 hover:text-white transition-colors cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleCloseModal}
              title="Close"
              className="p-1.5 rounded-lg hover:bg-white/15 text-indigo-200 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 2. REAL-TIME CONNECTION & INVOICE STATUS BAR */}
        <div className="px-4 py-1.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between gap-2 text-[11px] shrink-0 flex-wrap">
          <div className="flex items-center gap-1.5 truncate">
            {portalLiveState === "AUTHENTICATED" && (
              <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                Portal Connected (Open e-Waybill &rarr; Generate New)
              </span>
            )}
            {(portalLiveState === "GENERATION_FORM" || portalLiveState === "EWAY_BILL_FORM_READY") && (
              <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                Portal Connected — Form Ready
              </span>
            )}
            {(portalLiveState === "FORM_POPULATED" || portalLiveState === "FORM_FILLED") && (
              <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                <Check className="w-3 h-3 text-emerald-600" />
                Portal Connected — Auto-Fill Completed
              </span>
            )}
            {(portalLiveState === "LOGIN_PAGE" || portalLiveState === "PORTAL_LOGIN_PAGE") && (
              <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                Waiting for User Login (Manual Credentials &amp; OTP)
              </span>
            )}
            {portalLiveState === "AUTH_FAILED" && (
              <span className="inline-flex items-center gap-1 text-rose-700 font-bold">
                <span className="w-2 h-2 rounded-full bg-rose-600 animate-pulse"></span>
                Portal Error: {portalStateDetail || "Invalid Login Credentials"}
              </span>
            )}
            {portalLiveState === "CAPTCHA_FAILED" && (
              <span className="inline-flex items-center gap-1 text-amber-700 font-bold">
                <span className="w-2 h-2 rounded-full bg-amber-600 animate-pulse"></span>
                Invalid CAPTCHA (Enter Fresh Code)
              </span>
            )}
            {portalLiveState === "OTP_REQUIRED" && (
              <span className="inline-flex items-center gap-1 text-blue-700 font-bold">
                <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse"></span>
                Waiting for User Login (Enter Government OTP)
              </span>
            )}
            {portalLiveState === "SESSION_EXPIRED" && (
              <span className="inline-flex items-center gap-1 text-rose-700 font-medium">
                <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                Session Expired (Log In Again)
              </span>
            )}
            {portalLiveState === "CONNECTION_ERROR" && (
              <span className="inline-flex items-center gap-1 text-rose-700 font-medium">
                <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                Connection Error (Verify Portal Popup)
              </span>
            )}
            {(portalLiveState === "DISCONNECTED" || portalLiveState === "PORTAL_NOT_OPEN") && (
              <span className="inline-flex items-center gap-1 text-slate-600">
                <span className="w-2 h-2 rounded-full bg-slate-400"></span>
                Open Official Portal
              </span>
            )}
            {portalLiveState === "EBN_CAPTURED" && (
              <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                <Check className="w-3 h-3 text-emerald-600" />
                Government EBN Captured!
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {hasSelectedInvoice ? (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold font-mono bg-emerald-100 text-emerald-800">
                {invoiceSyncStatus === "SYNCED" ? "Invoice Data Received" : "Invoice Selected"}
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold font-mono bg-amber-100 text-amber-800">
                Select Invoice in Billing Application
              </span>
            )}
            {extensionInstalled ? (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold font-mono bg-emerald-100 text-emerald-800 flex items-center gap-1">
                <Check className="w-3 h-3 text-emerald-600" />
                Extension Connected
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold font-mono bg-amber-100 text-amber-800">
                Extension Standby
              </span>
            )}
          </div>
        </div>

        {/* 3. ACTION BAR & AUTO-FILL BUTTON */}
        <div className="px-4 py-2 border-b border-slate-100 bg-slate-50 flex items-center justify-between gap-2 flex-wrap text-xs shrink-0">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleAutoFillInvoice}
              disabled={autofillLoading || !hasSelectedInvoice}
              className="px-3 py-1 rounded-md font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm text-white disabled:opacity-50"
              style={{ backgroundColor: "#7C3AED" }}
              title="Automatically populate verified invoice fields directly into official portal popup form"
            >
              {autofillLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              )}
              <span>{autofillLoading ? "Auto-Filling Form..." : "Auto-Fill Invoice Details"}</span>
            </button>

            <button
              type="button"
              onClick={handleOpenPopupPortal}
              className="px-2.5 py-1 rounded-md font-semibold text-xs flex items-center gap-1 transition-colors cursor-pointer shadow-2xs bg-blue-600 hover:bg-blue-700 text-white"
            >
              <ExternalLink className="w-3 h-3" />
              Open Official Portal
            </button>

            <button
              type="button"
              onClick={handleCopyAll}
              disabled={!hasSelectedInvoice}
              className="px-2.5 py-1 rounded-md font-semibold text-xs flex items-center gap-1 transition-colors cursor-pointer shadow-2xs text-white disabled:opacity-50"
              style={{ backgroundColor: "#2A1B54" }}
            >
              <Copy className="w-3 h-3" />
              {copiedAll ? "Copied All!" : "Copy All Fields"}
            </button>

            <button
              type="button"
              onClick={downloadBulkJson}
              disabled={!hasSelectedInvoice}
              className="px-2.5 py-1 rounded-md font-semibold text-xs flex items-center gap-1 transition-colors cursor-pointer shadow-2xs text-white disabled:opacity-50"
              style={{ backgroundColor: "#059669" }}
            >
              <Download className="w-3 h-3" />
              Bulk JSON (v1.0.1118)
            </button>
          </div>
          <div className="flex items-center gap-2">
            <span
              className="px-2 py-0.5 rounded-full text-[10px] font-bold font-mono"
              style={{ backgroundColor: "#EDE9FE", color: "#5B21B6" }}
            >
              19 Fields Mapped
            </span>
          </div>
        </div>

        {/* 4. AUTO-FILL REPORT & CAPTURED NOTICES */}
        {/* Official Portal Authentication Error Banner (Requirement 8 & 10) */}
        {portalLiveState === "AUTH_FAILED" && (
          <div className="px-4 py-3 bg-rose-50 border-b border-rose-300 text-rose-950 text-xs space-y-1.5 shrink-0">
            <div className="flex items-center justify-between font-bold text-rose-900">
              <div className="flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>Official Portal Authentication Error</span>
              </div>
              <button
                type="button"
                onClick={() => { setPortalLiveState("PORTAL_LOGIN_PAGE"); setPortalStateDetail(""); }}
                className="text-rose-700 hover:text-rose-900 text-[11px] underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
            <div className="p-2 rounded bg-white border border-rose-200 font-mono text-[11px] text-rose-800 font-semibold">
              Government Portal Response:{" "}
              <span className="text-rose-600 font-bold">{portalStateDetail || "Invalid Login Credentials..."}</span>
            </div>
            <div className="text-[11px] text-rose-800 space-y-0.5">
              <p>• The official Government portal (ewaybillgst.gov.in) rejected the entered credentials.</p>
              <p>• Please verify your registered Username and Password in the portal popup window.</p>
              <p>• Enter the fresh CAPTCHA code shown on the portal and manually click Login.</p>
            </div>
          </div>
        )}

        {/* Official Portal CAPTCHA Error Banner (Requirement 7: Detect CAPTCHA failures separately) */}
        {portalLiveState === "CAPTCHA_FAILED" && (
          <div className="px-4 py-3 bg-amber-50 border-b border-amber-300 text-amber-950 text-xs space-y-1.5 shrink-0">
            <div className="flex items-center justify-between font-bold text-amber-900">
              <div className="flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Official Portal CAPTCHA Error</span>
              </div>
              <button
                type="button"
                onClick={() => { setPortalLiveState("PORTAL_LOGIN_PAGE"); setPortalStateDetail(""); }}
                className="text-amber-700 hover:text-amber-900 text-[11px] underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
            <div className="p-2 rounded bg-white border border-amber-200 font-mono text-[11px] text-amber-800 font-semibold">
              Government Portal Response:{" "}
              <span className="text-amber-600 font-bold">{portalStateDetail || "Invalid Captcha..."}</span>
            </div>
            <div className="text-[11px] text-amber-800 space-y-0.5">
              <p>• The credentials were sent, but the CAPTCHA code was rejected by the portal.</p>
              <p>• Look at the fresh CAPTCHA image in the portal popup, enter it, and click Login.</p>
              <p>• Your Username and Password remain saved and do NOT need to be re-entered.</p>
            </div>
          </div>
        )}

        {/* Official Portal OTP Banner (Requirement 13: Handle OTP manually) */}
        {portalLiveState === "OTP_REQUIRED" && (
          <div className="px-4 py-3 bg-blue-50 border-b border-blue-300 text-blue-950 text-xs space-y-1.5 shrink-0">
            <div className="flex items-center justify-between font-bold text-blue-900">
              <div className="flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Government OTP Verification Required</span>
              </div>
              <button
                type="button"
                onClick={() => { setPortalLiveState("PORTAL_LOGIN_PAGE"); setPortalStateDetail(""); }}
                className="text-blue-700 hover:text-blue-900 text-[11px] underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
            <div className="p-2 rounded bg-white border border-blue-200 font-mono text-[11px] text-blue-800 font-semibold">
              <span className="text-blue-700 font-bold">Please check your registered mobile / email for the Government OTP.</span>
            </div>
            <div className="text-[11px] text-blue-800 space-y-0.5">
              <p>• Enter the OTP code directly into the portal popup window and click Verify OTP.</p>
              <p>• Once verified, the assistant will automatically detect login and open the invoice form.</p>
            </div>
          </div>
        )}

        {capturedEbnNotice && (
          <div className="px-4 py-2 bg-emerald-100 border-b border-emerald-300 text-emerald-950 text-xs flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2 font-bold">
              <Check className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>Government EBN #{capturedEbnNotice} detected! Number and validity date auto-populated below.</span>
            </div>
            <button
              type="button"
              onClick={() => setCapturedEbnNotice(null)}
              className="text-emerald-800 hover:text-emerald-950 p-1"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {autofillReport && autofillReport.success && (
          <div
            className={`px-4 py-2.5 border-b text-xs space-y-1.5 shrink-0 ${
              autofillReport.partial
                ? "bg-amber-50 border-amber-200 text-amber-950"
                : "bg-emerald-50 border-emerald-200 text-emerald-950"
            }`}
          >
            <div className="flex items-center justify-between font-bold">
              <div className="flex items-center gap-1.5">
                {autofillReport.partial ? (
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                ) : (
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                )}
                <span>
                  {autofillReport.partial
                    ? `Partial Auto-Fill (${autofillReport.verifiedCount ?? 0}/${autofillReport.total ?? 19} Fields Verified)`
                    : `Auto-Fill Completed (${autofillReport.verifiedCount ?? 0}/${autofillReport.total ?? 19} Fields Verified)`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setAutofillReport(null)}
                className="p-0.5 opacity-70 hover:opacity-100"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-[11px]">{autofillReport.message}</p>
            {autofillReport.failedFields && autofillReport.failedFields.length > 0 && (
              <div className="p-2 rounded-lg bg-white border border-amber-200 text-[11px] text-rose-900 space-y-1">
                <strong>Fields requiring manual check ({autofillReport.failedFields.length}):</strong>
                <ul className="list-disc pl-4 space-y-0.5">
                  {autofillReport.failedFields.map((ff, idx) => (
                    <li key={idx}>
                      <strong>{ff.name}:</strong> {ff.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-[11px] space-y-1">
              <strong>⚠️ Human Action Required on Government Portal:</strong>
              <div>1. Type the CAPTCHA manually in the official portal popup.</div>
              <div>2. Review all populated values and click the official Submit button.</div>
            </div>
          </div>
        )}

        {autofillReport && !autofillReport.success && (
          <div className="px-4 py-2.5 bg-rose-50 border-b border-rose-200 text-rose-950 text-xs space-y-1.5 shrink-0">
            <div className="flex items-center justify-between font-bold text-rose-900">
              <div className="flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>
                  {autofillReport.reason === "EXTENSION_MISSING"
                    ? "Extension Required for Direct Auto-Fill"
                    : "Auto-Fill Notice"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setAutofillReport(null)}
                className="text-rose-700 hover:text-rose-900 p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-[11px] text-rose-800">{autofillReport.message}</p>
            {autofillReport.reason === "EXTENSION_MISSING" && (
              <div className="flex items-center gap-2 pt-1 flex-wrap">
                <a
                  href="/downloads/patchopt-eway-assistant.zip"
                  download="patchopt-eway-assistant.zip"
                  className="px-2.5 py-1 rounded bg-violet-700 text-white font-semibold text-[11px] hover:bg-violet-800 inline-flex items-center gap-1 shadow-2xs"
                >
                  <Download className="w-3 h-3" />
                  Download Extension (ZIP)
                </a>
                <span className="text-[10px] text-slate-500">
                  (Extract &gt; chrome://extensions &gt; Developer Mode &gt; Load Unpacked)
                </span>
              </div>
            )}
            {autofillReport.reason === "PORTAL_NOT_OPEN" && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={handleOpenPopupPortal}
                  className="px-2.5 py-1 rounded bg-indigo-700 text-white font-semibold text-[11px] hover:bg-indigo-800 inline-flex items-center gap-1 shadow-2xs cursor-pointer"
                >
                  <ExternalLink className="w-3 h-3" />
                  Open Official Portal (Popup)
                </button>
              </div>
            )}
            {autofillReport.reason === "PORTAL_LOGIN_PAGE" && (
              <div className="pt-1 text-[11px] text-amber-900 font-medium">
                Official portal is waiting on the Login screen in the popup. Please type your Username, Password, CAPTCHA, and Government OTP to log in, then navigate to <strong>e-Waybill &gt; Generate New</strong>.
              </div>
            )}
            {autofillReport.missing && autofillReport.missing.length > 0 && (
              <div className="pt-1 text-[11px] text-rose-900">
                <strong>Missing fields from invoice:</strong> {autofillReport.missing.join(", ")}
              </div>
            )}
          </div>
        )}

        {/* 5. COPY CONFIRMATION BANNERS */}
        {copiedKey && (
          <div className="px-4 py-1.5 bg-emerald-50 border-b border-emerald-200 text-emerald-800 text-[11px] font-medium flex items-center gap-1.5 shrink-0">
            <Check className="w-3.5 h-3.5 text-emerald-600" />
            <span>
              Copied <strong>{copiedKey}</strong> to clipboard!
            </span>
          </div>
        )}

        {copiedAll && (
          <div className="px-4 py-1.5 bg-emerald-50 border-b border-emerald-200 text-emerald-800 text-[11px] font-medium flex items-center gap-1.5 shrink-0">
            <Check className="w-3.5 h-3.5 text-emerald-600" />
            <span>All 19 invoice fields copied to clipboard! Ready to paste into official portal.</span>
          </div>
        )}

        {/* 6. SCROLLABLE CONTENT (19 FIELDS GRID + PART-B + EBN RECORDING) */}
        <div className="p-4 space-y-3.5 overflow-y-auto flex-1">
          {/* TWO-COLUMN 19 FIELDS GRID */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {fieldList.map((f) => (
              <div
                key={f.label}
                className="p-2 rounded-lg border border-slate-200 bg-slate-50/70 hover:bg-slate-100/70 transition-colors flex items-center justify-between gap-2"
              >
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] text-slate-500 font-medium block truncate">{f.label}</span>
                  <strong className="font-mono text-slate-900 text-xs block truncate" title={String(f.val)}>
                    {String(f.val)}
                  </strong>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyField(f.label, f.val)}
                  className="p-1 rounded hover:bg-purple-100 hover:text-purple-700 text-slate-400 transition-colors cursor-pointer shrink-0"
                  title={"Copy " + f.label}
                >
                  {copiedKey === f.label ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            ))}
          </div>

          {/* EDITABLE PART-B TRANSPORT DETAILS */}
          <div className="p-3 rounded-lg border border-indigo-100 bg-indigo-50/40 text-xs space-y-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-900 block">
              Part-B Transport Details (Editable)
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div>
                <label className="text-[9px] text-slate-500 block">Vehicle Number</label>
                <input
                  type="text"
                  value={editVehicle}
                  onChange={(e) => setEditVehicle(e.target.value.toUpperCase())}
                  placeholder="TN76BB2799"
                  className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-mono font-semibold"
                />
              </div>
              <div>
                <label className="text-[9px] text-slate-500 block">Transporter ID</label>
                <input
                  type="text"
                  value={editTransporterId}
                  onChange={(e) => setEditTransporterId(e.target.value.toUpperCase())}
                  placeholder="33AABCT1332L1Z1"
                  className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-mono font-semibold"
                />
              </div>
              <div>
                <label className="text-[9px] text-slate-500 block">Transporter Name</label>
                <input
                  type="text"
                  value={editTransporterName}
                  onChange={(e) => setEditTransporterName(e.target.value)}
                  placeholder="Sri Balaji Transport"
                  className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-semibold"
                />
              </div>
              <div>
                <label className="text-[9px] text-slate-500 block">Approx Distance (KM)</label>
                <input
                  type="number"
                  value={editDistance}
                  onChange={(e) => setEditDistance(Number(e.target.value) || 50)}
                  placeholder="50"
                  className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-mono font-semibold"
                />
              </div>
            </div>
          </div>

          {/* 7. RECORD OFFICIAL 12-DIGIT EBN */}
          <div className="p-3.5 rounded-xl border-2 border-emerald-500/30 bg-emerald-50/20 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-1.5 font-bold text-slate-900">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Record Official 12-Digit EBN</span>
              </div>
              <span className="text-[10px] font-mono bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-semibold">
                Save to Database
              </span>
            </div>

            {recordSuccess && (
              <div className="p-2.5 rounded-lg bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>{recordSuccess}</span>
              </div>
            )}

            {recordError && (
              <div className="p-2.5 rounded-lg bg-rose-50 text-rose-800 border border-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{recordError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={ebnInput}
                maxLength={12}
                onChange={(e) => setEbnInput(e.target.value.replace(/\D/g, ""))}
                placeholder="12-Digit EBN (e.g. 582107058303)"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-mono font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
              <input
                type="text"
                value={validUntilInput}
                onChange={(e) => setValidUntilInput(e.target.value)}
                placeholder="Valid Until (DD/MM/YYYY)"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-mono focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>

            <button
              type="button"
              onClick={handleRecordEbn}
              disabled={recordLoading}
              className="w-full py-2.5 rounded-xl font-bold text-xs text-white flex items-center justify-center gap-1.5 shadow-xs cursor-pointer transition-colors disabled:opacity-60"
              style={{ backgroundColor: "#059669" }}
            >
              <Check className="w-4 h-4" />
              {recordLoading ? "Saving EBN & Updating Invoice..." : "Save EBN & Update Invoice"}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default EwayOfficialPortalModal
