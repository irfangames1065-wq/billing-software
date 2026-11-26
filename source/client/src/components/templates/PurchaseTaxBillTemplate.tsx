import React from "react"
import { getFileUrl } from "@/lib/utils"
import { usePageStore } from "@/stores/page"

export interface PurchaseTaxBillTemplateProps {
  id?: string | number
  bill?: any
  business?: any
  config?: any
  documentType?: string
  documentNo?: string
  billNumber?: string
  billClass?: string
  date?: string
  title?: string
  party?: any
  partyName?: string
  partyNameTamil?: string
  phone?: string
  partyPhone?: string
  address?: string
  partyAddress?: string
  partyAddressTamil?: string
  partyGstin?: string
  gstin?: string
  vehicleNo?: string
  vehicleNumber?: string
  ewayBillNo?: string
  ewayBillNumber?: string
  items?: Array<any>
  lineItems?: Array<any>
  subTotal?: number
  totalTax?: number
  taxDetails?: Array<any>
  taxMode?: string
  grandTotal?: number
  totalAmount?: number
  roundOffAmount?: number
  roundOff?: number
  amountPaid?: number
  paidAmount?: number
  balanceDue?: number
  balance?: number
  showFooterMessage?: boolean
  footerMessageEnglish?: string | null
  footerMessageTamil?: string | null
  settings?: any
  paymentTerms?: string
  terms?: string
  termsAndConditions?: string
  termsOfDelivery?: string
  showTerms?: boolean
  notes?: string
  remarks?: string
  amountInWords?: string
  hideBankDetails?: boolean
  hideSignature?: boolean
  englishModeOverride?: boolean
  isEdit?: boolean
  createdAt?: string | Date
  created_at?: string | Date
}

