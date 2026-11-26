import { formatDate } from "@/lib/utils"
import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { Plus, Eye, Printer, Download, Share2, Trash2, MoreHorizontal, Pencil } from "lucide-react"

import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/layout/PageHeader"
import { DataTable } from "@/components/ui/data-table"
import { usePurchases, useDeletePurchase } from "./api"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"

import { useToast } from "@/hooks/use-toast"
import { BillPreviewModal } from "@/components/templates/BillPreviewModal"
import { useSettings } from "../settings/api"
import { useHistoryFilterSort } from "@/hooks/useHistoryFilterSort"
import { HistoryFilterBar } from "@/components/templates/HistoryFilterBar"

export function PurchaseListPage() {
  const navigate = useNavigate()
  const { data: purchases, isLoading } = usePurchases()
  const { data: settings } = useSettings()
  const filterSortProps = useHistoryFilterSort(purchases)

  const columns = [
    {
      accessorKey: "billNumber",
      header: "Bill Number",
      filterFn: (row: any, columnId: string, filterValue: string) => {
        if (!filterValue) return true;
        const term = String(filterValue).trim().toLowerCase();
        if (!term) return true;
        const orig = row?.original;
        if (!orig) return false;
        const bNum = String(orig.billNumber || orig.documentNo || "").toLowerCase();
        return bNum.includes(term);
      },
    },
    {
      accessorKey: "date",
      header: "Date/Time",
      cell: ({ row }: any) => {
        const orig = row?.original;
        const w = orig?.createdAt || orig?.created_at || orig?.date;
        if (!w) return "-";
        if (typeof w === "string") {
          const s = w.trim();
          const m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2}))?)?/);
          if (m) {
            const yy = m[1], mm = m[2], dd = m[3];
            if (m[4] === undefined || m[5] === undefined) return <span className="whitespace-nowrap font-mono text-xs">{`${dd}/${mm}/${yy}`}</span>;
            let h = parseInt(m[4], 10);
            const min = m[5];
            const sec = m[6] ? parseInt(m[6], 10) : 0;
            if (h === 0 && min === "00" && sec === 0) return <span className="whitespace-nowrap font-mono text-xs">{`${dd}/${mm}/${yy}`}</span>;
            const ampm = h >= 12 ? "PM" : "AM";
            h = h % 12;
            h = h ? h : 12;
            const hh = String(h).padStart(2, "0");
            return <span className="whitespace-nowrap font-mono text-xs">{`${dd}/${mm}/${yy} ${hh}:${min} ${ampm}`}</span>;
          }
        }
        if (w instanceof Date && !isNaN(w.getTime())) {
          const dd = String(w.getDate()).padStart(2, "0");
          const mm = String(w.getMonth() + 1).padStart(2, "0");
          const yy = w.getFullYear();
          let h = w.getHours();
          const min = String(w.getMinutes()).padStart(2, "0");
          const sec = w.getSeconds();
          if (h === 0 && min === "00" && sec === 0) return <span className="whitespace-nowrap font-mono text-xs">{`${dd}/${mm}/${yy}`}</span>;
          const ampm = h >= 12 ? "PM" : "AM";
          h = h % 12;
          h = h ? h : 12;
          const hh = String(h).padStart(2, "0");
          return <span className="whitespace-nowrap font-mono text-xs">{`${dd}/${mm}/${yy} ${hh}:${min} ${ampm}`}</span>;
        }
        return <span className="whitespace-nowrap font-mono text-xs">{formatDate(orig?.date)}</span>;
      },
    },
    {
      accessorKey: "billClass",
      header: "Type",
      cell: ({ row }: any) => {
        const orig = row?.original;
        const bClass = orig?.billClass || "rough";
        return (
          <Badge variant={bClass === "tax" ? "default" : "secondary"}>
            {bClass === "tax" ? "Tax" : "Rough"}
          </Badge>
        )
      },
    },
    {
      accessorKey: "partyName",
      header: "Supplier",
      cell: ({ row }: any) => {
        const orig = row?.original;
        const p = orig?.party;
        if (!orig?.partyId || !p) return "Cash Purchase"
        return (
          <div>
            <span className="font-medium text-text-primary block">{p.name || p.nameTamil || "Unknown"}</span>
            {p.nameTamil && p.nameTamil !== p.name && (
              <span className="text-xs text-text-muted block">{p.nameTamil}</span>
            )}
          </div>
        )
      },
      filterFn: (row: any, columnId: string, filterValue: string) => {
        if (!filterValue) return true;
        const term = String(filterValue).trim().toLowerCase();
        if (!term) return true;
        const orig = row?.original;
        const p = orig?.party;
        const isCash = !orig?.partyId || !p;
        const sNames = [
          orig?.partyName,
          orig?.partyNameTamil,
          p?.name,
          p?.nameTamil,
          p?.name_tamil,
          orig?.supplierName,
          isCash ? "Cash Purchase" : null,
          isCash ? "Cash" : null,
          isCash ? "ரொக்கம்" : null,
          isCash ? "ரொக்கக் கொள்முதல்" : null,
          isCash ? "சில்லறை வியாபாரம்" : null,
        ];
        for (const s of sNames) {
          if (s && String(s).toLowerCase().includes(term)) return true;
        }
        return false;
      },
    },
    {
      accessorKey: "totalAmount",
      header: "Amount",
      cell: ({ row }: any) => `₹${(Number(row?.original?.totalAmount) || 0).toFixed(2)}`,
    },
    {
      id: "itemsCount",
      header: "Items",
      cell: ({ row }: any) => row?.original?.items?.length || 0,
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }: any) => {
        const status = row?.original?.status || "unknown"
        const variant = status === "paid" ? "success" : status === "partial" ? "warning" : "destructive"
        return <Badge variant={variant}>{String(status).toUpperCase()}</Badge>
      },
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }: any) => {
        const bill = row?.original
        return bill ? <RowActions bill={bill} settings={settings} /> : null
      }
    }
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Purchase History"
        description="Manage your inward supplies and purchases."
        backTo="/purchase"
        action={
          <Button onClick={() => navigate("/purchase/new")}>
            <Plus className="mr-2 h-4 w-4" /> New Purchase
          </Button>
        }
      />

      <div className="bg-surface rounded-md border border-border shadow-sm p-4 sm:p-6">
        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : (
          <DataTable 
            columns={columns} 
            data={Array.isArray(filterSortProps?.filteredAndSortedData) ? filterSortProps.filteredAndSortedData : []} 
            searchKey="billNumber"
            searchPlaceholder="Search by bill number..."
            secondarySearchKey="partyName"
            secondarySearchPlaceholder="Search by supplier name..."
            toolbar={<HistoryFilterBar {...filterSortProps} />}
          />
        )}
      </div>
    </div>
  )
}

