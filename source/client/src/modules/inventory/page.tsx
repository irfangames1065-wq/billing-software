import { useState, useEffect } from "react"
import { Plus, Edit, Trash2, ChevronDown } from "lucide-react"

import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/layout/PageHeader"
import { DataTable } from "@/components/ui/data-table"
import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { useInventoryItems } from "./api"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useCreateInventoryItem, useUpdateInventoryItem, useDeleteInventoryItem, useInventoryCategories } from "./api"
import { useToast } from "@/hooks/use-toast"
import { parseMonetary } from "@/lib/utils"
import { FloatingInput } from "@/components/ui/floating-input"

import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

export function InventoryListPage() {
  const { data: items, isLoading } = useInventoryItems()
  const [activeTab, setActiveTab] = useState<"purchase" | "sales" | null>("purchase")

  const columns = [
    { accessorKey: "name", header: "Item Name" },
    { accessorKey: "hsnCode", header: "HSN Code" },
    { accessorKey: "unit", header: "Unit" },
    { 
      accessorKey: "retailPrice", 
      header: "Retail Price",
      cell: ({ row }: any) => `₹${parseMonetary(row.original.retailPrice).toFixed(2)}`
    },
    { 
      accessorKey: "taxRate", 
      header: "GST (%)",
      cell: ({ row }: any) => `${Number(row.original.taxRate || 0)}%`
    },
    {
      accessorKey: "stockQuantity",
      header: "Current Stock",
      cell: ({ row }: any) => {
        const qty = Number(row.original.stockQuantity)
        const alert = Number(row.original.lowStockAlert)
        if (qty <= 0) return <Badge variant="destructive">{qty} (Out of Stock)</Badge>
        if (qty <= alert) return <Badge variant="warning">{qty} (Low)</Badge>
        return <Badge variant="success">{qty}</Badge>
      },
    },
    {
      id: "actions",
      cell: ({ row }: any) => {
        const item = row.original
        return <ItemActions item={item} />
      },
    },
  ]

  const renderTable = (tab: "purchase" | "sales") => {
    const currentColumns = [...columns]
    if (tab === "purchase") {
      currentColumns.splice(4, 0, {
        accessorKey: "wholesalePrice", 
        header: "Wholesale",
        cell: ({ row }: any) => `₹${parseMonetary(row.original.wholesalePrice).toFixed(2)}`
      },)
    }

    const filteredItems = Array.isArray(items) ? items.filter((i: any) => {
      return i.itemType === (tab === "sales" ? "sale" : "purchase")
    }) : []

    if (isLoading) {
      return (
        <div className="p-4 sm:p-8 space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      )
    }

    return (
      <DataTable 
        columns={currentColumns} 
        data={filteredItems} 
        searchKey="name"
        searchPlaceholder={`Search ${tab} items...`}
      />
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <PageHeader
          title="Master Inventory"
          description="Unified view of all stock items across purchase and sales."
          action={null}
        />
        <ItemDialog activeTab={activeTab === "sales" ? "sales" : "purchase"}  />
      </div>

      {/* Mobile Accordion Layout */}
      <div className="flex flex-col gap-3 lg:hidden">
        {(["purchase", "sales"] as const).map((tab) => {
          const isActive = activeTab === tab;
          return (
            <Card key={tab} className="overflow-hidden border-border/50">
              <div 
                className={cn("p-4 flex items-center justify-between font-medium cursor-pointer transition-colors capitalize", isActive ? "bg-primary/5" : "hover:bg-bg")}
                onClick={() => setActiveTab(isActive ? null : tab)}
              >
                <span className={isActive ? "text-primary font-semibold" : "text-text-primary"}>{tab} Items</span>
                <ChevronDown className={cn("w-5 h-5 text-text-muted transition-transform duration-300", isActive && "rotate-180 text-primary")} />
              </div>
              <div className={cn("grid transition-all duration-300 ease-in-out", isActive ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
                <div className="overflow-hidden">
                  <div className="p-4 sm:p-6 pt-0 sm:pt-0 border-t border-border/20 bg-surface">
                    {isActive && renderTable(tab)}
                  </div>
                </div>
              </div>
            </Card>
          )
        })}
      </div>

      {/* Desktop Tabs Layout */}
      <div className="hidden lg:block space-y-6">
        <div className="flex gap-4 border-b">
          {(["purchase", "sales"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`pb-2 px-1 text-sm font-medium border-b-2 transition-colors capitalize ${
                activeTab === tab ? "border-primary text-primary" : "border-transparent text-text-muted hover:text-text-primary"
              }`}
            >
              {tab} Items
            </button>
          ))}
        </div>

        <div className="bg-surface rounded-md border border-border shadow-sm p-4 sm:p-6">
          {activeTab && renderTable(activeTab)}
        </div>
      </div>
    </div>
  )
}

function ItemActions({ item }: { item: any }) {
  const { mutateAsync: deleteItem, isPending: isDeleting } = useDeleteInventoryItem()
  const { toast } = useToast()

  const handleDelete = async () => {
    if (confirm("Are you sure you want to delete this item?")) {
      try {
        await deleteItem(item.id)
        toast({ title: "Item deleted successfully", variant: "success" })
      } catch (error) {
        toast({ title: "Failed to delete item", variant: "destructive" })
      }
    }
  }

  return (
    <div className="flex items-center justify-end gap-2">
      <ItemDialog activeTab={item.itemType} item={item} trigger={
        <Button variant="ghost" size="icon" className="h-8 w-8 text-text-muted hover:text-primary">
          <Edit className="h-4 w-4" />
        </Button>
      } />
      <Button variant="ghost" size="icon" onClick={handleDelete} disabled={isDeleting} className="h-8 w-8 text-text-muted hover:text-error">
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
  )
}

function ItemDialog({ item, trigger, activeTab }: { item?: any, trigger?: React.ReactNode, activeTab: string }) {
  const [open, setOpen] = useState(false)
  
  const [nameVal, setNameVal] = useState(item?.name || "")
  const [nameTamilVal, setNameTamilVal] = useState(item?.nameTamil || "")
  const [formEnglishMode, setFormEnglishMode] = useState(false)

  useEffect(() => {
    if (open) {
      setNameVal(item?.name || "")
      setNameTamilVal(item?.nameTamil || "")
    }
  }, [open, item])

  const { mutateAsync: createItem, isPending: isCreating } = useCreateInventoryItem()
  const { mutateAsync: updateItem, isPending: isUpdating } = useUpdateInventoryItem()
  const isPending = isCreating || isUpdating
  const { toast } = useToast()
  
  const { data: categories } = useInventoryCategories()
  const [categoryId, setCategoryId] = useState(item?.categoryId || "general")
  const [isFeatured, setIsFeatured] = useState(item?.isFeatured || false)

  // Initialize labels list from tags string
  const [labelsList, setLabelsList] = useState<{name: string, rate: string}[]>(() => {
    if (!item?.tags) return []
    try {
      const parsed = JSON.parse(item.tags)
      if (Array.isArray(parsed)) return parsed
    } catch {
      // Fallback for legacy comma-separated tags
      return item.tags.split(',').map((t: string) => ({ name: t.trim(), rate: item.wholesalePrice || "0" })).filter((t: any) => t.name)
    }
    return []
  })
  
  const [newLabelName, setNewLabelName] = useState("")
  const [newLabelRate, setNewLabelRate] = useState("")

  useEffect(() => {
    if (open) {
      setCategoryId(item?.categoryId || "general")
      setIsFeatured(item?.isFeatured || false)
      
      if (!item?.tags) {
        setLabelsList([])
      } else {
        try {
          const parsed = JSON.parse(item.tags)
          setLabelsList(Array.isArray(parsed) ? parsed : [])
        } catch {
          setLabelsList(item.tags.split(',').map((t: string) => ({ name: t.trim(), rate: item.wholesalePrice || "0" })).filter((t: any) => t.name))
        }
      }
      setNewLabelName("")
      setNewLabelRate("")
    }
  }, [open, item])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const formData = new FormData(e.target as HTMLFormElement)
    const isSales = activeTab === "sales" || activeTab === "sale" || item?.itemType === "sale" || item?.itemType === "sales"
    try {
      const payload = {
        itemType: item ? item.itemType : (activeTab === "sales" || activeTab === "sale" ? "sale" : "purchase"),
        name: nameVal,
        nameTamil: nameTamilVal,
        tags: JSON.stringify(labelsList),
        unit: formData.get("unit") as string,
        purchasePrice: (formData.get("purchasePrice") || item?.purchasePrice || "0") as string,
        retailPrice: (isSales ? (item?.retailPrice || "0") : (formData.get("retailPrice") || item?.retailPrice || "0")) as string,
        wholesalePrice: (formData.get("wholesalePrice") || item?.wholesalePrice || "0") as string,
        stockQuantity: (formData.get("stockQuantity") || "0") as string,
        hsnCode: formData.get("hsnCode") as string,
        taxRate: (formData.get("taxRate") || "0") as string,
        categoryId: categoryId,
        isFeatured: isFeatured
      }
      
      if (item) {
        await updateItem({ id: item.id, payload })
        toast({ title: "Item updated successfully", variant: "success" })
      } else {
        await createItem(payload)
        toast({ title: "Item added successfully", variant: "success" })
      }
      setOpen(false)
    } catch (error) {
      toast({ title: `Failed to ${item ? 'update' : 'add'} item`, variant: "destructive" })
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button>
            <Plus className="mr-2 h-4 w-4" /> Add Item
          </Button>
        )}
      </DialogTrigger>
      <DialogContent onInteractOutside={(e) => e.preventDefault()} className="sm:max-w-[600px] md:max-w-[750px] max-h-[90vh] overflow-hidden flex flex-col p-0 gap-0">
        <DialogHeader className="flex flex-row items-center justify-between px-6 py-4 border-b shrink-0">
          <DialogTitle className="text-lg">{item ? "Edit" : "Add New"} {activeTab === "purchase" ? "Purchase" : "Sales"} Item</DialogTitle>
          <div className="flex items-center gap-2">
            <Label htmlFor="english-mode-modal" className="text-xs font-medium cursor-pointer">{formEnglishMode ? "English" : "தமிழ்"}</Label>
            <Switch id="english-mode-modal" checked={formEnglishMode} onCheckedChange={setFormEnglishMode} className="scale-90" />
          </div>
        </DialogHeader>
        <form onSubmit={handleSave} className="flex-1 overflow-y-auto px-6 py-4 space-y-5 custom-scrollbar">
          {/* Basic Details */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">Item Name <span className="text-red-500">*</span></Label>
              <Input 
                id="name" 
                value={nameVal} 
                onChange={e => setNameVal(e.target.value)} 
                englishMode={formEnglishMode}
                required 
                className="h-8 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">Item Name (Tamil)</Label>
              <Input 
                id="nameTamil" 
                value={nameTamilVal} 
                onChange={e => setNameTamilVal(e.target.value)} 
                englishMode={formEnglishMode} 
                className="h-8 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">Category</Label>
              <Select value={categoryId} onValueChange={setCategoryId}>
                <SelectTrigger className="h-8 text-sm">
                  <SelectValue placeholder="Select Category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="general">General</SelectItem>
                  {categories?.map((c: any) => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Tax & Unit */}
          <div className="grid grid-cols-3 gap-4 p-3 bg-slate-50/50 rounded-lg border border-slate-100">
            <div className="space-y-1.5">
              <Label htmlFor="hsnCode" className="text-xs font-semibold text-slate-700">HSN Code</Label>
              <Input className="h-8 text-sm bg-white" englishMode={true} id="hsnCode" name="hsnCode" defaultValue={item?.hsnCode} placeholder="Optional" style={{ textTransform: 'uppercase' }} onChange={(e) => e.target.value = e.target.value.toUpperCase()} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="taxRate" className="text-xs font-semibold text-slate-700">GST (%)</Label>
              <Input className="h-8 text-sm bg-white" id="taxRate" name="taxRate" type="number" step="0.01" defaultValue={item?.taxRate || "0"} onFocus={(e) => { if(e.target.value === "0") e.target.value = "" }} onBlur={(e) => { if(e.target.value === "") e.target.value = "0" }} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="unit" className="text-xs font-semibold text-slate-700">Unit <span className="text-red-500">*</span></Label>
              <Input className="h-8 text-sm bg-white" englishMode={true} id="unit" name="unit" defaultValue={item?.unit || "KGS"} required />
            </div>
          </div>

          {/* Pricing & Stock */}
          {activeTab === "sales" || activeTab === "sale" || item?.itemType === "sale" || item?.itemType === "sales" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="wholesalePrice" className="text-xs font-semibold text-slate-700">Wholesale (₹)</Label>
                <Input className="h-8 text-sm" id="wholesalePrice" name="wholesalePrice" type="number" isMonetary={true} defaultValue={item?.wholesalePrice} placeholder="0.00" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="stockQuantity" className="text-xs font-semibold text-slate-700">Opening Stock</Label>
                <Input className="h-8 text-sm" id="stockQuantity" name="stockQuantity" type="number" defaultValue={item?.stockQuantity || "0"} />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="wholesalePrice" className="text-xs font-semibold text-slate-700">Wholesale (₹)</Label>
                <Input className="h-8 text-sm" id="wholesalePrice" name="wholesalePrice" type="number" isMonetary={true} defaultValue={item?.wholesalePrice} placeholder="0.00" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="retailPrice" className="text-xs font-semibold text-slate-700">Retail (₹)</Label>
                <Input className="h-8 text-sm" id="retailPrice" name="retailPrice" type="number" isMonetary={true} defaultValue={item?.retailPrice} placeholder="0.00" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="stockQuantity" className="text-xs font-semibold text-slate-700">Opening Stock</Label>
                <Input className="h-8 text-sm" id="stockQuantity" name="stockQuantity" type="number" defaultValue={item?.stockQuantity || "0"} />
              </div>
            </div>
          )}

          {/* Tags & Extras */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
            <div className="space-y-2 border rounded-lg p-3 bg-slate-50/50 flex flex-col">
              <Label className="text-xs font-semibold text-slate-700 shrink-0">Tags / Labels & Wholesale Rates</Label>
              
              {labelsList.length > 0 && (
                <div className="space-y-1.5 max-h-[120px] overflow-y-auto custom-scrollbar flex-1 py-1">
                  {labelsList.map((label, idx) => (
                    <div key={idx} className="flex items-center justify-between bg-white px-2 py-1.5 border rounded-md text-xs shadow-sm">
                      <span className="font-medium text-slate-800">{label.name}</span>
                      <div className="flex items-center gap-1">
                        <span className="text-slate-600 font-medium mr-1.5">₹{label.rate}</span>
                        <button type="button" onClick={() => { setNewLabelName(label.name); setNewLabelRate(label.rate); setLabelsList(prev => prev.filter((_, i) => i !== idx)) }} className="text-violet-600 hover:text-violet-700 p-1 rounded hover:bg-violet-50 transition-colors" title="Edit">
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => setLabelsList(prev => prev.filter((_, i) => i !== idx))} className="text-red-500 hover:text-red-600 p-1 rounded hover:bg-red-50 transition-colors" title="Delete">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              
              <div className="flex items-end gap-2 pt-2 border-t border-slate-200 mt-auto">
                <div className="flex-1 space-y-1">
                  <Input value={newLabelName} onChange={e => setNewLabelName(e.target.value)} englishMode={formEnglishMode} placeholder="Label name" className="h-7 text-xs bg-white" />
                </div>
                <div className="w-20 space-y-1">
                  <Input value={newLabelRate} onChange={e => setNewLabelRate(e.target.value)} placeholder="0.00" type="number" isMonetary={true} className="h-7 text-xs bg-white" />
                </div>
                <Button type="button" variant="secondary" size="sm" onClick={() => { if (newLabelName.trim()) { setLabelsList(prev => [...prev, { name: newLabelName.trim(), rate: newLabelRate || "0" }]); setNewLabelName(""); setNewLabelRate("") } }} className="h-7 px-3 text-xs bg-slate-200 hover:bg-slate-300 text-slate-700">Add</Button>
              </div>
            </div>

            <div className="border rounded-lg p-3 bg-slate-50/50 flex flex-col justify-center gap-2">
              <div className="flex items-center space-x-3">
                <Switch id="isFeatured" checked={isFeatured} onCheckedChange={setIsFeatured} />
                <div className="space-y-0.5">
                  <Label htmlFor="isFeatured" className="text-sm font-semibold cursor-pointer">Show in Featured Tab</Label>
                  <p className="text-[11px] text-slate-500 leading-tight">Makes the item easily accessible in quick-add menus during billing.</p>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-2 sticky bottom-0 bg-white border-t mt-4 -mx-6 -mb-4 px-6 py-4 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] shrink-0 z-10">
            <Button type="submit" className="w-full h-10 font-bold" disabled={isPending}>
              {item ? "Save Changes" : "Save Item"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
