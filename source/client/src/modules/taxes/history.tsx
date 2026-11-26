import { formatDate } from "@/lib/utils"
import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { Plus, Eye, Printer, Download, Share2, Trash2, MoreHorizontal, Truck } from "lucide-react"

import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/layout/PageHeader"
import { DataTable } from "@/components/ui/data-table"
import { useTaxBills, useDeleteTaxBill } from "./api"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"

import { useToast } from "@/hooks/use-toast"
import { BillPreviewModal } from "@/components/templates/BillPreviewModal"
import { useSettings } from "../settings/api"
import { useHistoryFilterSort } from "@/hooks/useHistoryFilterSort"
import { HistoryFilterBar } from "@/components/templates/HistoryFilterBar"
import { EwayUnifiedModal } from "@/components/templates/EwayUnifiedModal"

export function TaxBillsListPage({ defaultTab = "eway" }: { defaultTab?: "eway" | "debit_note" | "credit_note" }) {
  const navigate = useNavigate()
  const { data: allBills, isLoading } = useTaxBills(defaultTab)
  const bills = allBills
  const { data: settings } = useSettings()
  const filterSortProps = useHistoryFilterSort(bills)
  const [ewayModalOpen, setEwayModalOpen] = useState(false)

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
      accessorKey: "ewayBillNumber",
      header: "E-Way Bill No.",
      cell: ({ row }: any) => <span className="font-mono text-xs">{row?.original?.ewayBillNumber || "-"}</span>,
    },
    {
      accessorKey: "partyName",
      header: "Party",
      cell: ({ row }: any) => {
        const orig = row?.original;
        const p = orig?.party;
        if (!orig?.partyId || !p) return "Unknown"
        return (
          <div>
            <span className="font-medium text-text-primary block">{p.name || p.nameTamil || "Unknown"}</span>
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
        return bill ? <RowActions bill={bill} settings={settings} defaultTab={defaultTab} /> : null
      }
    }
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title={defaultTab === "eway" ? "E-Way Bills" : defaultTab === "debit_note" ? "Debit Notes" : "Credit Notes"}
        description={`Manage ${defaultTab === "eway" ? "E-Way Bills" : defaultTab === "debit_note" ? "Debit Notes" : "Credit Notes"} and compliance.`}
        backTo={defaultTab === "eway" ? "/eway" : defaultTab === "debit_note" ? "/debit-note" : "/credit-note"}
        action={
          defaultTab === "eway" ? (
            <Button onClick={() => setEwayModalOpen(true)} className="gap-2 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold shadow-md">
              <Truck className="w-4 h-4" />
              <span>New E-Way Bill Suite</span>
            </Button>
          ) : (
            <Button onClick={() => navigate(defaultTab === "debit_note" ? "/debit-note/new" : "/credit-note/new")}>
              <Plus className="mr-2 h-4 w-4" /> New {defaultTab === "debit_note" ? "Debit Note" : "Credit Note"}
            </Button>
          )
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
            searchKey="ewayBillNumber"
            searchPlaceholder="Search E-Way Bill Number..."
            toolbar={<HistoryFilterBar {...filterSortProps} />}
          />
        )}
      </div>

      {defaultTab === "eway" && (
        <EwayUnifiedModal
          open={ewayModalOpen}
          onOpenChange={setEwayModalOpen}
        />
      )}
    </div>
  )
}

function RowActions({ bill, settings, defaultTab = "eway" }: { bill: any, settings: any, defaultTab?: "eway" | "debit_note" | "credit_note" }) {
  const { mutateAsync: deleteTaxBill, isPending: isDeleting } = useDeleteTaxBill()
  const { toast } = useToast()
  const [previewOpen, setPreviewOpen] = useState(false)
  const [ewayRowOpen, setEwayRowOpen] = useState(false)

  const handleDelete = async () => {
    if (confirm("Are you sure you want to delete this bill?")) {
      try {
        await deleteTaxBill(bill.id)
        toast({ title: "Tax Bill deleted successfully", variant: "success" })
      } catch (error) {
        toast({ title: "Failed to delete tax bill", variant: "destructive" })
      }
    }
  }

  const handleShare = () => {
    const text = `*E-Way/Tax Invoice: ${bill.billNumber}*\nDate: ${formatDate(bill.date)}\nE-Way No: ${bill.ewayBillNumber}\nTotal Amount: ₹${Number(bill.totalAmount).toFixed(2)}\n\nThank you!`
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
        {defaultTab === "eway" && (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setEwayRowOpen(true)}
            title="E-Way Bill Suite (Single Popup)"
            className={bill.ewayBillNumber ? "text-emerald-600 hover:text-emerald-700" : "text-primary hover:text-primary"}
          >
            <Truck className="h-4 w-4" />
          </Button>
        )}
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
          templateType={bill.billClass === "debit_note" || bill.billClass === "credit_note" ? bill.billClass : (defaultTab === "debit_note" || defaultTab === "credit_note" ? defaultTab : "tax")}
          data={{
            documentType: (bill.billClass === "debit_note" || defaultTab === "debit_note") ? "Debit Note" : (bill.billClass === "credit_note" || defaultTab === "credit_note") ? "Credit Note" : undefined,
            documentNo: bill.billNumber,
            billNumber: bill.billNumber,
            date: bill.date,
            partyId: bill.partyId,
            party: bill.party,
            partyName: bill.party?.name || bill.party?.nameTamil || bill.partyName || "Party",
            gstin: bill.party?.gstin,
            phone: bill.party?.phone,
            address: bill.party?.address,
            refNoAndDate: bill.ewayBillNumber,
            vehicleNo: bill.vehicleNumber,
            paymentTerms: bill.notes,
            dispatchFromName: bill.dispatchFromName ?? bill.dispatch_from_name ?? undefined,
            dispatchFromAddress: bill.dispatchFromAddress ?? bill.dispatch_from_address ?? undefined,
            showShipping: Boolean(
              (bill.shippingName ?? bill.shipping_name) ||
              (bill.shippingAddress ?? bill.shipping_address) ||
              (bill.shippingGstin ?? bill.shipping_gstin) ||
              (bill.shippingPhone ?? bill.shipping_phone)
            ),
            shippingName: bill.shippingName ?? bill.shipping_name ?? undefined,
            shippingAddress: bill.shippingAddress ?? bill.shipping_address ?? undefined,
            shippingGstin: bill.shippingGstin ?? bill.shipping_gstin ?? undefined,
            shippingPhone: bill.shippingPhone ?? bill.shipping_phone ?? undefined,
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

      {ewayRowOpen && (
        <EwayUnifiedModal
          open={ewayRowOpen}
          onOpenChange={setEwayRowOpen}
          initialBillId={bill.id}
        />
      )}
    </>
  )
}
