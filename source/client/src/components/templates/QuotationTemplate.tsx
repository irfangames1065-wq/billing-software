import { formatDate, getFileUrl } from "@/lib/utils"
import React from "react"
import { calculateTaxBreakdown } from "@/lib/taxCalculator"
import { usePageStore } from "@/stores/page"

export interface QuotationTemplateProps {
  documentType?: string
  documentNo?: string
  quotationNo?: string
  poNumber?: string
  date: string
  validUntil?: string
  title?: string
  refNoAndDate?: string
  vehicleNo?: string
  paymentTerms?: string
  partyName: string
  gstin: string
  phone: string
  address: string
  dispatchFromName?: string
  dispatchFromAddress?: string
  shippingName?: string
  shippingAddress?: string
  shippingGstin?: string
  shippingPhone?: string
  items: Array<{
    itemName: string
    hsnCode?: string
    unit?: string
    quantity: number | string
    unitPrice: number | string
    taxRate?: number | string
    total: number | string
  }>
  subTotal: number
  totalTax: number
  taxDetails: ReturnType<typeof calculateTaxBreakdown>["taxDetails"]
  grandTotal: number
  roundOffAmount: number
  showFooterMessage?: boolean;
  footerMessageEnglish?: string | null;
  footerMessageTamil?: string | null;
  settings?: any
  hideBankDetails?: boolean
  hideSignature?: boolean
  amountPaid?: number
  balanceDue?: number
  showBankDetails?: boolean
  bankDetails?: any
  showDeclaration?: boolean
  declaration?: string
  showTerms?: boolean
  termsOfDelivery?: string
  notes?: string
}

