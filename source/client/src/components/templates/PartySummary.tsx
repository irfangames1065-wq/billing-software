import { formatDate } from "@/lib/utils"
import { useState } from "react"
import { useSales } from "@/modules/sales/api"
import { usePurchases } from "@/modules/purchases/api"
import { usePartyLedger } from "@/modules/parties/api"
import { Button } from "@/components/ui/button"
import { Eye } from "lucide-react"
import { BillPreviewModal } from "./BillPreviewModal"
import { useSettings } from "@/modules/settings/api"

export function PartySummary({ partyId, type }: { partyId: string, type: "sale" | "purchase" }) {
  const [previewBill, setPreviewBill] = useState<any>(null)
  const { data: settings } = useSettings()
  const { data: sales } = useSales()
  const { data: purchases } = usePurchases()
  const { data: ledger } = usePartyLedger(partyId)

  if (!partyId) return null

  const allBills = type === "sale" ? sales : purchases
  
  const balance = ledger && ledger.length > 0 ? Number(ledger[0].balance) : 0
  const isCredit = balance > 0 // Positive balance means they owe us (if customer) or we owe them (if supplier)
  
  const partyBills = Array.isArray(allBills) ? allBills
    .filter((b: any) => b.partyId === partyId)
    .sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 3) : []

  if (partyBills.length === 0 && balance === 0) {
    return (
      <div className="text-xs text-muted-foreground p-2">No previous history found for this party.</div>
    )
  }

  return (
    <div className="space-y-3 animate-in fade-in">
      <div className="flex justify-between items-center border-b pb-2">
        <span className="font-semibold text-sm text-foreground">Outstanding Balance</span>
        <span className={`font-bold ${balance === 0 ? "text-muted-foreground" : isCredit ? "text-error" : "text-success"}`}>
          ₹{Math.abs(balance).toFixed(2)} {balance !== 0 ? (isCredit ? "Cr" : "Dr") : ""}
        </span>
      </div>
      
      {partyBills.length > 0 && (
        <div>
          <span className="text-xs font-medium text-muted-foreground mb-2 block">Last {partyBills.length} Bills</span>
          <div className="space-y-2">
            {partyBills.map((bill: any) => (
              <div key={bill.id} className="flex justify-between text-xs bg-background p-2 rounded border">
                <div>
                  <div className="font-medium">{bill.billNumber}</div>
                  <div className="text-muted-foreground">{formatDate(bill.date)}</div>
                </div>
                <div className="text-right">
                  <div className="font-medium">₹{Number(bill.totalAmount).toFixed(2)}</div>
                  <div className="text-muted-foreground">{bill.items?.length || 0} items</div>
                </div>
                <div className="ml-2 pl-2 border-l flex items-center">
                  <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setPreviewBill(bill)}>
                    <Eye className="h-4 w-4 text-violet-600" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {previewBill && (
        <BillPreviewModal
          open={!!previewBill}
          onOpenChange={(open) => !open && setPreviewBill(null)}
          templateType={type === "purchase" ? "purchase_tax" : "tax"}
          data={{
            type: type,
            documentType: type === "sale" ? "TAX INVOICE" : "PURCHASE TAX BILL",
            title: type === "sale" ? "TAX INVOICE" : "PURCHASE TAX BILL",
            documentNo: previewBill.billNumber,
            date: new Date(previewBill.date).toISOString().split('T')[0],
            partyName: previewBill.party ? (previewBill.party.name || previewBill.party.nameTamil || "Cash") : "Cash",
            gstin: previewBill.party?.gstin,
            phone: previewBill.party?.phone,
            address: previewBill.party?.address,
            dispatchFromName: previewBill.dispatchFromName ?? previewBill.dispatch_from_name ?? undefined,
            dispatchFromAddress: previewBill.dispatchFromAddress ?? previewBill.dispatch_from_address ?? undefined,
            items: previewBill.items?.map((i: any) => ({
              itemName: i.itemName,
              hsnCode: i.hsnCode,
              unit: i.unit,
              quantity: i.quantity,
              unitPrice: i.unitPrice,
              taxRate: i.taxRate,
              total: i.totalPrice
            })) || [],
            subTotal: Number(previewBill.subTotal || 0),
            totalTax: Number(previewBill.taxAmount || 0),
            grandTotal: Number(previewBill.totalAmount || 0),
            roundOffAmount: Number(previewBill.roundOff || 0),
            settings
          }}
        />
      )}
    </div>
  )
}
