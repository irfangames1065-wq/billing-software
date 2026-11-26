import { parseMonetary } from "./utils"

export interface TaxableItem {
  id: string | number
  quantity: number
  unitPrice: number
  taxRate: number // Total GST % (e.g. 18)
}

export interface TaxBreakdown {
  taxType: "CGST" | "SGST" | "IGST"
  taxRate: number
  taxableAmount: number
  taxAmount: number
}

export function calculateTaxBreakdown(
  items: TaxableItem[],
  taxMode: "gst" | "igst"
): { 
  subTotal: number, 
  totalTax: number, 
  taxDetails: TaxBreakdown[] 
} {
  const isInterState = taxMode === "igst"

  let subTotal = 0
  let totalTax = 0

  // Group by tax rate to aggregate taxable amounts and tax amounts
  const rateGroups: Record<number, { taxableAmount: number, cgstAmount: number, sgstAmount: number, igstAmount: number }> = {}

  for (const item of items) {
    const qty = Number(item.quantity) || 0
    const rate = parseMonetary(item.unitPrice)
    const taxRate = parseMonetary(item.taxRate)
    
    const itemTotal = parseMonetary(qty * rate)
    subTotal += itemTotal
    
    if (taxRate > 0) {
      if (!rateGroups[taxRate]) {
        rateGroups[taxRate] = { taxableAmount: 0, cgstAmount: 0, sgstAmount: 0, igstAmount: 0 }
      }
      
      rateGroups[taxRate].taxableAmount += itemTotal

      if (isInterState) {
        const itemIgst = parseMonetary(itemTotal * (taxRate / 100))
        rateGroups[taxRate].igstAmount += itemIgst
        totalTax += itemIgst
      } else {
        const halfRate = taxRate / 2
        const itemCgst = parseMonetary(itemTotal * (halfRate / 100))
        const itemSgst = parseMonetary(itemTotal * (halfRate / 100)) // Technically same as CGST
        
        rateGroups[taxRate].cgstAmount += itemCgst
        rateGroups[taxRate].sgstAmount += itemSgst
        totalTax += itemCgst + itemSgst
      }
    }
  }

  const taxDetails: TaxBreakdown[] = []

  for (const [rateStr, group] of Object.entries(rateGroups)) {
    const rate = Number(rateStr)

    if (isInterState) {
      taxDetails.push({
        taxType: "IGST",
        taxRate: rate,
        taxableAmount: parseMonetary(group.taxableAmount),
        taxAmount: parseMonetary(group.igstAmount)
      })
    } else {
      taxDetails.push({
        taxType: "CGST",
        taxRate: rate / 2,
        taxableAmount: parseMonetary(group.taxableAmount),
        taxAmount: parseMonetary(group.cgstAmount)
      })
      taxDetails.push({
        taxType: "SGST",
        taxRate: rate / 2,
        taxableAmount: parseMonetary(group.taxableAmount),
        taxAmount: parseMonetary(group.sgstAmount)
      })
    }
  }

  return {
    subTotal: parseMonetary(subTotal),
    totalTax: parseMonetary(totalTax),
    taxDetails
  }
}
