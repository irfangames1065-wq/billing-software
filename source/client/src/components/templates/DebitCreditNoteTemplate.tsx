import { formatDate, getFileUrl } from "@/lib/utils"
import React from "react"
import { calculateTaxBreakdown } from "@/lib/taxCalculator"
import { usePageStore } from "@/stores/page"

export interface DebitCreditNoteTemplateProps {
  documentType: "Debit Note" | "Credit Note"
  documentNo: string
  date: string
  refNoAndDate?: string
  vehicleNo?: string
  paymentTerms?: string
  partyName: string
  gstin: string
  phone: string
  address: string
  dispatchFromName?: string
  dispatchFromAddress?: string
  poNumber?: string
  showShipping?: boolean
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
}

function numberToWords(amount: number): string {
  const units = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  if (amount === 0) return "Zero";
  const num = Math.floor(amount);
  function convert(n: number): string {
    if (n === 0) return "";
    else if (n < 20) return units[n];
    else if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 !== 0 ? " " + units[n % 10] : "");
    else return units[Math.floor(n / 100)] + " Hundred" + (n % 100 !== 0 ? " and " + convert(n % 100) : "");
  }
  let words = "";
  let rem = num;
  if (Math.floor(rem / 10000000) > 0) { words += convert(Math.floor(rem / 10000000)) + " Crore "; rem %= 10000000; }
  if (Math.floor(rem / 100000) > 0) { words += convert(Math.floor(rem / 100000)) + " Lakh "; rem %= 100000; }
  if (Math.floor(rem / 1000) > 0) { words += convert(Math.floor(rem / 1000)) + " Thousand "; rem %= 1000; }
  if (rem > 0) { words += convert(rem); }
  return words.trim();
}

