import fs from 'fs'
import path from 'path'

const filepath = path.resolve('packages/client/src/components/templates/ThermalBillTemplate.tsx')

const content = `import React from "react"

export const ThermalBillTemplate = React.forwardRef<HTMLDivElement, any>((props, ref) => {
  const {
    billNumber,
    date,
    partyName,
    phone,
    address,
    items,
    subTotal,
    totalTax,
    grandTotal,
    roundOffAmount,
    settings,
    title = "ESTIMATE",
    notes,
    amountPaid,
    balanceDue
  } = props

  const businessName = settings?.business_profile?.name || "YOUR BUSINESS NAME"

  return (
    <div ref={ref} className="bg-white text-black p-2 mx-auto font-sans text-xs" style={{ width: '80mm' }} id="invoice-preview-element">
      {/* Header */}
      <div className="text-center border-b-2 border-black pb-2 mb-2">
        <h2 className="text-sm font-bold uppercase">{businessName}</h2>
        <p className="text-[10px]">Kattoorani (ECR), Ramanathapuram. - 9791655565</p>
        <h1 className="text-[11px] font-bold uppercase mt-1.5">{title}</h1>
      </div>

      {/* Bill Info */}
      <div className="border-b-2 border-black pb-2 mb-2">
        <div className="flex justify-between mb-0.5">
          <span>Bill No:</span>
          <span className="font-bold">{billNumber}</span>
        </div>
        <div className="flex justify-between">
          <span>Date:</span>
          <span>{date}</span>
        </div>
        {partyName && (
          <div className="mt-1.5 pt-1.5 border-t border-black border-dotted">
            <span className="block font-bold">To: {partyName}</span>
            {phone && <span className="block text-[10px]">Ph: {phone}</span>}
            {address && <span className="block text-[10px] whitespace-pre-wrap">{address}</span>}
          </div>
        )}
      </div>

      {/* Items */}
      <table className="w-full mb-3 border-collapse">
        <thead>
          <tr className="border-b-2 border-black text-left">
            <th className="pb-1.5 pt-1 w-[60%]">Item</th>
            <th className="pb-1.5 pt-1 w-[10%] text-center">Qty</th>
            <th className="pb-1.5 pt-1 w-[30%] text-right">Price</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item: any, index: number) => (
            <tr key={index} className="align-top border-b border-black border-dotted last:border-b-0">
              <td className="py-1.5 pr-1 break-words whitespace-normal font-tamil">
                <span className="block">{item.itemName}</span>
                {item.nameTamil && <span className="block text-[10px]">{item.nameTamil}</span>}
              </td>
              <td className="py-1.5 text-center">{Number(item.quantity).toString()}</td>
              <td className="py-1.5 text-right font-medium">{Math.round(Number(item.total))}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Totals */}
      <div className="border-t-2 border-black pt-2">
        <div className="flex justify-between py-0.5">
          <span>Sub Total:</span>
          <span>₹{Math.round(subTotal)}</span>
        </div>
        <div className="flex justify-between font-bold text-base mt-1.5 border-t-2 border-b-2 border-black py-1.5 mb-1.5 bg-black/5 px-1">
          <span>TOTAL:</span>
          <span>₹{Math.round(grandTotal - (roundOffAmount || 0))}</span>
        </div>
        {amountPaid !== undefined && amountPaid > 0 && (
          <div className="flex justify-between mt-1 text-sm py-0.5">
            <span>Advance Received:</span>
            <span>₹{Math.round(amountPaid)}</span>
          </div>
        )}
        {roundOffAmount ? (
          <div className="flex justify-between mt-1 text-sm py-0.5">
            <span>RoundOff:</span>
            <span>{roundOffAmount > 0 ? "+" : ""}{Math.round(roundOffAmount)}</span>
          </div>
        ) : null}
        <div className="flex justify-between font-bold text-sm mt-1 py-1 border-b-2 border-black pb-1.5 mb-1.5">
          <span>Balance Due:</span>
          <span>₹{Math.round(balanceDue || 0)}</span>
        </div>
      </div>
      
      {notes && (
        <div className="mt-2 border-t border-black pt-1.5 border-dotted">
          <p className="font-bold mb-0.5">Remarks:</p>
          <p className="text-[10px] whitespace-pre-wrap">{notes}</p>
        </div>
      )}

      {/* Footer */}
      <div className="text-center mt-3 pt-2">
        <p className="font-bold text-[10px]">Thank You! Visit Again.</p>
      </div>
    </div>
  )
})

ThermalBillTemplate.displayName = "ThermalBillTemplate"
`

fs.writeFileSync(filepath, content, 'utf8')
console.log('ThermalBillTemplate redesigned')