function RowActions({ bill, settings }: { bill: any, settings: any }) {
  const navigate = useNavigate()
  const { mutateAsync: deletePurchase, isPending: isDeleting } = useDeletePurchase()
  const { toast } = useToast()
  const [previewOpen, setPreviewOpen] = useState(false)

  const handleDelete = async () => {
    if (confirm("Are you sure you want to delete this bill? This will also revert stock changes.")) {
      try {
        await deletePurchase(bill.id)
        toast({ title: "Purchase deleted successfully", variant: "success" })
      } catch (error) {
        toast({ title: "Failed to delete purchase", variant: "destructive" })
      }
    }
  }

  const handleShare = () => {
    const text = `*Purchase Invoice: ${bill.billNumber}*\nDate: ${formatDate(bill.date)}\nTotal Amount: ₹${Number(bill.totalAmount).toFixed(2)}\n\nThank you!`
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`
    window.open(url, "_blank")
  }
  
  const handleDownload = () => {
    setPreviewOpen(true)
    toast({ title: "Preview opened. Click 'PDF' to download.", variant: "default" })
  }

  return (
    <>
      <div className="flex items-center justify-end gap-1">
        <Button variant="ghost" size="icon" onClick={() => navigate(`/purchase/edit/${bill.id}`)} title="Edit Bill">
          <Pencil className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" onClick={() => setPreviewOpen(true)} title="View Preview">
          <Eye className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" onClick={handleDownload} title="Download PDF">
          <Download className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" onClick={handleShare} title="Share on WhatsApp">
          <Share2 className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" className="text-error hover:bg-error/10 hover:text-error" onClick={handleDelete} disabled={isDeleting} title="Delete Bill">
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>

      {previewOpen && (
        <BillPreviewModal
          open={previewOpen}
          onOpenChange={setPreviewOpen}
          templateType={bill.billClass === "tax" ? "purchase_tax" : (bill.billClass || "rough")}
          data={{
            type: "purchase",
            title: bill.billClass === "tax" ? "PURCHASE TAX BILL" : "PURCHASE BILL",
            documentType: bill.billClass === "tax" ? "PURCHASE TAX BILL" : "PURCHASE BILL",
            billNumber: bill.billNumber,
            date: bill.date,
            createdAt: bill.createdAt || bill.created_at,
            created_at: bill.createdAt || bill.created_at,
            bill: bill,
            id: bill.id,
            isEdit: true,
            partyId: bill.partyId,
            party: bill.party,
            partyName: bill.party?.name || bill.party?.nameTamil || bill.partyName || "Cash Purchase",
            gstin: bill.party?.gstin,
            phone: bill.party?.phone,
            address: bill.party?.address,
            items: (Array.isArray(bill?.items) ? bill.items : []).map((i: any) => ({ ...i, total: i?.totalPrice })),
            subTotal: Number(bill?.subTotal) || 0,
            totalTax: Number(bill?.taxAmount) || 0,
            taxDetails: Array.isArray(bill?.taxDetails) ? bill.taxDetails : [],
            grandTotal: Number(bill?.totalAmount) || 0,
            roundOffAmount: Number(bill?.roundOff) || 0,
            settings: settings,
            billId: bill?.id,
            showBankDetails: bill?.showBankDetails,
            bankDetails: bill?.bankDetails,
            showDeclaration: bill?.showDeclaration,
            declaration: bill?.declaration,
            showTerms: bill?.showTerms,
            termsOfDelivery: bill?.termsOfDelivery,
            amountPaid: Number(bill?.amountPaid) > 0 ? Number(bill.amountPaid) : undefined,
            balanceDue: Number(bill?.amountPaid) > 0 ? ((Number(bill?.totalAmount) || 0) - Number(bill.amountPaid)) : undefined,
            paymentTerms: bill?.notes,
            notes: bill?.notes
          }}
        />
      )}
    </>
  )
}
