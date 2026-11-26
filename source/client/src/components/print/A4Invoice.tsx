import { formatDate } from "@/lib/utils"
import React from "react"
import { forwardRef } from "react"

export interface PrintData {
  billNumber: string
  date: string
  partyName?: string
  partyPhone?: string
  partyAddress?: string
  partyGstin?: string
  poNumber?: string
  businessName?: string
  signatureData?: string
  items: Array<{
    itemName: string
    quantity: string | number
    unitPrice: string | number
    taxRate: string | number
    totalPrice: string | number
  }>
  subTotal: string | number
  taxAmount: string | number
  roundOff: string | number
  totalAmount: string | number
  amountPaid: string | number
  balanceDue?: string | number
  vehicleNumber?: string
  ewayBillNumber?: string
  notes?: string
  showFooterMessage?: boolean
  footerMessageEnglish?: string | null
  footerMessageTamil?: string | null
}

export const A4Invoice = forwardRef<HTMLDivElement, { data: PrintData }>(
  ({ data }, ref) => {
    const isIgst = (data as any).taxMode === "igst" || (data as any).isIgst
    const totalTax = Number(data.taxAmount || 0)
    const cgst = totalTax / 2
    const sgst = totalTax / 2

    return (
      <div ref={ref} className="bg-white text-black p-8 max-w-4xl mx-auto text-sm print:p-0 print:m-0 print:w-full print:min-h-0 w-[210mm] min-h-[297mm]">
        <div className="border border-black">
          {/* Header */}
          <div className="flex justify-between items-start border-b border-black p-4">
            <div>
              <h1 className="text-2xl font-bold uppercase mb-1">Company Name</h1>
              <p>123 Business Street, Industrial Area</p>
              <p>City, State - PINCODE</p>
              <p>Phone: +91-9876543210</p>
              <p>GSTIN: 33ABCDE1234F1Z5</p>
            </div>
            <div className="text-right">
              <h2 className="text-3xl font-bold text-gray-700 uppercase">Tax Invoice</h2>
            </div>
          </div>

          {/* Details */}
          <div className="flex border-b border-black">
            <div className="w-1/2 p-4 border-r border-black">
              <h3 className="font-bold mb-2">Billed To:</h3>
              <p className="font-semibold text-base">{data.partyName || "Cash Sale"}</p>
              {data.partyAddress && <p className="whitespace-pre-wrap">{data.partyAddress}</p>}
              {data.partyPhone && <p>Phone: {data.partyPhone}</p>}
              {data.partyGstin && <p className="mt-1">GSTIN: <span className="font-semibold">{data.partyGstin}</span></p>}
            </div>
            <div className="w-1/2 p-4 flex flex-col justify-between">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="font-bold">Invoice No:</span>
                  <span>{data.billNumber}</span>
                </div>
                <div className="flex justify-between mb-1">
                  <span className="font-bold">Date:</span>
                  <span>{formatDate(data.date)}</span>
                </div>
                {data.poNumber && (
                  <div className="flex justify-between mb-1">
                    <span className="font-bold">PO Number:</span>
                    <span>{data.poNumber}</span>
                  </div>
                )}
                {data.vehicleNumber && (
                  <div className="flex justify-between mb-1">
                    <span className="font-bold">Vehicle No:</span>
                    <span>{data.vehicleNumber}</span>
                  </div>
                )}
                {data.ewayBillNumber && (
                  <div className="flex justify-between mb-1">
                    <span className="font-bold">E-Way Bill:</span>
                    <span>{data.ewayBillNumber}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Table */}
          <div className="min-h-[400px] print:min-h-0">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-black">
                  <th className="p-2 border-r border-black w-12 text-center">S.No</th>
                  <th className="p-2 border-r border-black">Description of Goods</th>
                  <th className="p-2 border-r border-black w-24 text-right">Qty</th>
                  <th className="p-2 border-r border-black w-32 text-right">Rate</th>
                  <th className="p-2 border-r border-black w-24 text-right">GST %</th>
                  <th className="p-2 w-32 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((item, idx) => (
                  <tr key={idx} className="border-b border-gray-200 break-inside-avoid print:break-inside-avoid">
                    <td className="p-2 border-r border-black text-center">{idx + 1}</td>
                    <td className="p-2 border-r border-black font-tamil">{item.itemName}</td>
                    <td className="p-2 border-r border-black text-right">{item.quantity}</td>
                    <td className="p-2 border-r border-black text-right">{Number(item.unitPrice).toFixed(2)}</td>
                    <td className="p-2 border-r border-black text-right">{item.taxRate}</td>
                    <td className="p-2 text-right">{Number(item.totalPrice).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals & Footer */}
          <div className="flex border-t border-black border-b break-inside-avoid print:break-inside-avoid">
            <div className="w-2/3 p-4 border-r border-black">
              <h3 className="font-bold">Amount in Words:</h3>
              <p className="italic text-gray-700 capitalize">
                {/* Normally we'd use a number-to-words library here */}
                Rupees {Number(data.totalAmount)} Only.
              </p>
              
              {data.notes && (
                <div className="mt-4">
                  <h4 className="font-bold">Terms & Notes:</h4>
                  <p className="text-xs whitespace-pre-wrap">{data.notes}</p>
                </div>
              )}
            </div>
            <div className="w-1/3">
              <div className="flex justify-between p-2 border-b border-gray-300">
                <span>Sub Total</span>
                <span>₹{Number(data.subTotal).toFixed(2)}</span>
              </div>
              {isIgst ? (
                <div className="flex justify-between p-2 border-b border-gray-300">
                  <span>IGST</span>
                  <span>₹{totalTax.toFixed(2)}</span>
                </div>
              ) : (
                <>
                  <div className="flex justify-between p-2 border-b border-gray-300">
                    <span>CGST</span>
                    <span>₹{cgst.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between p-2 border-b border-gray-300">
                    <span>SGST</span>
                    <span>₹{sgst.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between p-2 border-b border-gray-300 font-medium">
                    <span>Tax Total</span>
                    <span>₹{totalTax.toFixed(2)}</span>
                  </div>
                </>
              )}
              {Number(data.roundOff) !== 0 && (
                <div className="flex justify-between p-2 border-b border-gray-300">
                  <span>Round Off</span>
                  <span>{Number(data.roundOff) > 0 ? "+" : ""}₹{Number(data.roundOff).toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between p-2 font-bold text-lg bg-gray-100">
                <span>Grand Total</span>
                <span>₹{Number(data.totalAmount).toFixed(2)}</span>
              </div>
              {data.amountPaid !== undefined && Number(data.amountPaid) > 0 && (
                <>
                  <div className="flex justify-between p-2 border-b border-gray-300 text-sm">
                    <span>Advance Received</span>
                    <span>₹{Number(data.amountPaid).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between p-2 font-bold text-sm bg-gray-50 border-t border-gray-300">
                    <span>Balance Due</span>
                    <span>₹{(data.balanceDue !== undefined ? Number(data.balanceDue) : (Number(data.totalAmount) - Number(data.amountPaid))).toFixed(2)}</span>
                  </div>
                </>
              )}
            </div>
          </div>
          
          <div className="flex h-32 break-inside-avoid print:break-inside-avoid">
            <div className="w-1/2 p-4 border-r border-black">
              <p className="font-bold">Bank Details:</p>
              <p>Bank: HDFC Bank Ltd</p>
              <p>A/C No: 50200000000000</p>
              <p>IFSC: HDFC0001234</p>
            </div>
            <div className="w-1/2 p-4 flex flex-col justify-end items-end text-sm">
              <p className="font-bold mb-1">For {data.businessName || "Company Name"}</p>
              <div className="h-16 flex items-center justify-center mb-1">
                <img src={data.signatureData || "/Signature.png"} alt="Signature" className="max-h-full object-contain" />
              </div>
              <p className="text-gray-500">Authorized Signatory</p>
            </div>
          </div>
        </div>
      </div>
    )
  }
)
A4Invoice.displayName = "A4Invoice"
