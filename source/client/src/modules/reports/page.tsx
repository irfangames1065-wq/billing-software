import { useState, useMemo } from "react"
import { Download, FileSpreadsheet, FileText, Filter, Calendar, ArrowUpDown, Columns, Check, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/layout/PageHeader"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent } from "@/components/ui/card"
import { useToast } from "@/hooks/use-toast"
import { DataTable } from "@/components/ui/data-table"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Combobox } from "@/components/ui/combobox"

// API Hooks
import { useSales } from "@/modules/sales/api"
import { usePurchases } from "@/modules/purchases/api"
import { useTaxBills } from "@/modules/taxes/api"
import { useExpenses } from "@/modules/expenses/api"
import { useInventoryItems } from "@/modules/inventory/api"

// Export libraries
import * as XLSX from "xlsx"
import jsPDF from "jspdf"
import autoTable from "jspdf-autotable"
import { cn, formatDate } from "@/lib/utils"

type ModuleType = "sales" | "purchases" | "taxes" | "expenses"
type ReportLevel = "bill" | "item" | "party_ledger" | "tax_summary" | "hsn_summary"
type DateRange = "today" | "this_week" | "this_month" | "this_quarter" | "this_year" | "all_time" | "custom"

export function ReportsPage() {
  const { toast } = useToast()

  // State
  const [selectedModule, setSelectedModule] = useState<ModuleType>("sales")
  const [reportLevel, setReportLevel] = useState<ReportLevel>("bill")
  const [dateRange, setDateRange] = useState<DateRange>("this_month")
  const [customStart, setCustomStart] = useState<string>("")
  const [customEnd, setCustomEnd] = useState<string>("")

  // Advanced Filters
  const [partyFilter, setPartyFilter] = useState<string>("all")
  const [productFilter, setProductFilter] = useState<string>("all")
  const [billClassFilter, setBillClassFilter] = useState<string>("all") // all, tax, rough, eway, credit_note, debit_note
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<string>("all") // all, paid, unpaid, partial

  // Column Visibility (using a set of hidden column IDs for simpler state)
  const [hiddenColumns, setHiddenColumns] = useState<Set<string>>(new Set())

  // Data Fetching
  const { data: salesData, isLoading: salesLoading } = useSales()
  const { data: purchasesData, isLoading: purchasesLoading } = usePurchases()
  const { data: taxesData, isLoading: taxesLoading } = useTaxBills()
  const { data: expensesData, isLoading: expensesLoading } = useExpenses()
  const { data: inventoryData } = useInventoryItems()

  const isLoading = salesLoading || purchasesLoading || taxesLoading || expensesLoading

  const handleModuleChange = (mod: ModuleType) => {
    setSelectedModule(mod)
    setReportLevel(mod === "expenses" ? "bill" : "bill")
    setPartyFilter("all")
    setProductFilter("all")
    setBillClassFilter("all")
    setPaymentStatusFilter("all")
    setHiddenColumns(new Set())
  }

  // 1. Base Data Selection
  const rawData = useMemo(() => {
    switch (selectedModule) {
      case "sales": return Array.isArray(salesData) ? salesData : []
      case "purchases": return Array.isArray(purchasesData) ? purchasesData : []
      case "taxes": return Array.isArray(taxesData) ? taxesData : []
      case "expenses": return Array.isArray(expensesData) ? expensesData : []
      default: return []
    }
  }, [selectedModule, salesData, purchasesData, taxesData, expensesData])

  // Extract date filter helper so it can be reused for overall metrics
  const isItemInDateRange = (item: any, range: DateRange, cStart: string, cEnd: string) => {
    if (range === "all_time") return true
    const itemDate = new Date(item.date || item.createdAt)
    if (isNaN(itemDate.getTime())) return true

    const now = new Date()
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const currentQuarter = Math.floor(today.getMonth() / 3)
    const quarterStart = new Date(today.getFullYear(), currentQuarter * 3, 1)

    switch (range) {
      case "today": return itemDate >= today
      case "this_week": {
        const firstDay = new Date(today)
        firstDay.setDate(today.getDate() - today.getDay())
        return itemDate >= firstDay
      }
      case "this_month":
        return itemDate.getFullYear() === today.getFullYear() && itemDate.getMonth() === today.getMonth()
      case "this_quarter":
        return itemDate >= quarterStart
      case "this_year":
        return itemDate.getFullYear() === today.getFullYear()
      case "custom":
        if (cStart && itemDate < new Date(cStart)) return false
        if (cEnd) {
          const end = new Date(cEnd)
          end.setHours(23, 59, 59, 999)
          if (itemDate > end) return false
        }
        return true
      default:
        return true
    }
  }

  // 2. Pre-Filtering (Date, Bill Class, Payment Status)
  const filteredBaseData = useMemo(() => {
    return rawData.filter((item: any) => {
      // Date Filter
      if (!isItemInDateRange(item, dateRange, customStart, customEnd)) return false

      // Bill Class Filter (for sales/purchases/taxes)
      if (selectedModule !== "expenses" && billClassFilter !== "all") {
        if (selectedModule === "taxes") {
          // For taxes, type could be eway, debit_note, credit_note based on the structure, but wait, taxes routes save type as 'sale'/'purchase' and expect activeTab. Actually we check if ewayBillNumber is present. 
          // In taxes route, credit_note is purchase, sale is sale. Let's just filter by what we can. Let's skip complex tax filter for now if not available easily.
        } else {
          if (item.billClass !== billClassFilter) return false
        }
      }

      // Payment Status Filter (for sales/purchases)
      if (selectedModule !== "expenses" && paymentStatusFilter !== "all" && selectedModule !== "taxes") {
        if (item.status !== paymentStatusFilter) return false
      }

      // Party Filter (if applied at bill level)
      if (partyFilter !== "all" && item.partyName !== partyFilter) return false

      return true
    })
  }, [rawData, dateRange, customStart, customEnd, billClassFilter, paymentStatusFilter, partyFilter, selectedModule])

  // Extract unique parties for filters
  const uniqueParties = useMemo(() => {
    const partyMap = new Map<string, { label: string, nameTamil?: string }>()
    rawData.forEach((item: any) => {
      const engName = item.partyName || item.party?.name;
      if (engName) {
        const tamilName = item.party?.nameTamil || "";
        partyMap.set(engName, { label: engName, nameTamil: tamilName });
      }
    })
    return Array.from(partyMap.entries()).map(([value, data]) => ({
      value,
      label: data.nameTamil ? `${data.label} - ${data.nameTamil}` : data.label,
      keywords: data.nameTamil ? [data.nameTamil, data.label] : [data.label]
    })).sort((a, b) => a.label.localeCompare(b.label))
  }, [rawData])

  // 3. Aggregation & Transformation based on Report Level
  const { aggregatedData, uniqueProducts } = useMemo(() => {
    let finalData: any[] = []
    const products = new Set<string>()

    if (selectedModule === "expenses") {
      finalData = filteredBaseData.map((e: any) => ({
        ...e,
        category: e.category?.name || "Uncategorized",
        paymentMode: e.paymentMode || "Cash"
      }))
      finalData.forEach(e => products.add(e.category))
    }
    else if (reportLevel === "bill") {
      finalData = filteredBaseData.map((b: any) => ({
        ...b,
        partyName: b.partyName || b.party?.name || "Cash",
        advancePaid: Number(b.amountPaid || 0),
        balanceDue: Number(b.totalAmount || 0) - Number(b.amountPaid || 0)
      }))
    }
    else if (reportLevel === "item") {
      filteredBaseData.forEach((b: any) => {
        if (b.items && Array.isArray(b.items)) {
          b.items.forEach((i: any) => {
            products.add(i.itemName)
            finalData.push({
              ...i,
              date: b.date,
              billNumber: b.billNumber,
              partyName: b.partyName || b.party?.name || "Cash",
              totalPrice: Number(i.totalPrice || (i.quantity * i.unitPrice))
            })
          })
        }
      })
    }
    else if (reportLevel === "party_ledger") {
      const ledgerMap = new Map<string, any>()
      filteredBaseData.forEach((b: any) => {
        const party = b.partyName || b.party?.name || "Cash"
        if (!ledgerMap.has(party)) {
          ledgerMap.set(party, { partyName: party, totalBilled: 0, totalPaid: 0, balanceDue: 0, billCount: 0 })
        }
        const state = ledgerMap.get(party)
        state.totalBilled += Number(b.totalAmount || 0)
        state.totalPaid += Number(b.amountPaid || 0)
        state.balanceDue += (Number(b.totalAmount || 0) - Number(b.amountPaid || 0))
        state.billCount += 1
      })
      finalData = Array.from(ledgerMap.values())
    }
    else if (reportLevel === "tax_summary") {
      const taxMap = new Map<string, any>()
      filteredBaseData.forEach((b: any) => {
        if (b.items && Array.isArray(b.items)) {
          b.items.forEach((i: any) => {
            const rate = Number(i.taxRate || 0)
            const taxBracket = rate + "%"
            // Group by bill ID + tax rate to make it transaction-level
            const key = b.id + "_" + rate
            if (!taxMap.has(key)) {
              taxMap.set(key, {
                id: key,
                date: b.date,
                billNumber: b.billNumber,
                partyName: b.partyName || b.party?.name || "Cash",
                taxRate: taxBracket,
                taxableAmount: 0,
                taxAmount: 0
              })
            }
            const state = taxMap.get(key)
            const taxable = Number(i.quantity * i.unitPrice)
            state.taxableAmount += taxable
            state.taxAmount += (taxable * rate / 100)
          })
        }
      })
      finalData = Array.from(taxMap.values())
    }
    else if (reportLevel === "hsn_summary") {
      const hsnMap = new Map<string, any>()
      filteredBaseData.forEach((b: any) => {
        if (b.items && Array.isArray(b.items)) {
          b.items.forEach((i: any) => {
            const code = i.hsnCode || "None"
            if (!hsnMap.has(code)) {
              hsnMap.set(code, { hsnCode: code, quantity: 0, taxableAmount: 0, taxAmount: 0 })
            }
            const state = hsnMap.get(code)
            const taxable = Number(i.quantity * i.unitPrice)
            const rate = Number(i.taxRate || 0)
            state.quantity += Number(i.quantity)
            state.taxableAmount += taxable
            state.taxAmount += (taxable * rate / 100)
          })
        }
      })
      finalData = Array.from(hsnMap.values())
    }

    // Apply product filter if applicable
    if (productFilter !== "all") {
      if (selectedModule === "expenses") {
        finalData = finalData.filter(d => d.category === productFilter)
      } else if (reportLevel === "item") {
        finalData = finalData.filter(d => d.itemName === productFilter)
      }
    }

    const uniqueProductOptions = Array.from(products).sort().map((name: any) => {
      // Find the product in inventory to get its Tamil name
      const invItem = inventoryData?.find((item: any) => item.name === name)
      const tamilName = invItem?.nameTamil || ""

      return {
        value: name,
        label: tamilName ? `${name} - ${tamilName}` : name,
        keywords: tamilName ? [tamilName, name] : [name]
      }
    })

    return { aggregatedData: finalData, uniqueProducts: uniqueProductOptions }
  }, [filteredBaseData, reportLevel, selectedModule, productFilter, inventoryData])

  // Sortable Header helper
  const SortableHeader = ({ column, title }: { column: any, title: string }) => (
    <Button variant="ghost" className="px-0 font-semibold hover:bg-transparent" onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}>
      {title} <ArrowUpDown className="ml-2 h-4 w-4" />
    </Button>
  )

  // 4. Columns Definition
  const { allColumns, exportMapping, searchKey } = useMemo(() => {
    const cols: any[] = []
    const mapping: Record<string, string> = {}
    let search = ""

    const addCol = (id: string, header: string, accessor: any, cell?: any) => {
      mapping[id] = header
      cols.push({
        id,
        accessorKey: typeof accessor === 'string' ? accessor : id,
        accessorFn: typeof accessor === 'function' ? accessor : undefined,
        header: ({ column }: any) => <SortableHeader column={column} title={header} />,
        cell: cell || (({ row }: any) => row.getValue(id) || "-"),
      })
    }

    const fmtMoney = (val: number) => "₹" + Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    const fmtDate = (val: string) => val ? formatDate(val) : "-"

    if (selectedModule === "expenses") {
      search = "description"
      addCol("date", "Date", (r: any) => fmtDate(r.date))
      addCol("category", "Category", "category")
      addCol("description", "Description", "description")
      addCol("paymentMode", "Mode", (r: any) => (r.paymentMode || "").toUpperCase())
      addCol("amount", "Amount", "amount", ({ row }: any) => fmtMoney(row.original.amount))
    }
    else if (reportLevel === "bill") {
      search = "partyName"
      addCol("date", "Date", (r: any) => fmtDate(r.date))
      addCol("billNumber", "Bill No", "billNumber")
      addCol("partyName", "Party Name", (r: any) => r.partyName || "Cash")
      addCol("billClass", "Class", "billClass", ({ row }: any) => (row.original.billClass || "").toUpperCase())
      addCol("subTotal", "SubTotal", "subTotal", ({ row }: any) => fmtMoney(row.original.subTotal))
      addCol("taxAmount", "Tax", "taxAmount", ({ row }: any) => fmtMoney(row.original.taxAmount))
      addCol("totalAmount", "Grand Total", "totalAmount", ({ row }: any) => <span className="font-bold">{fmtMoney(row.original.totalAmount)}</span>)
      addCol("advancePaid", "Advance", "advancePaid", ({ row }: any) => <span className="text-success font-medium">{fmtMoney(row.original.advancePaid)}</span>)
      addCol("balanceDue", "Balance", "balanceDue", ({ row }: any) => <span className="text-error font-medium">{fmtMoney(row.original.balanceDue)}</span>)
      addCol("status", "Status", "status", ({ row }: any) => (row.original.status || "Completed").toUpperCase())

      if (selectedModule === "taxes") {
        addCol("ewayBillNumber", "E-Way No", "ewayBillNumber")
        addCol("vehicleNumber", "Vehicle No", "vehicleNumber")
      }
    }
    else if (reportLevel === "item") {
      search = "itemName"
      addCol("date", "Date", (r: any) => fmtDate(r.date))
      addCol("billNumber", "Bill No", "billNumber")
      addCol("partyName", "Party Name", "partyName")
      addCol("itemName", "Product", "itemName")
      addCol("quantity", "Qty", "quantity")
      addCol("unitPrice", "Rate", "unitPrice", ({ row }: any) => fmtMoney(row.original.unitPrice))
      addCol("totalPrice", "Total", "totalPrice", ({ row }: any) => fmtMoney(row.original.totalPrice))
    }
    else if (reportLevel === "party_ledger") {
      search = "partyName"
      addCol("partyName", "Party Name", "partyName", ({ row }: any) => <span className="font-bold">{row.original.partyName}</span>)
      addCol("billCount", "Total Bills", "billCount")
      addCol("totalBilled", "Total Billed", "totalBilled", ({ row }: any) => fmtMoney(row.original.totalBilled))
      addCol("totalPaid", "Total Paid", "totalPaid", ({ row }: any) => <span className="text-success">{fmtMoney(row.original.totalPaid)}</span>)
      addCol("balanceDue", "Net Balance", "balanceDue", ({ row }: any) => <span className="text-error font-bold">{fmtMoney(row.original.balanceDue)}</span>)
    }
    else if (reportLevel === "tax_summary") {
      search = "partyName"
      addCol("date", "Date", (r: any) => fmtDate(r.date))
      addCol("billNumber", "Bill No", "billNumber")
      addCol("partyName", "Party Name", "partyName")
      addCol("taxRate", "Tax Bracket", "taxRate", ({ row }: any) => <span className="font-bold">{row.original.taxRate}</span>)
      addCol("taxableAmount", "Taxable Value", "taxableAmount", ({ row }: any) => fmtMoney(row.original.taxableAmount))
      addCol("taxAmount", "Tax Amount", "taxAmount", ({ row }: any) => fmtMoney(row.original.taxAmount))
    }
    else if (reportLevel === "hsn_summary") {
      search = "hsnCode"
      addCol("hsnCode", "HSN/SAC Code", "hsnCode", ({ row }: any) => <span className="font-bold">{row.original.hsnCode}</span>)
      addCol("quantity", "Total Qty", "quantity")
      addCol("taxableAmount", "Taxable Value", "taxableAmount", ({ row }: any) => fmtMoney(row.original.taxableAmount))
      addCol("taxAmount", "Tax Amount", "taxAmount", ({ row }: any) => fmtMoney(row.original.taxAmount))
    }

    return { allColumns: cols, exportMapping: mapping, searchKey: search }
  }, [selectedModule, reportLevel])

  // Filter columns by visibility state
  const visibleColumns = useMemo(() => {
    return allColumns.filter(c => !hiddenColumns.has(c.id))
  }, [allColumns, hiddenColumns])

  // 5. Global Metric Calculations
  const metrics = useMemo(() => {
    let totalRecords = aggregatedData.length
    let totalValue = 0
    let totalAdvance = 0
    let totalBalance = 0
    let totalTax = 0

    aggregatedData.forEach(r => {
      if (selectedModule === "expenses") {
        totalValue += Number(r.amount || 0)
      } else if (reportLevel === "bill") {
        totalValue += Number(r.totalAmount || 0)
        totalAdvance += Number(r.advancePaid || 0)
        totalBalance += Number(r.balanceDue || 0)
        totalTax += Number(r.taxAmount || 0)
      } else if (reportLevel === "item") {
        totalValue += Number(r.totalPrice || 0)
        totalTax += Number(r.taxAmount || ((r.quantity * r.unitPrice) * (r.taxRate || 0) / 100) || 0)
      } else if (reportLevel === "party_ledger") {
        totalValue += Number(r.totalBilled || 0)
        totalAdvance += Number(r.totalPaid || 0)
        totalBalance += Number(r.balanceDue || 0)
      } else if (reportLevel === "tax_summary" || reportLevel === "hsn_summary") {
        totalValue += Number(r.taxableAmount || 0)
        totalAdvance += Number(r.taxAmount || 0) // kept for backwards compat
        totalTax += Number(r.taxAmount || 0)
      }
    })
    return { totalRecords, totalValue, totalAdvance, totalBalance, totalTax }
  }, [aggregatedData, selectedModule, reportLevel])

  // Overall Business Metrics
  const overallMetrics = useMemo(() => {
    let totalSales = 0
    let totalPurchases = 0
    let totalExpenses = 0
    let totalTax = 0

    const filterByDate = (data: any[]) => {
      if (!Array.isArray(data)) return []
      return data.filter(item => isItemInDateRange(item, dateRange, customStart, customEnd))
    }

    const sData = filterByDate(salesData || [])
    const pData = filterByDate(purchasesData || [])
    const eData = filterByDate(expensesData || [])
    const tData = filterByDate(taxesData || [])

    sData.forEach((s: any) => totalSales += Number(s.totalAmount || 0))
    pData.forEach((p: any) => totalPurchases += Number(p.totalAmount || 0))
    eData.forEach((e: any) => totalExpenses += Number(e.amount || 0))
    tData.forEach((t: any) => totalTax += Number(t.taxAmount || 0))

    const netProfit = totalSales - totalPurchases - totalExpenses

    return { totalSales, totalPurchases, totalExpenses, totalTax, netProfit }
  }, [salesData, purchasesData, expensesData, taxesData, dateRange, customStart, customEnd])

  // 6. Exports
  const getExportRowData = (item: any) => {
    return visibleColumns.map(col => {
      // Find the accessor value
      let val = ""
      if (col.accessorFn) {
        val = col.accessorFn(item)
      } else if (col.accessorKey) {
        val = item[col.accessorKey]
      }

      // Formatting for export
      if (col.id === 'date') return formatDate(val)
      if (['amount', 'subTotal', 'taxAmount', 'totalAmount', 'advancePaid', 'balanceDue', 'unitPrice', 'totalPrice', 'totalBilled', 'totalPaid', 'taxableAmount'].includes(col.id)) {
        return Number(val || 0).toFixed(2)
      }
      if (typeof val === 'string') return val.toUpperCase()
      return val
    })
  }

  const exportHeaders = visibleColumns.map(c => exportMapping[c.id])

  const handleExportExcel = () => {
    try {
      const wb = XLSX.utils.book_new()
      const exportData = [
        [`Report: ${selectedModule.toUpperCase()} - ${reportLevel.toUpperCase().replace("_", " ")}`],
        [`Date Range: ${dateRange}`],
        [],
        exportHeaders,
        ...aggregatedData.map(getExportRowData),
        [],
        ["TOTALS", "", "", `Records: ${metrics.totalRecords}`, `Value: ${metrics.totalValue.toFixed(2)}`]
      ]

      const sheet = XLSX.utils.aoa_to_sheet(exportData)
      XLSX.utils.book_append_sheet(wb, sheet, "Report")

      XLSX.writeFile(wb, `${selectedModule}_${reportLevel}_${dateRange}.xlsx`)
      toast({ title: "Excel Exported Successfully", variant: "success" })
    } catch (e) {
      toast({ title: "Export Failed", variant: "destructive" })
    }
  }

  const handleExportPDF = () => {
    try {
      const doc = new jsPDF()

      doc.setFontSize(18)
      doc.text("Custom Report", 14, 20)
      doc.setFontSize(10)
      doc.setTextColor(100)
      doc.text(`Module: ${selectedModule.toUpperCase()} | Type: ${reportLevel.toUpperCase().replace("_", " ")} | Range: ${dateRange}`, 14, 28)

      autoTable(doc, {
        startY: 35,
        head: [exportHeaders],
        body: aggregatedData.map(getExportRowData),
        theme: "striped",
        headStyles: { fillColor: [71, 28, 168] },
        styles: { fontSize: 8 },
      })

      doc.save(`${selectedModule}_${reportLevel}.pdf`)
      toast({ title: "PDF Exported Successfully", variant: "success" })
    } catch (e) {
      toast({ title: "PDF Export Failed", variant: "destructive" })
    }
  }

  const handlePrintReport = () => {
    const printContent = document.getElementById("report-print-area")
    if (printContent) {
      const originalContents = document.body.innerHTML
      document.body.innerHTML = printContent.innerHTML
      window.print()
      document.body.innerHTML = originalContents
      window.location.reload()
    }
  }

  const toggleColumn = (colId: string) => {
    setHiddenColumns(prev => {
      const next = new Set(prev)
      if (next.has(colId)) next.delete(colId)
      else next.add(colId)
      return next
    })
  }

  return (
    <div className="space-y-6 pb-20">
      <PageHeader title="Report & Analytics Center" description="Comprehensive ERP-grade reporting for all your business modules." />

      {/* Overall Business Summary */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
          <h2 className="text-lg font-bold text-text-primary">Overall Business Summary</h2>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={dateRange} onValueChange={(val: any) => setDateRange(val)}>
              <SelectTrigger className="h-10 bg-white w-44 font-medium">
                <SelectValue placeholder="Date Range" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="today">Today</SelectItem>
                <SelectItem value="this_week">This Week</SelectItem>
                <SelectItem value="this_month">This Month</SelectItem>
                <SelectItem value="this_quarter">This Quarter</SelectItem>
                <SelectItem value="this_year">This Year</SelectItem>
                <SelectItem value="all_time">All Time</SelectItem>
                <SelectItem value="custom">Custom Range</SelectItem>
              </SelectContent>
            </Select>

            {dateRange === "custom" && (
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  className="h-10 rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                />
                <span className="text-sm text-text-muted">to</span>
                <input
                  type="date"
                  className="h-10 rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                />
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          <Card className="bg-white border-border shadow-sm">
            <CardContent className="p-4 flex flex-col justify-center">
              <span className="text-xs text-text-muted font-bold uppercase tracking-wider">Total Sales</span>
              <span className="text-2xl font-bold text-primary">₹{overallMetrics.totalSales.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </CardContent>
          </Card>
          <Card className="bg-white border-border shadow-sm">
            <CardContent className="p-4 flex flex-col justify-center">
              <span className="text-xs text-text-muted font-bold uppercase tracking-wider">Total Purchases</span>
              <span className="text-2xl font-bold text-text">₹{overallMetrics.totalPurchases.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </CardContent>
          </Card>
          <Card className="bg-white border-border shadow-sm">
            <CardContent className="p-4 flex flex-col justify-center">
              <span className="text-xs text-text-muted font-bold uppercase tracking-wider">Total Expenses</span>
              <span className="text-2xl font-bold text-text">₹{overallMetrics.totalExpenses.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </CardContent>
          </Card>
          <Card className="bg-white border-border shadow-sm">
            <CardContent className="p-4 flex flex-col justify-center">
              <span className="text-xs text-text-muted font-bold uppercase tracking-wider">Total Tax</span>
              <span className="text-2xl font-bold text-warning">₹{overallMetrics.totalTax.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </CardContent>
          </Card>
          <Card className="bg-white border-border shadow-sm xl:col-span-1 lg:col-span-2 col-span-2">
            <CardContent className="p-4 flex flex-col justify-center">
              <span className="text-xs text-text-muted font-bold uppercase tracking-wider">Net Profit / Loss</span>
              <span className={cn("text-2xl font-bold", overallMetrics.netProfit >= 0 ? "text-success" : "text-error")}>
                {overallMetrics.netProfit >= 0 ? "+" : "-"}₹{Math.abs(overallMetrics.netProfit).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Module Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border pb-4">
        {(["sales", "purchases", "taxes", "expenses"] as ModuleType[]).map(mod => (
          <Button
            key={mod}
            variant={selectedModule === mod ? "default" : "outline"}
            onClick={() => handleModuleChange(mod)}
            className="capitalize px-6"
          >
            {mod}
          </Button>
        ))}
      </div>

      {/* Top Metrics Cards */}
      <div className={cn("grid grid-cols-2 gap-4", selectedModule === "taxes" ? "md:grid-cols-3" : "md:grid-cols-4")}>
        <Card className="bg-white border-border shadow-sm">
          <CardContent className="p-4 flex flex-col justify-center">
            <span className="text-xs text-text-muted font-bold uppercase tracking-wider">Total Quantity</span>
            <span className="text-2xl font-bold text-text">{metrics.totalRecords}</span>
          </CardContent>
        </Card>
        <Card className="bg-white border-border shadow-sm">
          <CardContent className="p-4 flex flex-col justify-center">
            <span className="text-xs text-text-muted font-bold uppercase tracking-wider">
              {reportLevel.includes("tax") || reportLevel.includes("hsn") ? "Total Taxable" : "Total Rate"}
            </span>
            <span className="text-2xl font-bold text-primary">
              ₹{metrics.totalValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </CardContent>
        </Card>

        {/* Only show Advance/Balance for Bills and Party Ledger */}
        {(reportLevel === "bill" || reportLevel === "party_ledger") && selectedModule !== "expenses" && selectedModule !== "taxes" && (
          <>
            <Card className="bg-white border-border shadow-sm">
              <CardContent className="p-4 flex flex-col justify-center">
                <span className="text-xs text-text-muted font-bold uppercase tracking-wider">
                  {reportLevel === "party_ledger" ? "Total Paid/Received" : "Total Advance"}
                </span>
                <span className="text-2xl font-bold text-success">
                  ₹{metrics.totalAdvance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </CardContent>
            </Card>
            <Card className="bg-white border-border shadow-sm">
              <CardContent className="p-4 flex flex-col justify-center">
                <span className="text-xs text-text-muted font-bold uppercase tracking-wider">Net Balance Due</span>
                <span className="text-2xl font-bold text-error">
                  ₹{metrics.totalBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </CardContent>
            </Card>
          </>
        )}

        {/* For Tax Reports AND Taxes Module */}
        {(selectedModule === "taxes" || reportLevel === "tax_summary" || reportLevel === "hsn_summary") && (
          <Card className="bg-white border-border shadow-sm">
            <CardContent className="p-4 flex flex-col justify-center">
              <span className="text-xs text-text-muted font-bold uppercase tracking-wider">Total Tax Amount</span>
              <span className="text-2xl font-bold text-warning">
                ₹{metrics.totalTax.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Data Section */}
      <Card className="bg-surface border-border shadow-sm">
        <CardContent className="p-4 sm:p-6">
          <DataTable
            columns={visibleColumns}
            data={aggregatedData}
            searchKey={searchKey}
            searchPlaceholder={`Search ${searchKey.replace("Name", "")}...`}
            density="compact"
            toolbar={
              <div className="flex flex-wrap items-center justify-start xl:justify-end gap-2 w-full">
                {selectedModule !== "expenses" && (
                  <Select value={reportLevel} onValueChange={(val: any) => setReportLevel(val)}>
                    <SelectTrigger className="h-10 bg-white w-44 font-medium shrink-0">
                      <SelectValue placeholder="Report Level" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="bill">Bill-Wise Summary</SelectItem>
                      <SelectItem value="item">Product-Wise Detail</SelectItem>
                      <SelectItem value="party_ledger">Party Ledger Summary</SelectItem>
                      <SelectItem value="tax_summary">Tax/GST Breakdown</SelectItem>
                      <SelectItem value="hsn_summary">HSN/SAC Summary</SelectItem>
                    </SelectContent>
                  </Select>
                )}


                {(selectedModule === "sales" || selectedModule === "purchases") && reportLevel === "bill" && (
                  <>
                    <Select value={billClassFilter} onValueChange={setBillClassFilter}>
                      <SelectTrigger className="h-10 bg-white w-32 shrink-0">
                        <SelectValue placeholder="Bill Type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Types</SelectItem>
                        <SelectItem value="tax">Tax Invoices</SelectItem>
                        <SelectItem value="rough">Estimates / Rough</SelectItem>
                      </SelectContent>
                    </Select>

                    <Select value={paymentStatusFilter} onValueChange={setPaymentStatusFilter}>
                      <SelectTrigger className="h-10 bg-white w-36 shrink-0">
                        <SelectValue placeholder="Payment Status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Statuses</SelectItem>
                        <SelectItem value="paid">Fully Paid</SelectItem>
                        <SelectItem value="partial">Partially Paid</SelectItem>
                        <SelectItem value="unpaid">Unpaid / Pending</SelectItem>
                      </SelectContent>
                    </Select>
                  </>
                )}

                {uniqueParties.length > 0 && selectedModule !== "expenses" && reportLevel !== "party_ledger" && (
                  <div className="w-56 shrink-0">
                    <Combobox
                      options={[{ value: "all", label: "-- All Parties --", keywords: ["all", "parties"] }, ...uniqueParties]}
                      value={partyFilter}
                      onChange={(val) => setPartyFilter(val || "all")}
                      placeholder="Search Party..."
                      className="h-10 bg-white"
                    />
                  </div>
                )}

                {uniqueProducts.length > 0 && reportLevel === "item" && (
                  <div className="w-56 shrink-0">
                    <Combobox
                      options={[{ value: "all", label: "-- All Products --", keywords: ["all", "products"] }, ...uniqueProducts]}
                      value={productFilter}
                      onChange={(val) => setProductFilter(val || "all")}
                      placeholder="Search Product..."
                      className="h-10 bg-white"
                    />
                  </div>
                )}

                {/* Actions (Column Chooser & Exports) */}
                <div className="flex items-center gap-2 shrink-0 ml-auto xl:ml-0">
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" size="sm" className="h-10 px-3">
                        <Columns className="mr-2 h-4 w-4" /> Columns
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-56 p-3" align="end">
                      <div className="space-y-2">
                        <h4 className="font-semibold text-sm mb-3">Toggle Columns</h4>
                        {allColumns.map(col => (
                          <div key={col.id} className="flex items-center space-x-2">
                            <Checkbox
                              id={`col-${col.id}`}
                              checked={!hiddenColumns.has(col.id)}
                              onCheckedChange={() => toggleColumn(col.id)}
                            />
                            <Label htmlFor={`col-${col.id}`} className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                              {exportMapping[col.id]}
                            </Label>
                          </div>
                        ))}
                      </div>
                    </PopoverContent>
                  </Popover>

                  <Button variant="outline" size="sm" onClick={handleExportExcel} disabled={isLoading || aggregatedData.length === 0} className="h-10 px-3 border-success text-success hover:bg-success/10">
                    <FileSpreadsheet className="mr-2 h-4 w-4" /> Excel
                  </Button>
                  <Button variant="outline" size="sm" onClick={handleExportPDF} disabled={isLoading || aggregatedData.length === 0} className="h-10 px-3 border-error text-error hover:bg-error/10">
                    <FileText className="mr-2 h-4 w-4" /> PDF
                  </Button>
                  <Button variant="default" size="sm" onClick={handlePrintReport} disabled={isLoading || aggregatedData.length === 0} className="h-10 px-3">
                    Print
                  </Button>
                </div>
              </div>
            }
          />
        </CardContent>
      </Card>

      {/* Hidden Print Area */}
      <div id="report-print-area" className="hidden">
        <div className="p-8">
          <h1 className="text-2xl font-bold mb-2">Report: {selectedModule.toUpperCase()}</h1>
          <h2 className="text-lg font-semibold mb-4 text-gray-700">{reportLevel.toUpperCase().replace("_", " ")}</h2>
          <div className="mb-6 text-sm text-gray-600">
            <p><strong>Date Range:</strong> {dateRange}</p>
            {partyFilter !== "all" && <p><strong>Party:</strong> {partyFilter}</p>}
            {billClassFilter !== "all" && <p><strong>Bill Type:</strong> {billClassFilter}</p>}
            {paymentStatusFilter !== "all" && <p><strong>Status:</strong> {paymentStatusFilter}</p>}
          </div>

          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b-2 border-black">
                {exportHeaders.map((h, i) => (
                  <th key={i} className="py-2 px-1 font-bold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {aggregatedData.map((row, i) => (
                <tr key={i} className="border-b border-gray-300">
                  {getExportRowData(row).map((cell: any, j: number) => (
                    <td key={j} className="py-2 px-1">{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="font-bold border-t-2 border-black bg-gray-50">
                <td className="py-3 px-1" colSpan={exportHeaders.length > 3 ? exportHeaders.length - 2 : 1}>TOTALS</td>
                <td className="py-3 px-1">{metrics.totalRecords} Records</td>
                <td className="py-3 px-1">₹{metrics.totalValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  )
}
