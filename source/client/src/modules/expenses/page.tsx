import { useState, useEffect, useMemo } from "react"
import { Plus, BarChart3, List, Edit, Trash2, ChevronDown } from "lucide-react"

import { Button } from "@/components/ui/button"
import { DataTable } from "@/components/ui/data-table"
import { Label } from "@/components/ui/label"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { usePageStore } from "@/stores/page"
import { Combobox } from "@/components/ui/combobox"
import { FloatingInput } from "@/components/ui/floating-input"
import { Input } from "@/components/ui/input"
import { useExpenses, useCreateExpense, useUpdateExpense, useDeleteExpense, useExpenseSummaryByCategory, useExpenseSummaryByMonth, useExpenseCategories, useExpenseDescriptions } from "./api"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { useHistoryFilterSort } from "@/hooks/useHistoryFilterSort"
import { HistoryFilterBar } from "@/components/templates/HistoryFilterBar"
import { useToast } from "@/hooks/use-toast"
import { cn, parseMonetary , formatDate} from "@/lib/utils"

export function ExpensesPage() {
  const [activeTab, setActiveTab] = useState<"tracker" | "reports" | null>("tracker")

  const setTitle = usePageStore(state => state.setTitle)
  useEffect(() => {
    setTitle("Expenses")
    return () => setTitle("")
  }, [setTitle])

  return (
    <div className="space-y-4 pb-24">
      {/* Unified Header & Form Controls */}
      <Card className="bg-surface border-border shadow-sm">
        <CardContent className="p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h3 className="font-semibold text-lg flex items-center gap-2">
              Expenses
            </h3>
            
            <div className="flex flex-wrap items-center gap-4">
              <div className="hidden lg:flex gap-1 bg-surface p-1 rounded-md border border-border shadow-sm">
                <Button 
                  variant={activeTab === "tracker" ? "default" : "ghost"} 
                  size="sm"
                  onClick={() => setActiveTab("tracker")}
                  className="h-7 text-xs px-3"
                >
                  <List className="h-3 w-3 mr-2" /> Tracker
                </Button>
                <Button 
                  variant={activeTab === "reports" ? "default" : "ghost"} 
                  size="sm"
                  onClick={() => setActiveTab("reports")}
                  className="h-7 text-xs px-3"
                >
                  <BarChart3 className="h-3 w-3 mr-2" /> Reports
                </Button>
              </div>
            </div>
          </div>
          
          <div className="hidden lg:block">
            {activeTab === "tracker" && (
              <>
                <hr className="border-border my-4" />
                <ExpenseTrackerForm />
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Mobile Accordion Layout */}
      <div className="flex flex-col gap-3 lg:hidden">
        <Card className="overflow-hidden border-border/50">
          <div 
            className={cn("p-4 flex items-center justify-between font-medium cursor-pointer transition-colors", activeTab === "tracker" ? "bg-primary/5" : "hover:bg-bg")}
            onClick={() => setActiveTab(activeTab === "tracker" ? null : "tracker")}
          >
            <div className="flex items-center gap-3">
              <List className={cn("w-5 h-5", activeTab === "tracker" ? "text-primary" : "text-text-muted")} />
              <span className={activeTab === "tracker" ? "text-primary font-semibold" : "text-text-primary"}>Tracker</span>
            </div>
            <ChevronDown className={cn("w-5 h-5 text-text-muted transition-transform duration-300", activeTab === "tracker" && "rotate-180 text-primary")} />
          </div>
          <div className={cn("grid transition-all duration-300 ease-in-out", activeTab === "tracker" ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
            <div className="overflow-hidden">
              <div className="p-4 pt-0 border-t border-border/20 bg-surface">
                {activeTab === "tracker" && (
                  <div className="space-y-6 pt-4">
                    <ExpenseTrackerForm />
                    <ExpenseTrackerTable />
                  </div>
                )}
              </div>
            </div>
          </div>
        </Card>

        <Card className="overflow-hidden border-border/50">
          <div 
            className={cn("p-4 flex items-center justify-between font-medium cursor-pointer transition-colors", activeTab === "reports" ? "bg-primary/5" : "hover:bg-bg")}
            onClick={() => setActiveTab(activeTab === "reports" ? null : "reports")}
          >
            <div className="flex items-center gap-3">
              <BarChart3 className={cn("w-5 h-5", activeTab === "reports" ? "text-primary" : "text-text-muted")} />
              <span className={activeTab === "reports" ? "text-primary font-semibold" : "text-text-primary"}>Reports</span>
            </div>
            <ChevronDown className={cn("w-5 h-5 text-text-muted transition-transform duration-300", activeTab === "reports" && "rotate-180 text-primary")} />
          </div>
          <div className={cn("grid transition-all duration-300 ease-in-out", activeTab === "reports" ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
            <div className="overflow-hidden">
              <div className="p-4 pt-0 border-t border-border/20 bg-surface">
                {activeTab === "reports" && (
                  <div className="pt-4">
                    <ExpenseReportsView />
                  </div>
                )}
              </div>
            </div>
          </div>
        </Card>
      </div>

      <div className="hidden lg:block">
        {activeTab === "tracker" ? <ExpenseTrackerTable /> : (activeTab === "reports" ? <ExpenseReportsView /> : null)}
      </div>
    </div>
  )
}

function ExpenseTrackerForm() {
  const { mutateAsync: createExpense, isPending } = useCreateExpense()
  const { data: rawCategories } = useExpenseCategories()
  const { data: descriptionSuggestions } = useExpenseDescriptions()
  const { toast } = useToast()

  const [description, setDescription] = useState("")
  const [categoryId, setCategoryId] = useState("")
  const [formEnglishMode, setFormEnglishMode] = useState(false)

  const formCategoryOptions = useMemo(() => {
    if (!rawCategories || !Array.isArray(rawCategories)) return []
    return rawCategories.map((c: any) => ({
      value: c.id,
      label: formEnglishMode ? c.name : (c.nameTamil || c.name),
      keywords: [c.name, c.nameTamil].filter(Boolean)
    }))
  }, [rawCategories, formEnglishMode])

  const handleDescriptionChange = (val: string) => {
    setDescription(val)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!categoryId) {
      toast({ title: "Please select a category", variant: "destructive" })
      return
    }
    const formData = new FormData(e.target as HTMLFormElement)
    try {
      await createExpense({
        date: new Date(formData.get("date") as string),
        categoryId: categoryId,
        description: description,
        amount: formData.get("amount") as string,
        paymentMode: formData.get("paymentMode") as any,
      })
      toast({ title: "Expense logged successfully", variant: "success" })
      setDescription("")
      setCategoryId("")
      ;(e.target as HTMLFormElement).reset()
    } catch (error) {
      toast({ title: "Failed to log expense", variant: "destructive" })
    }
  }

  return (
    <form onSubmit={handleSave} className="flex flex-wrap gap-1.5 sm:gap-2 items-center">
      <div className="grow basis-[calc(50%-5px)] sm:basis-[130px]">
        <FloatingInput variant="standard" label="Date" placeholder="Date" name="date" type="date" defaultValue={new Date().toISOString().split("T")[0]} required />
      </div>
      
      <div className="grow basis-[calc(50%-5px)] sm:basis-[150px]">
        <Combobox
          options={formCategoryOptions}
          value={categoryId}
          onChange={(val) => setCategoryId(val)}
          placeholder="Category"
          className="h-8 min-h-[32px] text-xs bg-bg"
          englishMode={formEnglishMode}
        />
      </div>

      <div className="grow basis-[100%] sm:basis-[280px]">
        <FloatingInput englishMode={formEnglishMode} variant="standard"
          label={formEnglishMode ? "Description" : "Description (Tamil)"} placeholder={formEnglishMode ? "Description" : "Description (Tamil)"}
          name="description"
          value={description}
          onChange={(e) => handleDescriptionChange(e.target.value)}
          list="expense-descriptions-list"
          required
        />
        <datalist id="expense-descriptions-list">
          {descriptionSuggestions?.map((item: string, idx: number) => (
            <option key={idx} value={item} />
          ))}
        </datalist>
      </div>

      <div className="grow basis-[calc(50%-5px)] sm:basis-[120px]">
        <FloatingInput variant="standard" label="Amount (₹)" placeholder="Amount (₹)" name="amount" type="number" isMonetary={true} min="0" required />
      </div>

      <div className="grow basis-[calc(50%-5px)] sm:basis-[130px]">
        <Select name="paymentMode" required>
          <SelectTrigger className="bg-bg rounded-md border border-border px-2 py-1 h-8 min-h-[32px] text-xs shadow-sm focus:ring-2 focus:ring-accent-orange/30 w-full transition-all duration-200">
            <SelectValue placeholder="Payment Mode" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="cash">Cash</SelectItem>
            <SelectItem value="upi">UPI</SelectItem>
            <SelectItem value="bank">Bank Transfer</SelectItem>
            <SelectItem value="card">Card</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="shrink-0 w-full sm:w-auto ml-auto flex items-center gap-2">
        <div className="flex items-center gap-1.5 px-2.5 bg-surface border border-border rounded-md h-9 sm:h-8">
          <Label htmlFor="english-mode-inline" className="text-[11px] font-medium whitespace-nowrap cursor-pointer">{formEnglishMode ? "English" : "தமிழ்"}</Label>
          <Switch id="english-mode-inline" checked={formEnglishMode} onCheckedChange={setFormEnglishMode} className="scale-75" />
        </div>
        <Button type="submit" disabled={isPending} className="h-9 sm:h-8 w-full rounded-md font-medium text-xs sm:text-[13px] px-5">
          <Plus className="mr-1.5 h-3.5 w-3.5" /> Add Expense
        </Button>
      </div>
    </form>
  )
}

function ExpenseTrackerTable() {
  const { data: expenses, isLoading } = useExpenses()
  const [tableEnglishMode, setTableEnglishMode] = useState(false)
  const { data: rawCategories } = useExpenseCategories()

  const categoryOptions = useMemo(() => {
    if (!rawCategories || !Array.isArray(rawCategories)) return []
    return rawCategories.map((c: any) => ({
      value: c.id,
      label: tableEnglishMode ? c.name : (c.nameTamil || c.name),
      keywords: [c.name, c.nameTamil].filter(Boolean)
    }))
  }, [rawCategories, tableEnglishMode])

  const filterSortProps = useHistoryFilterSort(expenses)

  const columns = [
    { accessorKey: "date", header: "Date", cell: ({ row }: any) => formatDate(row.original.date) },
    { 
      accessorKey: "category", 
      header: "Category", 
      cell: ({ row }: any) => {
        const cat = row.original.category
        if (!cat) return "Uncategorized"
        return tableEnglishMode ? cat.name : (cat.nameTamil || cat.name)
      } 
    },
    { accessorKey: "description", header: "Description" },
    { accessorKey: "paymentMode", header: "Payment Mode", cell: ({ row }: any) => (row.original.paymentMode || "unknown").toUpperCase() },
    { accessorKey: "amount", header: "Amount (₹)", cell: ({ row }: any) => `₹${parseMonetary(row.original.amount).toFixed(2)}` },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }: any) => <ExpenseActions expense={row.original} />
    }
  ]

  return (
    <div className="bg-surface rounded-md border border-border shadow-sm overflow-hidden">
      {isLoading ? (
        <div className="p-8 space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : (
        <div className="p-4 sm:p-6">
          <DataTable 
            columns={columns} 
            data={filterSortProps.filteredAndSortedData} 
            searchKey="description"
            searchPlaceholder="Search descriptions..."
            density="compact"
            toolbar={(
              <div className="flex flex-wrap items-center gap-2 w-full">
                <div className="flex-1 min-w-[200px]">
                  <HistoryFilterBar 
                    {...filterSortProps}
                    uniqueItems={categoryOptions}
                    uniqueParties={[]}
                  />
                </div>
                <div className="flex items-center gap-1.5 px-2.5 bg-surface border border-border rounded-md h-8 shrink-0">
                  <Label htmlFor="table-english-mode" className="text-[11px] font-medium whitespace-nowrap cursor-pointer">
                    {tableEnglishMode ? "English" : "தமிழ்"}
                  </Label>
                  <Switch id="table-english-mode" checked={tableEnglishMode} onCheckedChange={setTableEnglishMode} className="scale-75" />
                </div>
              </div>
            )}
          />
        </div>
      )}
    </div>
  )
}

function ExpenseActions({ expense }: { expense: any }) {
  const { mutateAsync: deleteExpense, isPending: isDeleting } = useDeleteExpense()
  const { toast } = useToast()

  const handleDelete = async () => {
    if (confirm("Are you sure you want to delete this expense?")) {
      try {
        await deleteExpense(expense.id)
        toast({ title: "Expense deleted successfully", variant: "success" })
      } catch (error) {
        toast({ title: "Failed to delete expense", variant: "destructive" })
      }
    }
  }

  return (
    <div className="flex items-center justify-end gap-2">
      <EditExpenseDialog expense={expense} />
      <Button variant="ghost" size="icon" onClick={handleDelete} disabled={isDeleting} className="h-8 w-8 text-text-muted hover:text-error transition-colors">
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
  )
}

function EditExpenseDialog({ expense }: { expense: any }) {
  const [open, setOpen] = useState(false)
  const [description, setDescription] = useState(expense.description || "")
  const [formEnglishMode, setFormEnglishMode] = useState(false)

  const { mutateAsync: updateExpense, isPending } = useUpdateExpense()
  const { toast } = useToast()

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const formData = new FormData(e.target as HTMLFormElement)
    try {
      await updateExpense({
        id: expense.id,
        payload: {
          date: new Date(formData.get("date") as string),
          categoryId: formData.get("category") as string,
          description: description,
          amount: formData.get("amount") as string,
          paymentMode: formData.get("paymentMode") as any,
        }
      })
      toast({ title: "Expense updated", variant: "success" })
      setOpen(false)
    } catch (error) {
      toast({ title: "Failed to update expense", variant: "destructive" })
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8 text-text-muted hover:text-primary transition-colors">
          <Edit className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent 
        className="sm:max-w-[425px]"
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader className="flex flex-row items-center justify-between pr-6">
          <DialogTitle>Edit Expense</DialogTitle>
          <div className="flex items-center gap-1.5 ml-2">
            <Label htmlFor="english-mode-modal-edit" className="text-[11px] font-medium whitespace-nowrap cursor-pointer">{formEnglishMode ? "English" : "தமிழ்"}</Label>
            <Switch id="english-mode-modal-edit" checked={formEnglishMode} onCheckedChange={setFormEnglishMode} className="scale-75" />
          </div>
        </DialogHeader>
        <form 
          onSubmit={handleSave} 
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
            }
          }}
          className="flex flex-col gap-4 pt-4"
        >
          <FloatingInput variant="standard" label="Date" placeholder="Date" name="date" type="date" defaultValue={new Date(expense.date).toISOString().split("T")[0]} required />
          
          <div className="pt-2">
            <span className="text-[10px] text-text-muted mb-1 block">Category</span>
            <Select name="category" defaultValue={expense.categoryId} required>
              <SelectTrigger className="bg-bg rounded-md border border-border px-2 py-1 h-8 min-h-[32px] text-sm shadow-sm focus:ring-2 focus:ring-accent-orange/30 w-full transition-all duration-200">
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Rent">Rent</SelectItem>
                <SelectItem value="Salary">Salary</SelectItem>
                <SelectItem value="Utilities">Utilities</SelectItem>
                <SelectItem value="Transport">Transport</SelectItem>
                <SelectItem value="Miscellaneous">Miscellaneous</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <FloatingInput englishMode={formEnglishMode} 
            variant="standard"
            label={formEnglishMode ? "Description" : "Description (Tamil)"} placeholder={formEnglishMode ? "Description" : "Description (Tamil)"}
            name="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
          />

          <FloatingInput variant="standard" label="Amount (₹)" placeholder="Amount (₹)" name="amount" type="number" isMonetary={true} min="0" defaultValue={expense.amount} required />

          <div className="pt-2 mb-2">
            <span className="text-[10px] text-text-muted mb-1 block">Payment Mode</span>
            <Select name="paymentMode" defaultValue={expense.paymentMode} required>
              <SelectTrigger className="bg-bg rounded-md border border-border px-2 py-1 h-8 min-h-[32px] text-sm shadow-sm focus:ring-2 focus:ring-accent-orange/30 w-full transition-all duration-200">
                <SelectValue placeholder="Select mode" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="cash">Cash</SelectItem>
                <SelectItem value="upi">UPI</SelectItem>
                <SelectItem value="bank">Bank Transfer</SelectItem>
                <SelectItem value="card">Card</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button type="submit" className="w-full h-10" disabled={isPending}>
            Save Changes
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function ExpenseReportsView() {
  const { data: catSummary, isLoading: catLoading } = useExpenseSummaryByCategory()
  const { data: monthSummary, isLoading: monthLoading } = useExpenseSummaryByMonth()

  return (
    <div className="grid md:grid-cols-2 gap-6">
      <Card>
        <CardContent className="pt-6">
          <h3 className="font-semibold text-lg mb-4">Summary by Category</h3>
          {catLoading ? <Skeleton className="h-48 w-full" /> : (
            <div className="space-y-4">
              {Array.isArray(catSummary) && catSummary.map((item: any) => (
                <div key={item.category} className="flex justify-between border-b pb-2">
                  <span>{item.category} <span className="text-xs text-text-muted">({item.count} entries)</span></span>
                  <span className="font-medium">₹{parseMonetary(item.totalAmount).toFixed(2)}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6">
          <h3 className="font-semibold text-lg mb-4">Summary by Month</h3>
          {monthLoading ? <Skeleton className="h-48 w-full" /> : (
            <div className="space-y-4">
              {Array.isArray(monthSummary) && monthSummary.map((item: any) => (
                <div key={item.month} className="flex justify-between border-b pb-2">
                  <span>{item.month} <span className="text-xs text-text-muted">({item.count} entries)</span></span>
                  <span className="font-medium">₹{parseMonetary(item.totalAmount).toFixed(2)}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
