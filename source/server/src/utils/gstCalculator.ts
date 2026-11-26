/**
 * GST Calculation Engine
 */

export interface GstBreakdown {
  taxableAmount: number
  cgstAmount: number
  sgstAmount: number
  igstAmount: number
  totalTaxAmount: number
}

/**
 * Calculates GST components based on whether the transaction is intra-state or inter-state.
 * 
 * @param taxableAmount The base amount before tax
 * @param taxRate The total GST percentage (e.g., 18)
 * @param isInterState If true, applies IGST. If false, splits into CGST/SGST.
 * @returns Breakdown of GST amounts
 */
export function calculateGst(taxableAmount: number, taxRate: number, isInterState: boolean): GstBreakdown {
  const totalTaxAmount = (taxableAmount * taxRate) / 100

  let cgstAmount = 0
  let sgstAmount = 0
  let igstAmount = 0

  if (isInterState) {
    igstAmount = totalTaxAmount
  } else {
    cgstAmount = totalTaxAmount / 2
    sgstAmount = totalTaxAmount / 2
  }

  return {
    taxableAmount: Number(taxableAmount.toFixed(2)),
    cgstAmount: Number(cgstAmount.toFixed(2)),
    sgstAmount: Number(sgstAmount.toFixed(2)),
    igstAmount: Number(igstAmount.toFixed(2)),
    totalTaxAmount: Number(totalTaxAmount.toFixed(2)),
  }
}
