import { formatDate } from "@/lib/utils"
import React from "react"
import { forwardRef } from "react"
import type { PrintData } from "./A4Invoice"
import { usePageStore } from "@/stores/page"

export const ThermalReceipt = forwardRef<HTMLDivElement, { data: PrintData }>(
  ({ data }, ref) => {
    const englishMode = usePageStore(state => state.englishMode)
    const settings = (data as any).settings // Extract settings if available

    return (
      <div ref={ref} className="bg-white text-black p-3 mx-auto text-[11px] leading-tight font-sans" style={{ width: '302px' }}>
        <div className="text-center pb-2 mb-2 border-b border-black/20 border-dashed">
          <h1 className="text-base font-bold uppercase">Company Name</h1>
          <p>123 Business Street</p>
          <p>City, State - PIN</p>
          <p>Ph: +91-9876543210</p>
          <p>GSTIN: 33ABCDE1234F1Z5</p>
        </div>

        <div className="pb-2 mb-2 border-b border-black/20 border-dashed">
          <div className="flex justify-between mb-1">
            <span>Bill No: <span className="font-bold">{data.billNumber}</span></span>
            <span>Date: {formatDate(data.date)}</span>
          </div>
          <div>
            <span>Customer: <span className="font-bold">{data.partyName || "Customer"}</span></span>
          </div>
        </div>

        <table className="table-fixed w-full border-collapse mb-2">
          <colgroup>
            <col style={{ width: '50%' }} />
            <col style={{ width: '15%' }} />
            <col style={{ width: '15%' }} />
            <col style={{ width: '20%' }} />
          </colgroup>
          <thead>
            <tr className="border-b border-black/20 border-dashed font-semibold">
              <th className="py-1 text-left" style={{ width: '50%' }}>Item</th>
              <th className="py-1 text-right" style={{ width: '15%' }}>Qty</th>
              <th className="py-1 text-right" style={{ width: '15%' }}>Rate</th>
              <th className="py-1 text-right" style={{ width: '20%' }}>Amt</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((item, idx) => (
              <tr key={idx} className="align-top border-b border-black/20 border-dashed last:border-b-0">
                <td className="py-1.5 pr-1 break-words whitespace-normal font-tamil">
                  {item.itemName}
                </td>
                <td className="py-1.5 text-right px-1">{item.quantity}</td>
                <td className="py-1.5 text-right px-1">{Number(item.unitPrice || 0).toFixed(2)}</td>
                <td className="py-1.5 text-right font-medium pl-1">{Math.round(Number(item.totalPrice))}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="border-t border-black/20 border-dashed pt-1.5 space-y-1 mb-2">
          <div className="flex justify-between font-bold text-[13px] pt-0.5 mt-0.5 mb-1">
            <span>TOTAL</span>
            <span>₹{(Number(data.totalAmount) - Number(data.roundOff || 0)).toFixed(2)}</span>
          </div>
          {Number(data.roundOff) !== 0 && (
            <div className="flex justify-between">
              <span>ROUND OFF</span>
              <span>{Number(data.roundOff) > 0 ? "+" : ""}₹{Number(data.roundOff).toFixed(2)}</span>
            </div>
          )}
          <div className="flex justify-between font-bold text-[13px] pt-0.5 mt-0.5 mb-1 border-t border-black/20">
            <span>GRAND TOTAL</span>
            <span>₹{Math.round(Number(data.totalAmount))}</span>
          </div>
          {data.amountPaid !== undefined && Number(data.amountPaid) > 0 && (
            <>
              <div className="flex justify-between mt-1">
                <span>Advance Received</span>
                <span>₹{Math.round(Number(data.amountPaid))}</span>
              </div>
              <div className="flex justify-between font-bold text-[12px] border-t border-black/20 border-dashed pt-1.5 mt-1.5 mb-1">
                <span>Balance Due</span>
                <span>₹{Math.round(data.balanceDue !== undefined ? Number(data.balanceDue) : (Number(data.totalAmount) - Number(data.amountPaid)))}</span>
              </div>
            </>
          )}
        </div>

        {data.showFooterMessage !== false && (
          <div className="text-center mt-2 pt-1.5 border-t border-black/20 border-dashed text-[10px] italic">
            <p className="font-bold">
              {englishMode 
                ? (data.footerMessageEnglish || "Thank You! Visit Again.") 
                : (data.footerMessageTamil || "நன்றி! மீண்டும் வருக.")}
            </p>
          </div>
        )}
      </div>
    )
  }
)
ThermalReceipt.displayName = "ThermalReceipt"
