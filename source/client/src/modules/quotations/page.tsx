import { useNavigate } from "react-router-dom"
import { useQuotations, useDeleteQuotation } from "./api"
import { DataTable } from "@/components/ui/data-table"
import { Button } from "@/components/ui/button"
import { Plus, Edit, Trash2, Printer, Copy } from "lucide-react"
import { formatDate } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"

export function QuotationsListPage() {
  const navigate = useNavigate()
  const { data: quotations, isLoading } = useQuotations()
  const { mutate: deleteQuotation } = useDeleteQuotation()

  const columns = [
    {
      accessorKey: "quotationNo",
      header: "Quotation No",
      cell: ({ row }: any) => <span className="font-medium">{row.original.quotationNo}</span>,
    },
    {
      accessorKey: "title",
      header: "Title",
      cell: ({ row }: any) => row.original.title || <span className="text-muted-foreground italic">-</span>,
    },
    {
      accessorKey: "date",
      header: "Date",
      cell: ({ row }: any) => formatDate(row.original.date),
    },
    {
      accessorKey: "validUntil",
      header: "Valid Until",
      cell: ({ row }: any) => row.original.validUntil ? formatDate(row.original.validUntil) : <span className="text-muted-foreground italic">-</span>,
    },
    {
      accessorKey: "customerName",
      header: "Customer",
      cell: ({ row }: any) => {
        const name = row.original.customerName || (row.original.structuredData && row.original.structuredData.customerName);
        return name ? <span>{name}</span> : <span className="text-muted-foreground italic">No Customer Linked</span>
      },
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }: any) => (
        <Badge variant={row.original.status === "Final" ? "default" : "secondary"}>
          {row.original.status}
        </Badge>
      ),
    },
    {
      id: "actions",
      cell: ({ row }: any) => {
        const quotation = row.original

        return (
          <div className="flex items-center gap-2 justify-end">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate(`/quotations/${quotation.id}`)}
              title="Edit Quotation"
            >
              <Edit className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => {
                navigate(`/quotations/new?duplicate=${quotation.id}`)
              }}
              title="Duplicate Quotation"
            >
              <Copy className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="text-red-500 hover:text-red-600 hover:bg-red-50"
              onClick={() => {
                if (window.confirm("Are you sure you want to delete this quotation?")) {
                  deleteQuotation(quotation.id)
                }
              }}
              title="Delete"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        )
      },
    },
  ]

  return (
    <div className="space-y-6 max-w-7xl mx-auto w-full">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Quotations</h1>
          <p className="text-sm text-slate-500 mt-1">Manage and track your quotations</p>
        </div>
        <Button onClick={() => navigate("/quotations/new")} className="bg-primary hover:bg-primary/90 text-white shadow-sm">
          <Plus className="mr-2 h-4 w-4" /> New Quotation
        </Button>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden p-4 sm:p-6">
        <DataTable
          columns={columns}
          data={quotations || []}
          searchKey="customerName"
        />
      </div>
    </div>
  )
}
