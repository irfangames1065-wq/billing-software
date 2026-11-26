import { formatDate } from "@/lib/utils"
import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { Plus, Eye, Printer, Download, Share2, Trash2, MoreHorizontal, Pencil, Truck } from "lucide-react"

import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/layout/PageHeader"
import { DataTable } from "@/components/ui/data-table"
import { useSales, useDeleteSale } from "./api"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"

import { useToast } from "@/hooks/use-toast"
import { BillPreviewModal } from "@/components/templates/BillPreviewModal"
import { useSettings } from "../settings/api"
import { useHistoryFilterSort } from "@/hooks/useHistoryFilterSort"
import { HistoryFilterBar } from "@/components/templates/HistoryFilterBar"
import { EwayUnifiedModal } from "@/components/templates/EwayUnifiedModal"

export function SalesListPage() {
  const navigate = useNavigate()
  const { data: sales, isLoading } = useSales()
  const { data: settings } = useSettings()
  const filterSortProps = useHistoryFilterSort(sales)

  const columns = [
    {
      accessorKey: "billNumber",
      header: "Bill Number",
    },
    {
      accessorKey: "date",
      header: "Date",
      cell: ({ row }: any) => formatDate(row?.original?.date),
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
      }
    },
    {
      accessorKey: "partyName",
      header: "Customer",
      cell: ({ row }: any) => {
        const orig = row?.original;
        const p = orig?.party;
        if (!p) return "Cash Sale"
        return (
          <div>
            <span className="font-medium text-text-primary block">{p.name || p.nameTamil || "Unnamed"}</span>
            {p.nameTamil && p.nameTamil !== p.name && (
              <span className="text-xs text-text-muted block">{p.nameTamil}</span>
            )}
          </div>
        )
      }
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
      accessorKey: "taxAmount",
      header: "Tax",
      cell: ({ row }: any) => `₹${(Number(row?.original?.taxAmount || 0) || 0).toFixed(2)}`,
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
        title="Sales History"
        description="Manage your outward supplies and invoices."
        backTo="/sales"
        action={
          <Button onClick={() => navigate("/sales/new")}>
            <Plus className="mr-2 h-4 w-4" /> New Sale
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
            toolbar={<HistoryFilterBar {...filterSortProps} />}
          />
        )}
      </div>
    </div>
  )
}

function RowActions({ bill, settings }: { bill: any, settings: any }) {
  const navigate = useNavigate()
  const { mutateAsync: deleteSale, isPending: isDeleting } = useDeleteSale()
  const { toast } = useToast()
  const [previewOpen, setPreviewOpen] = useState(false)
  const [ewayOpen, setEwayOpen] = useState(false)

  const handleDelete = async () => {
    if (confirm("Are you sure you want to delete this bill? This will also revert stock changes.")) {
      try {
        await deleteSale(bill.id)
        toast({ title: "Bill deleted successfully", variant: "success" })
      } catch (error) {
        toast({ title: "Failed to delete bill", variant: "destructive" })
      }
    }
  }

  const handleShare = () => {
    const text = `*Tax Invoice: ${bill.billNumber}*\nDate: ${formatDate(bill.date)}\nTotal Amount: ₹${Number(bill.totalAmount).toFixed(2)}\n\nThank you for your business!`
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
        <Button variant="ghost" size="icon" onClick={() => navigate(`/sales/edit/${bill.id}`)} title="Edit Bill">
          <Pencil className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setEwayOpen(true)}
          title="E-Way Bill Suite (Single Popup)"
          className={bill.ewayBillNumber ? "text-emerald-600 hover:text-emerald-700" : "text-primary hover:text-primary"}
        >
          <Truck className="h-4 w-4" />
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
          templateType={bill.billClass}
          data={{
            billNumber: bill.billNumber,
            documentNo: bill.billNumber,
            documentType: bill.billClass === "tax" ? "TAX INVOICE" : "ESTIMATE",
            date: bill.date,
            partyId: bill.partyId,
            party: bill.party,
            partyName: bill.party?.name || bill.party?.nameTamil || bill.partyName || "Customer",
            gstin: bill.party?.gstin,
            phone: bill.party?.phone,
            address: bill.party?.address,
            poNumber: bill.poNumber || "",
            refNoAndDate: bill.ewayBillNumber || "",
            vehicleNo: bill.vehicleNumber || "",
            paymentTerms: bill.notes || "",
            dispatchFromName: bill.dispatchFromName ?? bill.dispatch_from_name ?? undefined,
            showShipping: Boolean(
              (bill.shippingName ?? bill.shipping_name) ||
              (bill.shippingAddress ?? bill.shipping_address) ||
              (bill.shippingGstin ?? bill.shipping_gstin) ||
              (bill.shippingPhone ?? bill.shipping_phone)
            ),
            shippingName: bill.shippingName ?? bill.shipping_name ?? "",
            shippingAddress: bill.shippingAddress ?? bill.shipping_address ?? "",
            shippingGstin: bill.shippingGstin ?? bill.shipping_gstin ?? "",
            shippingPhone: bill.shippingPhone ?? bill.shipping_phone ?? "",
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
            balanceDue: Number(bill?.amountPaid) > 0 ? ((Number(bill?.totalAmount) || 0) - Number(bill.amountPaid)) : undefined
          }}
        />
      )}

      {ewayOpen && (
        <EwayUnifiedModal
          open={ewayOpen}
          onOpenChange={setEwayOpen}
          initialBillId={bill.id}
        />
      )}
    </>
  )
}