function numberToWords(amount: number): string {
  const single = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"]
  const double = ["Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"]
  const tens = ["", "Ten", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"]
  const formatTenth = (digit: number, prev: number) => {
    return 0 == digit ? "" : " " + (1 == digit ? double[prev] : tens[digit])
  }
  const formatOther = (digit: number, next: number, denom: string) => {
    return (0 != digit && 1 != next ? " " + single[digit] : "") + (0 != next || digit > 0 ? " " + denom : "")
  }

  let res = ""
  const amountStr = amount.toString()
  const split = amountStr.split(".")
  const rupees = split[0]
  const paise = split.length > 1 ? split[1].substring(0, 2) : "00"
  
  if (amount === 0) return "Zero Rupees Only"
  
  let i = 0
  let digit = 0
  let next = 0
  let word = ""
  for (i = rupees.length - 1; i >= 0; i--) {
    digit = parseInt(rupees[i])
    next = i > 0 ? parseInt(rupees[i - 1]) : 0
    switch (rupees.length - i - 1) {
      case 0: word = formatOther(digit, next, ""); break
      case 1: word = formatTenth(digit, parseInt(rupees[i + 1])); break
      case 2: word = formatOther(digit, next, "Hundred"); break
      case 3: word = formatOther(digit, next, "Thousand"); break
      case 4: word = formatTenth(digit, parseInt(rupees[i + 1])); break
      case 5: word = formatOther(digit, next, "Lakh"); break
      case 6: word = formatTenth(digit, parseInt(rupees[i + 1])); break
      case 7: word = formatOther(digit, next, "Crore"); break
      case 8: word = formatTenth(digit, parseInt(rupees[i + 1])); break
      case 9: word = formatOther(digit, next, "Billion"); break
      default: break
    }
    res = word + res
  }
  
  res = res.trim() + " Rupees"
  
  if (parseInt(paise) > 0) {
    const pdigit1 = parseInt(paise[0])
    const pdigit2 = paise.length > 1 ? parseInt(paise[1]) : 0
    res += " and "
    if (pdigit1 === 1) {
      res += double[pdigit2]
    } else {
      res += tens[pdigit1] + (pdigit2 > 0 ? " " + single[pdigit2] : "")
    }
    res += " Paise"
  }
  
  return res + " Only"
}

export const QuotationTemplate = React.forwardRef<HTMLDivElement, QuotationTemplateProps>((props, ref) => {
  const englishMode = usePageStore(state => state.englishMode)
  const data = props
  const bgImageUrl = "/quotation-bg.png";
  
  const MAX_ITEMS_PER_PAGE = 12;
  const chunkedItems = [];
  for (let i = 0; i < data.items.length; i += MAX_ITEMS_PER_PAGE) {
    chunkedItems.push(data.items.slice(i, i + MAX_ITEMS_PER_PAGE));
  }
  
  if (chunkedItems.length === 0) {
    chunkedItems.push([]);
  }

  return (
    <div ref={ref} className="bg-gray-100 print:bg-white flex flex-col gap-4 print:gap-0">
      {chunkedItems.map((pageItems, pageIndex) => {
        const isLastPage = pageIndex === chunkedItems.length - 1;
        const startItemIndex = pageIndex * MAX_ITEMS_PER_PAGE;
        
        return (
          <div key={pageIndex} className="w-[210mm] h-[297mm] bg-white text-black text-sm relative overflow-hidden shrink-0 shadow-lg print:shadow-none mx-auto print:mx-0 print:mb-0 mb-4" style={{ pageBreakAfter: isLastPage ? 'auto' : 'always' }}>
            <div 
              className="absolute inset-0 z-0 pointer-events-none print:exact" 
              style={{
                backgroundImage: `url('${bgImageUrl}')`,
                backgroundSize: '100% 100%',
                backgroundPosition: 'center',
                backgroundRepeat: 'no-repeat',
                WebkitPrintColorAdjust: 'exact',
                printColorAdjust: 'exact'
              }}
            />
            
            <div className="relative z-10 w-full h-full flex flex-col pt-[88mm] pb-[40mm] px-[25mm]">
              
              <div className="flex justify-between items-start mb-6 shrink-0">
                <div className="w-1/2">
                  <h3 className="font-bold text-lg text-slate-800 mb-2">Quotation To:</h3>
                  <div className="font-bold text-base">{data.partyName}</div>
                  {data.address && <div className="text-slate-600 mt-1 whitespace-pre-wrap">{data.address}</div>}
                  {data.phone && <div className="text-slate-600 mt-1">Phone: {data.phone}</div>}
                  {data.gstin && <div className="text-slate-600 mt-1">GSTIN: <span className="font-medium">{data.gstin}</span></div>}
                </div>
                <div className="w-1/2 text-right">
                  <h2 className="text-2xl font-bold tracking-wider uppercase text-slate-800 mb-4">{data.title || "QUOTATION"}</h2>
                  <div className="flex justify-end gap-2 mb-1">
                    <span className="text-slate-500">Quotation No:</span>
                    <span className="font-bold">{data.quotationNo || data.documentNo || data.poNumber || "-"}</span>
                  </div>
                  <div className="flex justify-end gap-2 mb-1">
                    <span className="text-slate-500">Date:</span>
                    <span className="font-medium">{formatDate(data.date)}</span>
                  </div>
                  {data.validUntil && (
                    <div className="flex justify-end gap-2">
                      <span className="text-slate-500">Valid Until:</span>
                      <span className="font-medium">{formatDate(data.validUntil)}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex-1 overflow-hidden">
                <table className="w-full border-collapse mb-4">
                  <thead>
                    <tr className="bg-slate-50 border-y border-slate-200 text-slate-700">
                      <th className="py-3 px-2 text-left font-semibold text-xs w-12">S.No</th>
                      <th className="py-3 px-2 text-left font-semibold text-xs">Description of Goods</th>
                      <th className="py-3 px-2 text-right font-semibold text-xs w-20">Qty</th>
                      <th className="py-3 px-2 text-right font-semibold text-xs w-24">Rate (₹)</th>
                      <th className="py-3 px-2 text-right font-semibold text-xs w-28">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageItems.map((item, index) => (
                      <tr key={index} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/50">
                        <td className="py-3 px-2 align-top text-slate-600">{startItemIndex + index + 1}</td>
                        <td className="py-3 px-2 align-top">
                          <div className="font-medium text-slate-800">{item.itemName}</div>
                          {item.hsnCode && <div className="text-xs text-slate-500 mt-0.5">HSN: {item.hsnCode}</div>}
                        </td>
                        <td className="py-3 px-2 align-top text-right text-slate-700 font-medium">{item.quantity}</td>
                        <td className="py-3 px-2 align-top text-right text-slate-700">{Number(item.unitPrice).toFixed(2)}</td>
                        <td className="py-3 px-2 align-top text-right font-semibold text-slate-800">{Number(item.total).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {isLastPage ? (
                <div className="mt-4 border-t border-slate-200 pt-4 shrink-0">
                  <div className="flex justify-between items-start">
                    <div className="w-7/12 pr-6">
                      <div className="mb-4">
                        <span className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Total Amount in Words</span>
                        <span className="font-medium italic text-slate-700">{numberToWords(data.grandTotal)}</span>
                      </div>
                      
                      {data.notes && (
                        <div className="mb-4">
                          <span className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Notes / Remarks</span>
                          <p className="text-slate-700 whitespace-pre-wrap text-xs leading-relaxed">{data.notes}</p>
                        </div>
                      )}
                    </div>
                    
                    <div className="w-5/12 bg-slate-50 rounded-lg p-4 shrink-0">
                      <div className="flex justify-between items-center gap-4 mb-2">
                        <span className="text-slate-600 whitespace-nowrap shrink-0">Sub Total</span>
                        <span className="font-medium text-slate-800 text-right">₹{Number(data.subTotal || 0).toFixed(2)}</span>
                      </div>
                      {Number(data.totalTax || 0) > 0 && (
                        <div className="flex justify-between items-center gap-4 mb-2">
                          <span className="text-slate-600 whitespace-nowrap shrink-0">Total Tax</span>
                          <span className="font-medium text-slate-800 text-right">₹{Number(data.totalTax).toFixed(2)}</span>
                        </div>
                      )}
                      {data.roundOffAmount !== 0 && data.roundOffAmount !== undefined && (
                        <div className="flex justify-between items-center gap-4 mb-2">
                          <span className="text-slate-600 whitespace-nowrap shrink-0">Round Off</span>
                          <span className="font-medium text-slate-800 text-right">{data.roundOffAmount > 0 ? "+" : ""}₹{Number(data.roundOffAmount).toFixed(2)}</span>
                        </div>
                      )}
                      <div className="flex justify-between items-center gap-4 mt-3 pt-3 border-t border-slate-200">
                        <span className="font-bold text-slate-800 text-base sm:text-lg whitespace-nowrap shrink-0">Grand Total</span>
                        <span className="font-bold text-slate-800 text-base sm:text-lg text-right truncate">₹{Number(data.grandTotal || 0).toFixed(2)}</span>
                      </div>
                    </div>
                  </div>
                  
                  {data.settings?.print_pdf?.showFooterMessage !== false && (
                    <div className="w-full mt-4 pt-3 border-t border-slate-200 text-center text-[11px] font-bold italic text-slate-500 print:break-inside-avoid">
                      {englishMode 
                        ? (data.settings?.print_pdf?.footerMessageEnglish || "Thank You! Visit Again.") 
                        : (data.settings?.print_pdf?.footerMessageTamil || "நன்றி! மீண்டும் வருக.")}
                    </div>
                  )}
                </div>
              ) : (
                <div className="mt-4 pt-4 text-center text-slate-500 italic text-sm shrink-0">
                  Continued on next page...
                </div>
              )}

            </div>
          </div>
        )
      })}
    </div>
  )
})

QuotationTemplate.displayName = "QuotationTemplate"

