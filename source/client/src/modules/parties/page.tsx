import { useState } from "react"
import { Plus, Edit, Trash2, ChevronDown } from "lucide-react"

import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/layout/PageHeader"
import { DataTable } from "@/components/ui/data-table"
import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { useParties, useCreateParty, useUpdateParty, useDeleteParty } from "./api"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { FloatingInput } from "@/components/ui/floating-input"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { useToast } from "@/hooks/use-toast"

import { usePageStore } from "@/stores/page"

export function PartiesListPage() {
  const englishMode = usePageStore(state => state.englishMode)
  const setEnglishMode = usePageStore(state => state.setEnglishMode)
  const { data: parties, isLoading } = useParties()
  const [activeTab, setActiveTab] = useState<"purchase" | "sales" | null>("purchase")
  const columns = [
    { 
      accessorKey: "name", 
      header: "Name",
      filterFn: (row: any, columnId: string, filterValue: string) => {
        const query = (filterValue || "").toLowerCase()
        const name = (row.original.name || "").toLowerCase()
        const nameTamil = (row.original.nameTamil || "").toLowerCase()
        const phone = (row.original.phone || "").toLowerCase()
        const gstin = (row.original.gstin || "").toLowerCase()
        return name.includes(query) || nameTamil.includes(query) || phone.includes(query) || gstin.includes(query)
      },
      cell: ({ row }: any) => {
        const party = row.original;
        return (
          <div>
            <span className="font-bold block text-text-primary">{party.name || party.nameTamil || "Unnamed"}</span>
            {party.nameTamil && party.nameTamil !== party.name && (
              <span className="block text-xs text-text-muted mt-0.5">{party.nameTamil}</span>
            )}
          </div>
        )
      }
    },
    { accessorKey: "phone", header: "Phone" },
    { accessorKey: "gstin", header: "GSTIN" },
    { accessorKey: "email", header: "Email" },
    {
      id: "actions",
      cell: ({ row }: any) => {
        const party = row.original
        return <PartyActions party={party} englishMode={englishMode} />
      },
    },
  ]

  const renderTable = (tab: "purchase" | "sales") => {
    const filteredParties = Array.isArray(parties) ? parties.filter((p: any) => {
      if (tab === "purchase" && p.type === "supplier") return true
      if (tab === "sales" && p.type === "customer") return true
      return false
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
        columns={columns} 
        data={filteredParties} 
        searchKey="name"
        searchPlaceholder={`Search ${tab === "purchase" ? "suppliers" : "customers"}...`}
      />
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Master Parties"
        description="Unified view of all parties across modules."
        action={
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 border border-border rounded-md px-3 py-1.5 bg-surface shadow-sm">
              <Label htmlFor="english-mode-parties" className="text-sm font-medium cursor-pointer whitespace-nowrap">English Mode</Label>
              <Switch id="english-mode-parties" checked={englishMode} onCheckedChange={setEnglishMode} />
            </div>
            <PartyDialog type={activeTab === "purchase" || !activeTab ? "supplier" : "customer"} englishMode={englishMode} />
          </div>
        }
      />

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
                <span className={isActive ? "text-primary font-semibold" : "text-text-primary"}>{tab}</span>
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
              {tab}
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

function PartyActions({ party, englishMode }: { party: any, englishMode: boolean }) {
  const { mutateAsync: deleteParty, isPending: isDeleting } = useDeleteParty()
  const { toast } = useToast()

  const handleDelete = async () => {
    if (confirm("Are you sure you want to delete this party?")) {
      try {
        await deleteParty(party.id)
        toast({ title: "Party deleted successfully", variant: "success" })
      } catch (error) {
        toast({ title: "Failed to delete party", variant: "destructive" })
      }
    }
  }

  return (
    <div className="flex items-center justify-end gap-2">
      <PartyDialog type={party.type} party={party} englishMode={englishMode} trigger={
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

function PartyDialog({ type, party, trigger, englishMode }: { type: "customer" | "supplier", party?: any, trigger?: React.ReactNode, englishMode?: boolean }) {
  const [open, setOpen] = useState(false)
  const [formEnglishMode, setFormEnglishMode] = useState(englishMode || false)
  const { mutateAsync: createParty, isPending: isCreating } = useCreateParty()
  const { mutateAsync: updateParty, isPending: isUpdating } = useUpdateParty()
  const isPending = isCreating || isUpdating
  const { toast } = useToast()

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const formData = new FormData(e.target as HTMLFormElement)
    try {
      const nameVal = (formData.get("name") as string)?.trim() || ""
      const nameTamilVal = (formData.get("nameTamil") as string)?.trim() || ""
      if (!nameVal && !nameTamilVal) {
        toast({ title: "Please provide either an English or Tamil name", variant: "destructive" })
        return
      }

      const payload = {
        name: nameVal || nameTamilVal,
        nameTamil: nameTamilVal || null,
        type: type,
        phone: formData.get("phone") as string,
        gstin: formData.get("gstin") as string,
        vehicleNumber: formData.get("vehicleNumber") as string,
        email: formData.get("email") as string,
        address: formData.get("address") as string,
      }

      if (party) {
        await updateParty({ id: party.id, payload })
        toast({ title: "Party updated successfully", variant: "success" })
      } else {
        await createParty(payload)
        toast({ title: `${type === "customer" ? "Customer" : "Supplier"} added successfully`, variant: "success" })
      }
      setOpen(false)
    } catch (error) {
      toast({ title: `Failed to ${party ? 'update' : 'add'} party`, variant: "destructive" })
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button>
            <Plus className="mr-2 h-4 w-4" /> Add {type === "customer" ? "Customer" : "Supplier"}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent onInteractOutside={(e) => e.preventDefault()} className="sm:max-w-[480px]">
        <DialogHeader className="flex flex-row items-center justify-between pr-6">
          <DialogTitle>{party ? "Edit" : "Add New"} {type === "customer" ? "Customer" : "Supplier"}</DialogTitle>
          <div className="flex items-center gap-1.5 ml-2">
            <Label htmlFor="english-mode-modal" className="text-[11px] font-medium whitespace-nowrap cursor-pointer">English</Label>
            <Switch id="english-mode-modal" checked={formEnglishMode} onCheckedChange={setFormEnglishMode} className="scale-75" />
          </div>
        </DialogHeader>
        <form onSubmit={handleSave} onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            const target = e.target as HTMLElement;
            if (target.tagName === 'TEXTAREA' || target.tagName === 'BUTTON') return;
            const form = e.currentTarget;
            const focusableElements = Array.from(
              form.querySelectorAll<HTMLElement>('input:not([type="hidden"]), textarea, select, button[type="submit"]')
            ).filter(el => !el.hasAttribute('disabled') && el.tabIndex !== -1);
            const index = focusableElements.indexOf(target);
            if (index > -1 && index < focusableElements.length - 1) {
              focusableElements[index + 1].focus();
            }
          }
        }} className="space-y-4 pt-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="name">Name (English)</Label>
              <Input englishMode={true} id="name" name="name" defaultValue={party?.name} placeholder="e.g. Ramesh" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="nameTamil">Name (Tamil)</Label>
              <Input englishMode={formEnglishMode} id="nameTamil" name="nameTamil" defaultValue={party?.nameTamil} placeholder="e.g. ரமேஷ்" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="phone">Phone Number</Label>
              <Input englishMode={true} id="phone" name="phone" type="tel" defaultValue={party?.phone} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="gstin">GSTIN</Label>
              <Input englishMode={true} id="gstin" name="gstin" defaultValue={party?.gstin} style={{ textTransform: 'uppercase' }} onChange={(e) => e.target.value = e.target.value.toUpperCase()} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input englishMode={true} id="email" name="email" type="email" defaultValue={party?.email} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="vehicleNumber">Vehicle Number</Label>
              <Input englishMode={true} id="vehicleNumber" name="vehicleNumber" placeholder="e.g. TN-00-XX-0000" defaultValue={party?.vehicleNumber} style={{ textTransform: 'uppercase' }} onChange={(e) => e.target.value = e.target.value.toUpperCase()} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="address">Address</Label>
            <FloatingInput englishMode={formEnglishMode} multiline variant="standard" id="address" name="address" defaultValue={party?.address} label="" placeholder="Address" />
          </div>
          <Button type="submit" className="w-full" disabled={isPending}>
            {party ? "Save Changes" : "Save Party"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
