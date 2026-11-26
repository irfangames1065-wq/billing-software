import fs from 'fs'
import path from 'path'

const filepath = path.resolve('src/components/templates/ThermalBillTemplate.tsx')
let content = fs.readFileSync(filepath, 'utf8')

const tableRegex = /<table className="w-full mb-2">[\s\S]*?<\/table>/
const newTable = `<table className="w-full mb-2">
        <thead>
          <tr className="border-b border-black border-dashed text-left">
            <th className="pb-1 w-[60%]">Item</th>
            <th className="pb-1 w-[10%] text-center">Qty</th>
            <th className="pb-1 w-[30%] text-right">Price</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item: any, index: number) => (
            <tr key={index} className="align-top">
              <td className="py-1 pr-1 break-words whitespace-normal">
                <span className="block">{item.itemName}</span>
                {item.nameTamil && <span className="block text-[10px]">{item.nameTamil}</span>}
              </td>
              <td className="py-1 text-center">{Number(item.quantity).toString()}</td>
              <td className="py-1 text-right">{Math.round(Number(item.total))}</td>
            </tr>
          ))}
        </tbody>
      </table>`

content = content.replace(tableRegex, newTable)

const totalsRegex = /<div className="border-t border-black pt-2 border-dashed">[\s\S]*?<\/div>\r?\n      \r?\n      \{notes && \(/
const newTotals = `<div className="border-t border-black pt-2 border-dashed">
        <div className="flex justify-between">
          <span>Sub Total:</span>
          <span>₹{Math.round(subTotal)}</span>
        </div>
        <div className="flex justify-between font-bold text-base mt-1 border-t border-b border-black py-1 mb-1 border-dashed">
          <span>TOTAL:</span>
          <span>₹{Math.round(grandTotal - (roundOffAmount || 0))}</span>
        </div>
        {amountPaid !== undefined && amountPaid > 0 && (
          <div className="flex justify-between mt-1 text-sm">
            <span>Advance Received:</span>
            <span>₹{Math.round(amountPaid)}</span>
          </div>
        )}
        {roundOffAmount ? (
          <div className="flex justify-between mt-1 text-sm">
            <span>RoundOff:</span>
            <span>{roundOffAmount > 0 ? "+" : ""}{Math.round(roundOffAmount)}</span>
          </div>
        ) : null}
        <div className="flex justify-between font-bold text-sm mt-1">
          <span>Balance Due:</span>
          <span>₹{Math.round(balanceDue || 0)}</span>
        </div>
      </div>
      
      {notes && (`

content = content.replace(totalsRegex, newTotals)

fs.writeFileSync(filepath, content, 'utf8')
console.log('ThermalBillTemplate updated')