export const DebitCreditNoteTemplate = React.forwardRef<HTMLDivElement, DebitCreditNoteTemplateProps>((props, ref) => {
  const englishMode = usePageStore(state => state.englishMode)
  const {
    documentType,
    documentNo,
    date,
    refNoAndDate,
    vehicleNo,
    paymentTerms,
    partyName,
    gstin,
    phone,
    address,
    dispatchFromName,
    dispatchFromAddress,
    items,
    subTotal,
    totalTax,
    taxDetails,
    grandTotal,
    roundOffAmount,
    settings,
    showFooterMessage = true,
    footerMessageEnglish,
    footerMessageTamil,
    hideBankDetails,
    hideSignature,
    amountPaid,
    balanceDue,
    poNumber,
    showShipping,
    shippingName,
    shippingAddress,
    shippingGstin,
    shippingPhone,
    showBankDetails = true,
    bankDetails,
    showDeclaration = true,
    declaration,
    showTerms = false,
    termsOfDelivery
  } = props

  const safeTaxDetails = taxDetails || []
  const isIgst = safeTaxDetails.some(t => t.taxType === "IGST")
  const totalCGST = safeTaxDetails.filter(t => t.taxType === "CGST").reduce((sum, t) => sum + Number(t.taxAmount || 0), 0)
  const totalSGST = safeTaxDetails.filter(t => t.taxType === "SGST").reduce((sum, t) => sum + Number(t.taxAmount || 0), 0)
  const totalIGST = safeTaxDetails.filter(t => t.taxType === "IGST").reduce((sum, t) => sum + Number(t.taxAmount || 0), 0)

  const homeGstin = settings?.business_profile?.gstin || ""
  const businessName = (!englishMode && settings?.business_profile?.companyNameTamil) ? settings.business_profile.companyNameTamil : (settings?.business_profile?.companyName || settings?.business_profile?.name || "")
  const businessAddress = (!englishMode && settings?.business_profile?.addressTamil) ? settings.business_profile.addressTamil : (settings?.business_profile?.address || "")
  const businessPhone = settings?.business_profile?.phone || ""
  const email = settings?.business_profile?.email || ""
  const bankName = settings?.business_profile?.bankName || ""
  const branchName = settings?.business_profile?.branchName || ""
  const accNo = settings?.business_profile?.accountNumber || ""
  const ifsc = settings?.business_profile?.ifscCode || ""
  const signatoryName = settings?.business_profile?.signatoryName || ""
  const signatureData = settings?.business_profile?.signatureData || "/Signature.png"
  const storeLogo = settings?.store_logo || ""

  const hasCustomShipping = Boolean(
    showShipping ||
    (shippingName && shippingName.trim()) ||
    (shippingAddress && shippingAddress.trim()) ||
    (shippingGstin && shippingGstin.trim()) ||
    (shippingPhone && shippingPhone.trim())
  )

  return (
    <div ref={ref} className="bg-white text-black w-[794px] mx-auto text-xs font-sans border border-black print:w-full print:m-0 print:p-0" id="dc-preview-element">
      {/* Header */}
      <div className="text-center p-4 border-b border-black">
        <h1 className="text-base uppercase font-bold">{documentType}</h1>
        {storeLogo ? (
          <img src={getFileUrl(storeLogo)} alt="Logo" className="max-h-20 object-contain mx-auto mt-2" />
        ) : (
          <h2 className="text-xl font-bold mt-1 uppercase">{businessName}</h2>
        )}
        <p className="mt-1">{businessAddress}</p>
        <p>Phone: {businessPhone} {email && `| Email: ${email}`}</p>
        {homeGstin && <p className="font-bold mt-1 text-sm">GST : {homeGstin}</p>}
      </div>

      {/* Bill Details */}
      <div className="flex border-b border-black">
        <div className="w-1/2 border-r border-black p-2 flex flex-col">
          <p>Billed From:</p>
          <p className="font-bold text-sm uppercase mt-1">{partyName}</p>
          <p className="mt-1 whitespace-pre-wrap">{address}</p>
          <p className="mt-2 font-bold">GST : {gstin}</p>
        </div>
        <div className="w-1/2">
          <table className="w-full h-full border-collapse">
            <tbody>
              <tr>
                <td className="py-0.5 px-2 border-b border-black w-1/3">Document No :</td>
                <td className="py-0.5 px-2 border-b border-black">{documentNo}</td>
              </tr>
              <tr>
                <td className="py-0.5 px-2 border-b border-black w-1/3">Document Date :</td>
                <td className="py-0.5 px-2 border-b border-black">{formatDate(date)}</td>
              </tr>
              {refNoAndDate && (
                <tr>
                  <td className={`py-0.5 px-2 w-1/3 ${vehicleNo ? "border-b border-black" : ""}`}>Ref No & Date :</td>
                  <td className={`py-0.5 px-2 ${vehicleNo ? "border-b border-black" : ""}`}>{refNoAndDate}</td>
                </tr>
              )}
              {poNumber && (
                <tr>
                  <td className="py-0.5 px-2 w-1/3">PO Number :</td>
                  <td className="py-0.5 px-2">{poNumber}</td>
                </tr>
              )}
              {vehicleNo && (
                <tr>
                  <td className="py-0.5 px-2 w-1/3">Vehicle No. :</td>
                  <td className="py-0.5 px-2">{vehicleNo}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Dispatch Details */}
      <div className="flex border-b border-black">
        <div className="w-1/2 border-r border-black p-2">
          <p>Dispatch From :</p>
          <p className="font-bold uppercase mt-1">{(dispatchFromName && dispatchFromName.trim()) ? dispatchFromName : businessName}</p>
          <p className="mt-1 whitespace-pre-wrap">{(dispatchFromAddress && dispatchFromAddress.trim()) ? dispatchFromAddress : businessAddress}</p>
        </div>
        <div className="w-1/2 p-2">
          <p>Shipped To:</p>
          <p className="font-bold uppercase mt-1">{hasCustomShipping ? (shippingName || "") : partyName}</p>
          <p className="mt-1 whitespace-pre-wrap">{hasCustomShipping ? (shippingAddress || "") : address}</p>
          {hasCustomShipping ? (
            <>
              {shippingPhone && <p className="mt-1">Phone : {shippingPhone}</p>}
              {shippingGstin && <p className="mt-2 font-bold">GST : {shippingGstin}</p>}
            </>
          ) : (
            <>
              {phone && <p className="mt-1">Phone : {phone}</p>}
              {gstin && <p className="mt-2 font-bold">GST : {gstin}</p>}
            </>
          )}
        </div>
      </div>

      {/* Items Table */}
      <table className="w-full border-collapse border-b border-black">
        <thead>
          <tr className="border-b border-black">
            <th className="border-r border-black p-2 text-center w-12">Sl.No.</th>
            <th className="border-r border-black p-2 text-left">Item Description</th>
            <th className="border-r border-black p-2 text-center">HSN/SAC</th>
            <th className="border-r border-black p-2 text-center w-16">UOM</th>
            <th className="border-r border-black p-2 text-center w-16">GST%</th>
            <th className="border-r border-black p-2 text-right">Qty</th>
            <th className="p-2 text-right">Amount (Rs)</th>
          </tr>
        </thead>
        <tbody className="align-top">
          {items.map((item, idx) => (
            <tr key={idx} className="break-inside-avoid print:break-inside-avoid">
              <td className="border-r border-black py-0.5 px-2 text-center">{idx + 1}</td>
              <td className="border-r border-black py-0.5 px-2">{item.itemName}</td>
              <td className="border-r border-black py-0.5 px-2 text-center">{item.hsnCode}</td>
              <td className="border-r border-black py-0.5 px-2 text-center">{item.unit}</td>
              <td className="border-r border-black py-0.5 px-2 text-center">{item.taxRate}</td>
              <td className="border-r border-black py-0.5 px-2 text-right">{item.quantity}</td>
              <td className="py-0.5 px-2 text-right">{Number(item.total).toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Totals Section */}
      <div className="w-full flex border-b border-black">
        {/* Tax Table */}
        <div className="w-2/3 border-r border-black p-0 flex flex-col">
          <div className="border-b border-black flex p-2 justify-end">
            Sub Total :
          </div>
          <table className="w-full border-collapse text-center border-b border-black">
            <thead>
              <tr className="border-b border-black">
                <th className="border-r border-black p-1">Taxable Value</th>
                {isIgst ? (
                  <>
                    <th className="border-r border-black p-1">Rate</th>
                    <th className="p-1">IGST</th>
                  </>
                ) : (
                  <>
                    <th className="border-r border-black p-1">Rate</th>
                    <th className="border-r border-black p-1">CGST</th>
                    <th className="border-r border-black p-1">Rate</th>
                    <th className="p-1">SGST</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {items.map((item, idx) => {
                const qty = Number(item.quantity) || 0
                const rate = Number(item.unitPrice) || 0
                const taxRate = Number(item.taxRate) || 0
                const itemTotal = Number((qty * rate).toFixed(2))

                if (isIgst) {
                  const igstAmt = Number((itemTotal * (taxRate / 100)).toFixed(2))
                  return (
                    <tr key={idx}>
                      <td className="border-r border-black p-1">{itemTotal.toFixed(2)}</td>
                      <td className="border-r border-black p-1">{taxRate}%</td>
                      <td className="p-1">{igstAmt.toFixed(2)}</td>
                    </tr>
                  )
                } else {
                  const halfRate = taxRate / 2
                  const cgstAmt = Number((itemTotal * (halfRate / 100)).toFixed(2))
                  const sgstAmt = Number((itemTotal * (halfRate / 100)).toFixed(2))
                  return (
                    <tr key={idx}>
                      <td className="border-r border-black p-1">{itemTotal.toFixed(2)}</td>
                      <td className="border-r border-black p-1">{halfRate}%</td>
                      <td className="border-r border-black p-1">{cgstAmt.toFixed(2)}</td>
                      <td className="border-r border-black p-1">{halfRate}%</td>
                      <td className="p-1">{sgstAmt.toFixed(2)}</td>
                    </tr>
                  )
                }
              })}
            </tbody>
          </table>
        </div>

        {/* Grand Totals */}
        <div className="w-1/3 p-0 flex flex-col">
          <table className="w-full border-collapse text-right">
            <tbody>
              <tr>
                <td className="p-1 border-b border-black pr-2">Rs. {subTotal.toFixed(2)}</td>
              </tr>
              {isIgst ? (
                <tr>
                  <td className="p-1 flex justify-between pr-2">
                    <span>IGST :</span> <span>{totalIGST.toFixed(2)}</span>
                  </td>
                </tr>
              ) : (
                <>
                  <tr>
                    <td className="p-1 flex justify-between pr-2">
                      <span>CGST :</span> <span>{totalCGST.toFixed(2)}</span>
                    </td>
                  </tr>
                  <tr>
                    <td className="p-1 flex justify-between pr-2">
                      <span>SGST :</span> <span>{totalSGST.toFixed(2)}</span>
                    </td>
                  </tr>
                  <tr>
                    <td className="p-1 flex justify-between pr-2 font-medium">
                      <span>Tax Total :</span> <span>{(totalCGST + totalSGST).toFixed(2)}</span>
                    </td>
                  </tr>
                </>
              )}
              {roundOffAmount ? (
                <tr>
                  <td className="p-1 flex justify-between pr-2">
                    <span>Round Off :</span> <span>{roundOffAmount > 0 ? "+" : ""}{roundOffAmount.toFixed(2)}</span>
                  </td>
                </tr>
              ) : null}
              <tr className="font-bold border-t border-black text-sm">
                <td className="p-2 flex justify-between pr-2">
                  <span>Grand Total</span> <span>{grandTotal.toFixed(2)}</span>
                </td>
              </tr>
              {amountPaid !== undefined && Number(amountPaid) > 0 && (
                <>
                  <tr className="border-t border-black border-dashed">
                    <td className="p-1 flex justify-between pr-2">
                      <span>Advance/Paid :</span> <span>{Number(amountPaid).toFixed(2)}</span>
                    </td>
                  </tr>
                  <tr>
                    <td className="p-1 flex justify-between pr-2 text-red-600 font-bold">
                      <span>Balance Due :</span> <span>{(balanceDue !== undefined ? Number(balanceDue) : (Number(grandTotal) - Number(amountPaid))).toFixed(2)}</span>
                    </td>
                  </tr>
                </>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="p-2 border-b border-black font-bold break-inside-avoid print:break-inside-avoid">
        Rs. {numberToWords(grandTotal)} Only
      </div>

      {/* Footer Bank details and sig */}
      <div className="flex break-inside-avoid print:break-inside-avoid">
        <div className={`${hideSignature ? 'w-full' : 'w-2/3 border-r'} border-black p-2 text-[10px]`}>

          {!hideBankDetails && showBankDetails && (
            <>
              <p className="mt-2 font-bold">Bank Details:</p>
              <div className="text-xs">
                {(bankDetails?.bankName || bankName) && <p>Bank Name: <span className="font-semibold">{bankDetails?.bankName || bankName}</span> {(bankDetails?.branchName || branchName) && `(${bankDetails?.branchName || branchName})`}</p>}
                {(bankDetails?.accountNumber || accNo) && <p>A/C No: <span className="font-semibold">{bankDetails?.accountNumber || accNo}</span></p>}
                {(bankDetails?.ifscCode || ifsc) && <p>IFSC: <span className="font-semibold">{bankDetails?.ifscCode || ifsc}</span></p>}
              </div>
            </>
          )}
          {paymentTerms && (
            <>
              <p className="mt-2 font-bold">Notes / Remarks:</p>
              <p className="text-xs whitespace-pre-wrap">{paymentTerms}</p>
            </>
          )}
          {showTerms && termsOfDelivery && (
            <>
              <p className="mt-2 font-bold">Terms of Delivery:</p>
              <p className="text-xs whitespace-pre-wrap">{termsOfDelivery}</p>
            </>
          )}
          {showDeclaration && (
            <>
              <p className="mt-2 font-bold">Declaration</p>
              <p className="italic">{declaration || "We Declare that this invoice shows the actual price of the goods described and that all particulars are true and correct."}</p>
            </>
          )}
        </div>
        {!hideSignature && (
          <div className="w-1/3 p-2 flex flex-col justify-between items-center text-center">
            <p className="text-[10px] font-bold">For {businessName}</p>
            <div className="flex-1 flex flex-col items-center justify-end min-h-[60px] pb-1">
              {signatureData ? (
                <img src={signatureData} alt="Signature" className="max-h-16 object-contain -mb-2 z-10 relative" />
              ) : null}
            </div>
            <p className="text-[10px] border-t border-black px-4 pt-1 w-3/4">Authorised Signatory</p>
          </div>
        )}
      </div>

      {showFooterMessage && (
        <div className="p-2 border-t border-black text-center text-[11px] font-bold italic print:break-inside-avoid">
          {englishMode
            ? (footerMessageEnglish || "Thank You! Visit Again.")
            : (footerMessageTamil || "நன்றி! மீண்டும் வருக.")}
        </div>
      )}
    </div>
  )
})

DebitCreditNoteTemplate.displayName = "DebitCreditNoteTemplate"