function formatCurrency(val: number | string | undefined | null): string {
  const num = Number(val) || 0
  return `₹ ${num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

function numberToWords(amount: number): string {
  const units = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"]
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"]
  if (amount === 0) return "Zero"
  const num = Math.floor(amount)
  function convert(n: number): string {
    if (n === 0) return ""
    else if (n < 20) return units[n]
    else if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 !== 0 ? " " + units[n % 10] : "")
    else if (n < 1000) return units[Math.floor(n / 100)] + " Hundred" + (n % 100 !== 0 ? " " + convert(n % 100) : "")
    else if (n < 100000) return convert(Math.floor(n / 1000)) + " Thousand" + (n % 1000 !== 0 ? " " + convert(n % 1000) : "")
    else if (n < 10000000) return convert(Math.floor(n / 100000)) + " Lakh" + (n % 100000 !== 0 ? " " + convert(n % 100000) : "")
    else return convert(Math.floor(n / 10000000)) + " Crore" + (n % 10000000 !== 0 ? " " + convert(n % 10000000) : "")
  }
  let words = ""
  let rem = num
  if (Math.floor(rem / 10000000) > 0) { words += convert(Math.floor(rem / 10000000)) + " Crore "; rem %= 10000000; }
  if (Math.floor(rem / 100000) > 0) { words += convert(Math.floor(rem / 100000)) + " Lakh "; rem %= 100000; }
  if (Math.floor(rem / 1000) > 0) { words += convert(Math.floor(rem / 1000)) + " Thousand "; rem %= 1000; }
  if (rem > 0) { words += convert(rem); }
  return words.trim()
}

const unitsTamil = ["", "ஒன்று", "இரண்டு", "மூன்று", "நான்கு", "ஐந்து", "ஆறு", "ஏழு", "எட்டு", "ஒன்பது"]
const teensTamil = ["பத்து", "பதினொன்று", "பனிரண்டு", "பதின்மூன்று", "பதினான்கு", "பதினைந்து", "பதினாறு", "பதினேழு", "பத்தெட்டு", "பத்தொன்பது"]
const tensTamil = ["", "", "இருபது", "முப்பது", "நாற்பது", "ஐம்பது", "அறுபது", "எழுபது", "எண்பது", "தொண்ணூறு"]
const hundredsTamil = ["நூறு", "இருநூறு", "முந்நூறு", "நாநூறு", "ஐநூறு", "ஆறுநூறு", "எழுநூறு", "எண்ணூறு", "தொள்ளாயிரம்"]

function sub100Tamil(n: number): string {
  if (n < 10) return unitsTamil[n]
  if (n < 20) return teensTamil[n - 10]
  const t = tensTamil[Math.floor(n / 10)]
  const u = unitsTamil[n % 10]
  return u ? `${t} ${u}` : t
}

function sub1000Tamil(n: number): string {
  const parts: string[] = []
  const h = Math.floor(n / 100)
  const rem = n % 100
  if (h > 0) parts.push(hundredsTamil[h - 1])
  if (rem > 0) parts.push(sub100Tamil(rem))
  return parts.join(" ")
}

function numberToWordsTamil(amount: number): string {
  const val = Number(amount) || 0
  const isNeg = val < 0
  const abs = Math.abs(val)
  const intPart = Math.floor(abs)
  const fracPart = Math.round((abs - intPart) * 100)
  if (intPart === 0 && fracPart === 0) return "பூஜ்யம் ரூபாய் மட்டும்"
  const parts: string[] = []
  const crores = Math.floor(intPart / 10000000)
  const lakhs = Math.floor((intPart % 10000000) / 100000)
  const thousands = Math.floor((intPart % 100000) / 1000)
  const remainder = intPart % 1000
  const prefix = (v: number) => (v === 1 ? "ஒரு" : sub1000Tamil(v))
  if (crores > 0) parts.push(`${prefix(crores)} கோடி`)
  if (lakhs > 0) parts.push(`${prefix(lakhs)} இலட்சம்`)
  if (thousands > 0) parts.push(thousands === 1 ? "ஆயிரம்" : `${sub1000Tamil(thousands)} ஆயிரம்`)
  if (remainder > 0) parts.push(sub1000Tamil(remainder))
  let text = parts.length > 0 ? `${parts.join(" ")} ரூபாய்` : ""
  if (fracPart > 0) {
    text = `${text ? text + " மற்றும் " : ""}${sub100Tamil(fracPart)} பைசா`
  }
  text = `${text} மட்டும்`
  return isNeg ? `கழித்தல் ${text}` : text
}

export const PurchaseTaxBillTemplate = React.forwardRef<HTMLDivElement, PurchaseTaxBillTemplateProps>((props, ref) => {
  const storeEnglishMode = usePageStore(state => state.englishMode)
  const englishMode = props.englishModeOverride ?? storeEnglishMode
  const settings = props.settings
  const primaryColor = props.config?.primaryColor || "#8b5cf6"

  const rawItems = [...(props.bill?.items || props.bill?.lineItems || props.lineItems || props.items || [])].sort((a: any, b: any) => {
    const oa = a.displayOrder ?? a.sortOrder ?? a.display_order ?? a.sort_order
    const ob = b.displayOrder ?? b.sortOrder ?? b.display_order ?? b.sort_order
    return oa !== undefined && ob !== undefined && oa !== null && ob !== null ? Number(oa) - Number(ob) : 0
  })

  const lineItems = rawItems.map((item: any, idx: number) => {
    const qty = Number(item.quantity || 0)
    const rate = Number(item.unitPrice ?? item.rate ?? 0)
    const total = Number(item.totalPrice ?? item.total ?? item.amount ?? qty * rate)
    return {
      ...item,
      id: item.id || idx + 1,
      itemName: (!englishMode && (item.itemNameTamil || item.nameTamil)) ? (item.itemNameTamil || item.nameTamil) : (item.itemName || item.name || ""),
      secondaryName: (!englishMode && item.name && item.name !== item.itemName) ? item.name : (englishMode && (item.itemNameTamil || item.nameTamil) ? (item.itemNameTamil || item.nameTamil) : undefined),
      hsnCode: item.hsnCode || item.hsn_code || item.hsnSac || "",
      quantity: qty,
      unit: item.unit || item.uom || "KG",
      rate,
      taxRate: Number(item.taxRate || 0),
      total,
    }
  })

  const taxDetails = props.bill?.taxDetails || props.taxDetails || []
  const isIgst = taxDetails.some((t: any) => t.taxType === "IGST") || props.taxMode === "igst"
  const totalCGST = taxDetails.filter((t: any) => t.taxType === "CGST").reduce((sum: number, t: any) => sum + Number(t.taxAmount || 0), 0)
  const totalSGST = taxDetails.filter((t: any) => t.taxType === "SGST").reduce((sum: number, t: any) => sum + Number(t.taxAmount || 0), 0)
  const totalIGST = taxDetails.filter((t: any) => t.taxType === "IGST").reduce((sum: number, t: any) => sum + Number(t.taxAmount || 0), 0)
  const totalTax = Number(props.bill?.totals?.totalTax ?? props.totalTax ?? (totalCGST + totalSGST + totalIGST))

  const subTotal = Number(props.bill?.totals?.subTotal ?? props.subTotal ?? lineItems.reduce((s: number, i: any) => s + Number(i.quantity || 0) * Number(i.rate || 0), 0))
  const roundOff = Number(props.bill?.totals?.roundOff ?? props.roundOffAmount ?? props.roundOff ?? 0)
  let grandTotal = Number(props.bill?.totals?.grandTotal ?? props.grandTotal ?? props.totalAmount ?? (subTotal + totalTax + roundOff))
  if (roundOff !== 0 && Math.abs(grandTotal - (subTotal + totalTax)) < 0.001) {
    grandTotal = Number((grandTotal + roundOff).toFixed(2))
  }
  const roundedGrandTotal = Math.round(grandTotal)

  const paidAmount = Number(props.bill?.totals?.paidAmount ?? props.amountPaid ?? props.paidAmount ?? 0)
  const balance = Number(props.bill?.totals?.balance ?? props.balanceDue ?? props.balance ?? Math.max(0, roundedGrandTotal - paidAmount))

  const amountInWords = props.bill?.amountInWords || props.amountInWords || (
    englishMode 
      ? `${numberToWords(roundedGrandTotal)} Rupees only` 
      : numberToWordsTamil(roundedGrandTotal)
  )

  const notes = typeof (props.bill?.notes ?? props.notes ?? props.bill?.remarks ?? props.remarks) === "string" 
    ? (props.bill?.notes ?? props.notes ?? props.bill?.remarks ?? props.remarks).trim() 
    : ""

  const showTerms = Boolean(props.bill?.showTerms ?? props.showTerms)
  const rawTerms = props.bill?.termsOfDelivery ?? props.termsOfDelivery ?? props.bill?.terms ?? props.terms ?? props.bill?.termsAndConditions ?? props.termsAndConditions
  const terms = (typeof rawTerms === "string" && rawTerms.trim() ? rawTerms.trim() : showTerms ? (settings?.print_pdf?.terms || settings?.terms) : "") || 
    (showTerms ? (englishMode ? "Please inform us by Phone or WhatsApp at least 1 hour before your visit. Thank you 🙏" : "தாங்கள் வரும் பொழுது 1 மணி நேரத்திற்கு முன்பே Phone அல்லது Whatsapp இவற்றில் தகவல் தெரிவித்துவிட்டு வரவும். நன்றி 🙏 வாழ்க வளமுடன்") : "")

  const rawParty = props.bill?.party || props.party
  const partyName = (!englishMode && (rawParty?.nameTamil || props.bill?.partyNameTamil || props.partyNameTamil)) 
    ? (rawParty?.nameTamil || props.bill?.partyNameTamil || props.partyNameTamil)
    : (rawParty?.name || props.bill?.partyName || props.partyName || "Cash Purchase")
  const partyPhone = rawParty?.phone || props.bill?.partyPhone || props.phone || props.partyPhone || ""
  const partyAddress = (!englishMode && (rawParty?.addressTamil || props.bill?.partyAddressTamil)) 
    ? (rawParty?.addressTamil || props.bill?.partyAddressTamil)
    : (rawParty?.address || props.bill?.partyAddress || props.address || props.partyAddress || "")
  const partyGstin = rawParty?.gstin || props.bill?.party?.gstin || props.gstin || props.partyGstin || ""

  const billNumber = props.bill?.billNumber || props.documentNo || props.billNumber || "AUTO"
  const billDate = props.bill?.date || props.date || new Date().toISOString()
  const vehicleNo = (props.vehicleNo || props.vehicleNumber || props.bill?.vehicleNumber || "").trim()
  const ewayBillNo = (props.ewayBillNo || props.ewayBillNumber || props.bill?.ewayBillNumber || "").trim()

  const businessName = props.business?.name || ((!englishMode && settings?.business_profile?.companyNameTamil) ? settings.business_profile.companyNameTamil : (settings?.business_profile?.companyName || settings?.business_profile?.name || settings?.businessName || settings?.companyName || "PANTHANATHAMMAL SCRAP"))
  const businessAddress = props.business?.address || ((!englishMode && settings?.business_profile?.addressTamil) ? settings.business_profile.addressTamil : (settings?.business_profile?.address || settings?.address || ""))
  const businessPhone = props.business?.phone || settings?.business_profile?.phone || settings?.phone || ""
  const businessEmail = props.business?.email || settings?.business_profile?.email || settings?.email || ""
  const businessGstin = props.business?.gstin || settings?.business_profile?.gstin || settings?.gstin || ""
  const storeLogo = settings?.store_logo || ""
  const signatureImg = settings?.business_profile?.signatureData || "/Signature.png"

  const hideSignature = props.hideSignature

  const isNewBill = !props.bill?.id && !props.id && !props.isEdit && (!billNumber || billNumber === "AUTO" || billNumber.includes("DRAFT"))
  const billCreatedAt = props.bill?.createdAt || props.bill?.created_at || props.createdAt || props.created_at || (isNewBill ? new Date() : undefined)

  const dateTimeInfo = (() => {
    let w = billCreatedAt
    if (w) {
      if (typeof w === "string") {
        const s = w.trim()
        const m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2}))?)?/)
        if (m) {
          const yy = m[1], mm = m[2], dd = m[3]
          const hasTime = m[4] !== undefined && m[5] !== undefined
          if (!hasTime) return { hasTime: false, label: "Date :", val: `${dd}/${mm}/${yy}` }
          let h = parseInt(m[4], 10)
          const min = m[5]
          const sec = m[6] ? parseInt(m[6], 10) : 0
          if (h === 0 && min === "00" && sec === 0) return { hasTime: false, label: "Date :", val: `${dd}/${mm}/${yy}` }
          const ampm = h >= 12 ? "PM" : "AM"
          h = h % 12
          h = h ? h : 12
          const hh = String(h).padStart(2, "0")
          return { hasTime: true, label: "Date/Time :", val: `${dd}/${mm}/${yy} ${hh}:${min} ${ampm}` }
        }
      }
      if (w instanceof Date && !isNaN(w.getTime())) {
        const dd = String(w.getDate()).padStart(2, "0")
        const mm = String(w.getMonth() + 1).padStart(2, "0")
        const yy = w.getFullYear()
        let h = w.getHours()
        const min = String(w.getMinutes()).padStart(2, "0")
        const sec = w.getSeconds()
        if (h === 0 && min === "00" && sec === 0) return { hasTime: false, label: "Date :", val: `${dd}/${mm}/${yy}` }
        const ampm = h >= 12 ? "PM" : "AM"
        h = h % 12
        h = h ? h : 12
        const hh = String(h).padStart(2, "0")
        return { hasTime: true, label: "Date/Time :", val: `${dd}/${mm}/${yy} ${hh}:${min} ${ampm}` }
      }
    }
    const r = props.bill?.date || props.date || billDate
    if (r) {
      if (typeof r === "string") {
        const m = r.trim().match(/^(\d{4})-(\d{2})-(\d{2})/)
        if (m) return { hasTime: false, label: "Date :", val: `${m[3]}/${m[2]}/${m[1]}` }
      }
      const d = new Date(r)
      if (!isNaN(d.getTime())) {
        const dd = String(d.getDate()).padStart(2, "0")
        const mm = String(d.getMonth() + 1).padStart(2, "0")
        const yy = d.getFullYear()
        return { hasTime: false, label: "Date :", val: `${dd}/${mm}/${yy}` }
      }
    }
    return { hasTime: false, label: "Date :", val: "" }
  })()

  const documentTitle = props.title || props.documentType || (props.bill?.billClass === "tax" || props.billClass === "tax" ? "PURCHASE TAX BILL" : "PURCHASE BILL")

  const totalQuantity = parseFloat(Number(lineItems.reduce((s: number, i: any) => s + Number(i.quantity || 0), 0) || 0).toFixed(4))

  return (
    <div
      ref={ref}
      id="purchase-tax-preview-element"
      className="bg-white text-black w-[794px] mx-auto p-8 font-sans select-text border border-neutral-200 shadow-sm print:shadow-none print:border-none print:w-full print:m-0 print:p-6"
      style={{
        fontFamily: '"Noto Sans Tamil", "Mukta Malar", "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif',
        color: "#000000",
        backgroundColor: "#ffffff",
      }}
    >
      <div>
        {/* Header */}
        <div className="text-center">
          {storeLogo ? (
            <div className="flex justify-center mb-2">
              <img src={getFileUrl(storeLogo)} alt="Logo" className="max-h-24 max-w-[280px] w-auto h-auto object-contain" />
            </div>
          ) : (
            businessName && <h2 className="text-xl font-bold uppercase tracking-wider text-center mb-1">{businessName}</h2>
          )}
          {businessAddress && (
            <p className="text-xs text-neutral-700 text-center leading-snug whitespace-pre-line max-w-xl mx-auto">
              {businessAddress}
            </p>
          )}
          {(businessPhone || businessEmail) && (
            <p className="text-xs text-neutral-700 text-center mt-1">
              {businessPhone && <span>Phone no. : {businessPhone}</span>}
              {businessPhone && businessEmail && <span className="mx-2">|</span>}
              {businessEmail && <span>Email : {businessEmail}</span>}
            </p>
          )}
          {businessGstin && <p className="text-xs font-semibold text-neutral-800 text-center mt-0.5">GST : {businessGstin}</p>}
        </div>

        <div className="w-full h-[2px] mt-4 mb-3" style={{ backgroundColor: primaryColor }} />

        {/* Title */}
        <div className="text-center my-2">
          <h1 className="text-2xl font-bold tracking-wide" style={{ color: primaryColor }}>
            {documentTitle}
          </h1>
        </div>

        {/* Party Details & Bill Details */}
        <div className="flex justify-between items-start my-4">
          <div className="w-1/2">
            <p className="text-xs font-bold text-neutral-600">Bill To</p>
            <p className="text-sm font-bold text-black mt-0.5 break-words">{partyName}</p>
            {partyAddress && <p className="text-xs text-neutral-600 whitespace-pre-line mt-0.5 leading-snug break-words">{partyAddress}</p>}
            {partyPhone && <p className="text-xs text-neutral-600 mt-0.5">Ph: {partyPhone}</p>}
            {partyGstin && <p className="text-xs font-semibold text-neutral-800 mt-0.5">GSTIN: {partyGstin}</p>}
          </div>
          <div className="w-1/2 text-right">
            <p className="text-xs font-bold text-neutral-600">Bill Details</p>
            <p className="text-xs font-medium text-neutral-900 mt-0.5 whitespace-nowrap">Bill No : {billNumber}</p>
            <p className="text-xs font-medium text-neutral-900 mt-0.5 whitespace-nowrap">{dateTimeInfo.label} {dateTimeInfo.val}</p>
            {vehicleNo && <p className="text-xs text-neutral-700 mt-0.5">Vehicle No : {vehicleNo}</p>}
            {ewayBillNo && <p className="text-xs text-neutral-700 mt-0.5">E-Way Bill : {ewayBillNo}</p>}
          </div>
        </div>

        {/* Items Table */}
        <table className="w-full border-collapse border border-black my-4 table-fixed">
          <colgroup>
            <col style={{ width: "5%" }} />
            <col style={{ width: "33%" }} />
            <col style={{ width: "14%" }} />
            <col style={{ width: "10%" }} />
            <col style={{ width: "8%" }} />
            <col style={{ width: "11%" }} />
            <col style={{ width: "7%" }} />
            <col style={{ width: "12%" }} />
          </colgroup>
          <thead style={{ backgroundColor: primaryColor }} className="text-white">
            <tr className="border border-black">
              <th className="py-2 px-1 text-center font-bold text-xs border border-black">S.No</th>
              <th className="py-2 px-2 text-left font-bold text-xs border border-black">Item name</th>
              <th className="py-2 px-1 text-center font-bold text-xs border border-black">HSN/ SAC</th>
              <th className="py-2 px-1 text-center font-bold text-xs border border-black">Quantity</th>
              <th className="py-2 px-1 text-center font-bold text-xs border border-black">Unit</th>
              <th className="py-2 px-2 text-right font-bold text-xs border border-black">Price/ Unit</th>
              <th className="py-2 px-1 text-center font-bold text-xs border border-black">GST %</th>
              <th className="py-2 px-2 text-right font-bold text-xs border border-black">Amount</th>
            </tr>
          </thead>
          <tbody>
            {lineItems.map((item: any, idx: number) => {
              const unitPriceStr = Number(item.rate || 0).toFixed(2)
              const amtStr = Math.round(Number(item.total || 0)).toLocaleString("en-IN")
              const gstStr = Number(item.taxRate || 0) > 0 ? `${item.taxRate}%` : "0%"
              return (
                <tr key={item.id || idx} className="border border-black">
                  <td className="py-2 px-1 text-center text-xs border border-black text-neutral-800">{idx + 1}</td>
                  <td className="py-2 px-2 text-left text-xs border border-black text-black break-words">
                    <span className="font-medium">{item.itemName || "Item"}</span>
                    {item.secondaryName && item.secondaryName !== item.itemName && (
                      <span className="block text-[11px] text-neutral-600 font-normal mt-0.5 font-tamil">
                        {item.secondaryName}
                      </span>
                    )}
                  </td>
                  <td className="py-2 px-1 text-center text-xs border border-black text-neutral-700 font-mono">
                    {item.hsnCode || "-"}
                  </td>
                  <td className="py-2 px-1 text-center text-xs border border-black text-neutral-800 font-mono">
                    {Number(item.quantity).toString()}
                  </td>
                  <td className="py-2 px-1 text-center text-xs border border-black text-neutral-800 uppercase">
                    {item.unit || "KG"}
                  </td>
                  <td className="py-2 px-2 text-right text-xs border border-black text-neutral-900 font-mono">
                    ₹ {unitPriceStr}
                  </td>
                  <td className="py-2 px-1 text-center text-xs border border-black text-neutral-800 font-mono">
                    {gstStr}
                  </td>
                  <td className="py-2 px-2 text-right text-xs border border-black font-medium text-neutral-900 font-mono">
                    ₹ {amtStr}
                  </td>
                </tr>
              )
            })}
            {lineItems.length === 0 && (
              <tr className="border border-black">
                <td colSpan={8} className="py-4 text-center text-neutral-500 italic text-xs">
                  No items in bill
                </td>
              </tr>
            )}
            {/* Total Row */}
            <tr className="font-bold border border-black bg-neutral-50/40">
              <td colSpan={3} className="py-2 px-2 text-left text-xs border border-black text-black">
                Total
              </td>
              <td className="py-2 px-1 text-center text-xs border border-black text-black font-mono">
                {totalQuantity}
              </td>
              <td colSpan={3} className="py-2 px-1 border border-black"></td>
              <td className="py-2 px-2 text-right text-xs border border-black text-black font-mono">
                ₹ {subTotal.toFixed(2)}
              </td>
            </tr>
          </tbody>
        </table>

        {/* Footer info & Totals */}
        <div className="flex justify-between items-start mt-4">
          <div className="w-[55%] pr-6">
            <div className="mb-4">
              <h3 className="text-xs font-bold text-black uppercase tracking-wide">Bill Amount In Words:</h3>
              <p className="text-xs text-neutral-800 italic mt-0.5">{amountInWords}</p>
            </div>
            {notes && (
              <div className="mt-3">
                <h4 className="text-xs font-bold text-neutral-900 uppercase">NOTES / REMARKS</h4>
                <p className="text-xs text-neutral-700 whitespace-pre-wrap mt-0.5 leading-snug">{notes}</p>
              </div>
            )}
            {terms && (
              <div className="mt-3">
                <h4 className="text-xs font-bold text-neutral-900 uppercase">TERMS & CONDITIONS</h4>
                <p className="text-xs text-neutral-700 whitespace-pre-wrap mt-0.5 leading-snug">{terms}</p>
              </div>
            )}
          </div>

          <div className="w-[42%] text-xs space-y-1">
            <div className="flex justify-between py-0.5 text-neutral-800">
              <span>Sub Total</span>
              <span className="font-mono">₹ {subTotal.toFixed(2)}</span>
            </div>
            {isIgst ? (
              <div className="flex justify-between py-0.5 text-neutral-800">
                <span>IGST</span>
                <span className="font-mono">₹ {totalIGST.toFixed(2)}</span>
              </div>
            ) : (
              <>
                {totalCGST > 0 && (
                  <div className="flex justify-between py-0.5 text-neutral-800">
                    <span>CGST</span>
                    <span className="font-mono">₹ {totalCGST.toFixed(2)}</span>
                  </div>
                )}
                {totalSGST > 0 && (
                  <div className="flex justify-between py-0.5 text-neutral-800">
                    <span>SGST</span>
                    <span className="font-mono">₹ {totalSGST.toFixed(2)}</span>
                  </div>
                )}
              </>
            )}
            {totalTax > 0 && (
              <div className="flex justify-between py-0.5 text-neutral-800">
                <span>Tax Total</span>
                <span className="font-mono">₹ {totalTax.toFixed(2)}</span>
              </div>
            )}
            {roundOff !== 0 && (
              <div className="flex justify-between py-0.5 text-neutral-800">
                <span>Round off</span>
                <span className="font-mono">
                  {roundOff > 0 ? `+ ₹ ${Math.abs(roundOff).toFixed(2)}` : `- ₹ ${Math.abs(roundOff).toFixed(2)}`}
                </span>
              </div>
            )}
            <div
              className="flex justify-between items-center text-white font-bold px-2.5 py-1.5 rounded-sm my-1"
              style={{ backgroundColor: primaryColor }}
            >
              <span className="text-xs uppercase">Total</span>
              <span className="text-sm font-mono">₹ {roundedGrandTotal.toFixed(2)}</span>
            </div>
            {paidAmount > 0 && (
              <div className="flex justify-between py-0.5 text-neutral-800">
                <span>Paid Amount</span>
                <span className="font-mono">₹ {paidAmount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between py-0.5 text-neutral-800 font-semibold border-t border-neutral-300">
              <span>Cash Amount</span>
              <span className="font-mono">₹ {balance.toFixed(2)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Signature & Bottom message */}
      <div className="mt-6 break-inside-avoid print:break-inside-avoid">
        {!hideSignature && (
          <div
            className="signature-block ml-auto flex flex-col items-end text-right pr-2"
            style={{ marginLeft: "auto", width: "fit-content" }}
            data-signature="true"
          >
            <p className="text-xs font-semibold text-neutral-800">
              For {businessName || "PANTHANATHAMMAL SCRAP"}
            </p>
            <div className="h-14 flex items-center justify-end my-1 w-full">
              {signatureImg ? (
                <img
                  src={signatureImg.startsWith("data:") || signatureImg.startsWith("/") ? signatureImg : getFileUrl(signatureImg)}
                  alt="Signature"
                  data-signature="true"
                  className="signature-img max-h-12 max-w-[140px] object-contain ml-auto"
                  style={{ marginLeft: "auto", marginRight: 0, display: "block" }}
                />
              ) : (
                <div className="h-10 w-28" />
              )}
            </div>
            <p className="text-xs font-medium text-neutral-700">Authorized Signatory</p>
          </div>
        )}

        {props.showFooterMessage !== false && (
          <div className="mt-4 pt-3 border-t border-neutral-300 text-center">
            <p className="text-xs font-semibold text-neutral-800 font-tamil">
              {englishMode 
                ? (props.footerMessageEnglish || settings?.print_pdf?.footerMessageEnglish || "Thank You! Visit Again.") 
                : (props.footerMessageTamil || settings?.print_pdf?.footerMessageTamil || "நன்றி! மீண்டும் வருக.")}
            </p>
          </div>
        )}
      </div>
    </div>
  )
})

PurchaseTaxBillTemplate.displayName = "PurchaseTaxBillTemplate"
