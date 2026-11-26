import React from "react"
import { formatDate, getFileUrl } from "@/lib/utils"
import { usePageStore } from "@/stores/page"

export const ThermalBillTemplate = React.forwardRef<HTMLDivElement, any>((props, ref) => {
  const englishMode = usePageStore(state => state.englishMode)
  const {
    billNumber: propBillNumber,
    documentNo,
    date,
    partyName,
    phone,
    address,
    items,
    subTotal,
    grandTotal,
    roundOffAmount,
    settings,
    showFooterMessage = true,
    footerMessageEnglish,
    footerMessageTamil,
    title = "ESTIMATE",
    notes,
    amountPaid,
    balanceDue
  } = props

  const billNumber = propBillNumber || documentNo

  const businessName = (!englishMode && settings?.business_profile?.companyNameTamil) ? settings.business_profile.companyNameTamil : (settings?.business_profile?.companyName || settings?.business_profile?.name || "")
  const storeLogo = settings?.store_logo || ""
  const isPurchase = title === "PURCHASE BILL" || 
                     title === "PURCHASE TAX BILL" || 
                     props.type === "purchase" || 
                     props.bill?.type === "purchase" || 
                     (typeof title === "string" && title.toUpperCase().includes("PURCHASE")) || 
                     (typeof props.documentType === "string" && props.documentType.toUpperCase().includes("PURCHASE")) || 
                     (typeof props.billNumber === "string" && props.billNumber.startsWith("PUR")) || 
                     (typeof props.documentNo === "string" && props.documentNo.startsWith("PUR"))

  const isNewBill = !props.bill?.id && !props.id && !props.isEdit && (!billNumber || billNumber === "AUTO" || billNumber.includes("DRAFT"))
  const billCreatedAt = props.bill?.createdAt || props.bill?.created_at || props.createdAt || props.created_at || (isNewBill ? new Date() : undefined)

  const formatDateTime = (raw: any) => {
    if (!raw) return ""
    if (typeof raw === "string") {
      const s = raw.trim()
      const m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2}))?)?/)
      if (m) {
        const yy = m[1], mm = m[2], dd = m[3]
        const hasTime = m[4] !== undefined && m[5] !== undefined
        if (!hasTime) return `${dd}/${mm}/${yy}`
        let h = parseInt(m[4], 10)
        const min = m[5]
        const sec = m[6] ? parseInt(m[6], 10) : 0
        if (h === 0 && min === "00" && sec === 0) return `${dd}/${mm}/${yy}`
        const ampm = h >= 12 ? "PM" : "AM"
        h = h % 12
        h = h ? h : 12
        const hh = String(h).padStart(2, "0")
        return `${dd}/${mm}/${yy} ${hh}:${min} ${ampm}`
      }
    }
    const d = raw instanceof Date ? raw : new Date(raw)
    if (isNaN(d.getTime())) return ""
    const dd = String(d.getDate()).padStart(2, "0")
    const mm = String(d.getMonth() + 1).padStart(2, "0")
    const yy = d.getFullYear()
    let h = d.getHours()
    const min = String(d.getMinutes()).padStart(2, "0")
    const sec = d.getSeconds()
    if (h === 0 && min === "00" && sec === 0) return `${dd}/${mm}/${yy}`
    const ampm = h >= 12 ? "PM" : "AM"
    h = h % 12
    h = h ? h : 12
    const hh = String(h).padStart(2, "0")
    return `${dd}/${mm}/${yy} ${hh}:${min} ${ampm}`
  }

  return (
    <div ref={ref} className="bg-white text-black pt-0 pb-2 px-2 mx-auto font-medium" style={{ width: '302px', fontFamily: 'Arial, Helvetica, "Noto Sans Tamil", sans-serif', fontSize: '11px', lineHeight: '1.45' }} id="invoice-preview-element">
      {/* Header */}
      <div className="text-center pb-1 mb-1 border-b border-black border-dashed flex flex-col items-center">
        {isPurchase && storeLogo ? (
          <img src={getFileUrl(storeLogo)} alt="Logo" className="max-h-16 object-contain mb-1" />
        ) : (
          businessName && <h2 className="text-[16px] font-bold uppercase">{businessName}</h2>
        )}
        {((!englishMode && settings?.business_profile?.addressTamil) || settings?.business_profile?.address) && <p className="text-[9px] leading-snug px-2">{(!englishMode && settings?.business_profile?.addressTamil) ? settings.business_profile.addressTamil : settings.business_profile.address}</p>}
        {settings?.business_profile?.phone && <p className="text-[10px]">Ph: {settings.business_profile.phone}</p>}
        <h1 className="text-[12px] font-bold uppercase mt-1 pb-0.5">{title}</h1>
      </div>

      {/* Bill Info */}
      <div className="pb-1 mb-1 border-b border-black border-dashed">
        <div className="flex justify-between items-baseline mb-1">
          <span>Bill No: <span className="font-bold">{billNumber}</span></span>
        </div>
        {isPurchase ? (
          <div className="flex justify-between items-baseline mb-1">
            <span className="font-semibold whitespace-nowrap">Date/Time:</span>
            <span className="font-bold tabular-nums whitespace-nowrap">{formatDateTime(billCreatedAt || date)}</span>
          </div>
        ) : (
          <div className="flex justify-between items-baseline mb-1">
            <span>Date: {formatDate(date)}</span>
          </div>
        )}
        {partyName && (
          <div className="pt-1.5 border-t border-black border-dashed mt-1">
            <span className="block font-bold pb-0.5">To: {partyName}</span>
            {phone && <span className="block text-[10px]">Ph: {phone}</span>}
            {address && <span className="block text-[10px] whitespace-pre-wrap">{address}</span>}
          </div>
        )}
      </div>

      {/* Items */}
      <table className="table-fixed w-full border-collapse mb-1 border-b border-black border-dashed">
        <colgroup>
          {isPurchase ? (
            <>
              <col style={{ width: '10%' }} />
              <col style={{ width: '40%' }} />
              <col style={{ width: '14%' }} />
              <col style={{ width: '16%' }} />
              <col style={{ width: '20%' }} />
            </>
          ) : (
            <>
              <col style={{ width: '45%' }} />
              <col style={{ width: '15%' }} />
              <col style={{ width: '15%' }} />
              <col style={{ width: '25%' }} />
            </>
          )}
        </colgroup>
        <thead>
          <tr className="border-b border-black border-dashed font-semibold">
            {isPurchase && <th className="py-1 text-center pr-1">S.No</th>}
            <th className={`py-1 text-left ${isPurchase ? 'px-1 border-l border-black/70 border-dashed' : 'pr-1'}`}>Item</th>
            <th className="py-1 text-center px-1 border-l border-black/70 border-dashed">Qty</th>
            <th className="py-1 text-center px-1 border-l border-black/70 border-dashed">Rate</th>
            <th className="py-1 text-center pl-1 border-l border-black/70 border-dashed">Price</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item: any, index: number) => (
            <tr key={index} className="align-middle border-b border-black border-dashed last:border-b-0">
              {isPurchase && (
                <td className="py-1.5 text-center pr-1">{index + 1}</td>
              )}
              <td className={`py-1.5 ${isPurchase ? 'px-1 border-l border-black/70 border-dashed' : 'pr-1'} break-words whitespace-normal font-tamil`}>
                <span className="block">{item.itemName}</span>
                {item.nameTamil && <span className="block text-[10px] opacity-90">{item.nameTamil}</span>}
              </td>
              <td className="py-1.5 text-center px-1 border-l border-black/70 border-dashed">{Number(item.quantity).toString()}</td>
              <td className="py-1.5 text-center px-1 border-l border-black/70 border-dashed">{Number(item.unitPrice || item.rate || 0).toFixed(2)}</td>
              <td className="py-1.5 text-center font-medium pl-1 border-l border-black/70 border-dashed">{Math.round(Number(item.total))}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Totals */}
      <div className="pt-0.5 space-y-0.5 mb-1">
        <div className="flex justify-between font-bold text-[14px] pt-0.5 mt-0.5 mb-1 pb-0.5">
          <div className="flex items-center gap-1">
            <span>TOTAL:</span>
            {roundOffAmount ? (
              <span className="text-[9px] font-normal opacity-80 mt-0.5">(Round Off: {roundOffAmount > 0 ? "+" : ""}₹{Math.round(roundOffAmount)})</span>
            ) : null}
          </div>
          <span>₹{Math.round(grandTotal)}</span>
        </div>
        {amountPaid !== undefined && Number(amountPaid) > 0 && (
          <>
            <div className="flex justify-between mt-1">
              <span>Advance Received:</span>
              <span>₹{Math.round(Number(amountPaid))}</span>
            </div>
            <div className="flex justify-between font-bold text-[12px] border-t border-black border-dashed pt-1.5 mt-1.5 mb-1">
              <span>Balance Due:</span>
              <span>₹{Math.round(balanceDue !== undefined ? Number(balanceDue) : (Number(grandTotal) - Number(amountPaid)))}</span>
            </div>
          </>
        )}
      </div>
      
      {notes && (
        <div className="mt-2 border-t border-black border-dashed pt-1.5">
          <p className="font-bold mb-0.5">Remarks:</p>
          <p className="text-[10px] whitespace-pre-wrap">{notes}</p>
        </div>
      )}

      {/* Footer */}
      {showFooterMessage !== false && (
        <div className="text-center mt-2 pt-1.5 border-t border-black border-dashed text-[10px] italic">
          <p className="font-bold">
            {englishMode 
              ? (footerMessageEnglish || "Thank You! Visit Again.") 
              : (footerMessageTamil || "நன்றி! மீண்டும் வருக.")}
          </p>
        </div>
      )}
    </div>
  )
})

ThermalBillTemplate.displayName = "ThermalBillTemplate"
