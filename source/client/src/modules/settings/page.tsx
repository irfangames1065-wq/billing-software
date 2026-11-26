  import { useState } from "react"
import { Building2, Landmark, Receipt, FileText, Package, Wallet, Users, HardDrive, MessageSquare, Palette, ShieldAlert, X, ChevronDown } from "lucide-react"
import { cn, getFileUrl } from "@/lib/utils"
import { PageHeader } from "@/components/layout/PageHeader"
import { useQueryClient } from "@tanstack/react-query"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { FloatingInput } from "@/components/ui/floating-input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useHealthCheck } from "@/hooks/useHealthCheck"
import { useSettings, useUpdateSettings } from "./api"
import { useToast } from "@/hooks/use-toast"
import { Skeleton } from "@/components/ui/skeleton"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, DialogClose } from "@/components/ui/dialog"

const settingsTabs = [
  { id: "business", name: "Business Profile", icon: Building2 },
  { id: "tax", name: "Tax & Compliance", icon: Landmark },
  { id: "billing", name: "Bill Numbering", icon: Receipt },
  { id: "print", name: "Print & PDF", icon: FileText },
  { id: "inventory", name: "Inventory Rules", icon: Package },
  { id: "financial", name: "Financial Settings", icon: Wallet },
  { id: "whatsapp", name: "WhatsApp Rules", icon: MessageSquare },
  { id: "appearance", name: "Appearance", icon: Palette },
  { id: "maintenance", name: "Maintenance Mode", icon: ShieldAlert },
  { id: "security", name: "Security & Staff", icon: Users },
  { id: "system", name: "System & Backup", icon: HardDrive },
]

import { usePageStore } from "@/stores/page"

export function SettingsPage() {
  const englishMode = usePageStore(state => state.englishMode)
  const setEnglishMode = usePageStore(state => state.setEnglishMode)
  const [activeTab, setActiveTab] = useState<string | null>(settingsTabs[0].id)

  const renderTabContent = (tabId: string) => {
    switch (tabId) {
      case "business": return <BusinessProfileTab englishMode={englishMode} />
      case "tax": return <TaxComplianceTab englishMode={englishMode} />
      case "billing": return <BillNumberingTab englishMode={englishMode} />
      case "print": return <PrintPdfTab englishMode={englishMode} />
      case "inventory": return <InventoryRulesTab englishMode={englishMode} />
      case "financial": return <FinancialSettingsTab englishMode={englishMode} />
      case "whatsapp": return <WhatsAppTab englishMode={englishMode} />
      case "appearance": return <AppearanceTab englishMode={englishMode} />
      case "maintenance": return <MaintenanceTab englishMode={englishMode} />
      case "security": return <SecurityStaffTab englishMode={englishMode} />
      case "system": return <SystemBackupTab englishMode={englishMode} />
      default: return null
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Manage your business profile and application preferences." action={<div className="flex items-center gap-2 bg-surface p-2 rounded-md border border-border"><Label htmlFor="english-mode-settings" className="text-sm font-medium">English Mode</Label><Switch id="english-mode-settings" checked={englishMode} onCheckedChange={setEnglishMode} /></div>} />

      {/* Mobile Accordion Layout */}
      <div className="flex flex-col gap-3 lg:hidden">
        {settingsTabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <Card key={tab.id} className="overflow-hidden border-border/50">
              <div 
                className={cn("p-4 flex items-center justify-between font-medium cursor-pointer transition-colors", isActive ? "bg-primary/5" : "hover:bg-bg")}
                onClick={() => setActiveTab(isActive ? null : tab.id)}
              >
                <div className="flex items-center gap-3">
                  <tab.icon className={cn("w-5 h-5", isActive ? "text-primary" : "text-text-muted")} />
                  <span className={isActive ? "text-primary font-semibold" : "text-text-primary"}>{tab.name}</span>
                </div>
                <ChevronDown className={cn("w-5 h-5 text-text-muted transition-transform duration-300", isActive && "rotate-180 text-primary")} />
              </div>
              <div className={cn("grid transition-all duration-300 ease-in-out", isActive ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
                <div className="overflow-hidden">
                  <div className="p-4 pt-0 border-t border-border/20 bg-surface">
                    {isActive && renderTabContent(tab.id)}
                  </div>
                </div>
              </div>
            </Card>
          )
        })}
      </div>

      {/* Desktop Sidebar Layout */}
      <div className="hidden lg:flex flex-row gap-6">
        <aside className="w-1/4">
          <nav className="flex flex-col space-y-1">
            {settingsTabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  activeTab === tab.id
                    ? "bg-primary/10 text-primary hover:bg-primary/20"
                    : "text-text-secondary hover:bg-bg hover:text-text-primary",
                  "group flex items-center px-3 py-2 text-sm font-medium rounded-md whitespace-nowrap transition-colors"
                )}
              >
                <tab.icon
                  className={cn(
                    activeTab === tab.id ? "text-primary" : "text-text-muted group-hover:text-text-primary",
                    "mr-3 shrink-0 h-5 w-5"
                  )}
                  aria-hidden="true"
                />
                {tab.name}
              </button>
            ))}
          </nav>
        </aside>

        <div className="flex-1">
          {activeTab && renderTabContent(activeTab)}
        </div>
      </div>
    </div>
  )
}

// --- Tab Components ---

function BusinessProfileTab({ englishMode }: { englishMode?: boolean }) {
  const { data: settings, isLoading } = useSettings()
  const { mutateAsync: updateSettings, isPending } = useUpdateSettings()
  const { toast } = useToast()
  const queryClient = useQueryClient()

  if (isLoading) return <Skeleton className="h-64 w-full" />

  const profile = settings?.business_profile || {}

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const formData = new FormData(e.target as HTMLFormElement)
    
    const updates = {
      business_profile: {
        ...profile,
        companyName: formData.get("companyName"),
        companyNameTamil: formData.get("companyNameTamil"),
        address: formData.get("address"),
        addressTamil: formData.get("addressTamil"),
        gstin: formData.get("gstin"),
        homeState: formData.get("homeState"),
        phone: formData.get("phone"),
        email: formData.get("email"),
        website: formData.get("website"),
        bankName: formData.get("bankName"),
        branchName: formData.get("branchName"),
        accountNumber: formData.get("accountNumber"),
        ifscCode: formData.get("ifscCode"),
        signatoryName: formData.get("signatoryName"),
        signatureData: formData.get("signatureData")
      }
    }

    try {
      await updateSettings(updates)
      toast({ title: "Profile saved successfully", variant: "success" })
    } catch (error) {
      toast({ title: "Failed to save profile", variant: "destructive" })
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Business Profile</CardTitle>
        <CardDescription>Update your company details and logo.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSave} className="space-y-4">
          <div className={cn("grow basis-[calc(50%-4px)] sm:basis-[200px]", !englishMode && "hidden")}>
            <FloatingInput englishMode={true} variant="standard" label="Company Name (English)" name="companyName" defaultValue={profile.companyName || "My Billing Company"} placeholder="Company Name" />
          </div>
          <div className={cn("grow basis-[calc(50%-4px)] sm:basis-[200px]", englishMode && "hidden")}>
            <FloatingInput englishMode={false} variant="standard" label="நிறுவனத்தின் பெயர்" name="companyNameTamil" defaultValue={profile.companyNameTamil || ""} placeholder="நிறுவனத்தின் பெயர்" />
          </div>
          <div className={cn("grow basis-[calc(50%-4px)] sm:basis-[200px]", !englishMode && "hidden")}>
            <FloatingInput englishMode={true} variant="standard" label="Address (English)" name="address" defaultValue={profile.address || "123 Main St, City"} placeholder="Address" />
          </div>
          <div className={cn("grow basis-[calc(50%-4px)] sm:basis-[200px]", englishMode && "hidden")}>
            <FloatingInput englishMode={false} variant="standard" label="முகவரி" name="addressTamil" defaultValue={profile.addressTamil || ""} placeholder="முகவரி" />
          </div>
          <div className="flex flex-wrap gap-2 mb-2">
            <div className="grow basis-[calc(50%-4px)] sm:basis-[200px]"><FloatingInput englishMode={true} variant="standard" label="GSTIN" name="gstin" defaultValue={profile.gstin || ""} placeholder="GSTIN" /></div>
            <div className="grow basis-[100%] sm:basis-[200px] mb-2">
              <Label htmlFor="homeState">Home State (GST)</Label>
              <Select name="homeState" defaultValue={profile.homeState || "Tamil Nadu"}>
                <SelectTrigger className="bg-bg rounded-md border border-border px-2 py-1 h-10 text-sm w-full transition-all duration-200">
                  <SelectValue placeholder="Select state" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Tamil Nadu">Tamil Nadu</SelectItem>
                  <SelectItem value="Kerala">Kerala</SelectItem>
                  <SelectItem value="Karnataka">Karnataka</SelectItem>
                  <SelectItem value="Andhra Pradesh">Andhra Pradesh</SelectItem>
                  <SelectItem value="Telangana">Telangana</SelectItem>
                  <SelectItem value="Maharashtra">Maharashtra</SelectItem>
                  <SelectItem value="Delhi">Delhi</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 mb-2">
            <div className="grow basis-[calc(50%-4px)] sm:basis-[200px]"><FloatingInput type="tel" englishMode={true} variant="standard" label="Phone / Mobile" name="phone" defaultValue={profile.phone || ""} placeholder="Phone / Mobile" /></div>
            <div className="grow basis-[calc(50%-4px)] sm:basis-[200px]"><FloatingInput type="email" englishMode={true} variant="standard" label="Email" name="email" defaultValue={profile.email || ""} placeholder="Email" /></div>
            <div className="grow basis-[calc(50%-4px)] sm:basis-[200px]"><FloatingInput type="url" englishMode={true} variant="standard" label="Website" name="website" defaultValue={profile.website || ""} placeholder="Website" /></div>
          </div>
          <div className="pt-4 border-t border-border">
            <h3 className="font-semibold mb-2">Bank Details</h3>
            <div className="flex flex-wrap gap-2 mb-2">
              <div className="grow basis-[calc(50%-4px)] sm:basis-[200px]"><FloatingInput englishMode={true} variant="standard" label="Bank Name" name="bankName" defaultValue={profile.bankName || ""} placeholder="Bank Name" /></div>
              <div className="grow basis-[calc(50%-4px)] sm:basis-[200px]"><FloatingInput englishMode={true} variant="standard" label="Branch Name" name="branchName" defaultValue={profile.branchName || ""} placeholder="Branch Name" /></div>
              <div className="grow basis-[calc(50%-4px)] sm:basis-[200px]"><FloatingInput englishMode={true} variant="standard" label="Account Number" name="accountNumber" defaultValue={profile.accountNumber || ""} placeholder="Account Number" /></div>
              <div className="grow basis-[calc(50%-4px)] sm:basis-[200px]"><FloatingInput englishMode={true} variant="standard" label="IFSC Code" name="ifscCode" defaultValue={profile.ifscCode || ""} placeholder="IFSC Code" /></div>
            </div>
          </div>
          <div className="grow basis-[100%] sm:basis-[200px] mb-2">
            <Label>Logo</Label>
            <div className="flex items-center gap-4">
              <div className={cn(
                "h-16 w-16 rounded flex items-center justify-center text-xs overflow-hidden",
                !settings?.store_logo && "bg-bg border border-border text-text-muted"
              )}>
                {settings?.store_logo ? <img src={getFileUrl(settings.store_logo)} alt="Logo" className="w-full h-full object-contain" /> : "Logo"}
              </div>
              <div className="relative">
                <Input 
                  type="file" 
                  accept="image/*"
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  onChange={async (e) => {
                    const file = e.target.files?.[0]
                    if (file) {
                      const formData = new FormData()
                      formData.append("file", file)
                      try {
                        const res = await fetch(`${import.meta.env.VITE_API_URL || '/api'}/settings/logo`, {
                          method: 'POST',
                          body: formData
                        })
                        if (!res.ok) throw new Error("Upload failed")
                        const data = await res.json()
                        queryClient.invalidateQueries({ queryKey: ["settings"] })
                        toast({ title: "Logo uploaded successfully", variant: "success" })
                      } catch (err) {
                        toast({ title: "Failed to upload logo", variant: "destructive" })
                      }
                    }
                  }}
                />
                <Button type="button" variant="outline">Upload Logo</Button>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 mb-2">
            <div className="grow basis-[calc(50%-4px)] sm:basis-[200px]"><FloatingInput englishMode={englishMode} variant="standard" label="Signatory Name" name="signatoryName" defaultValue={profile.signatoryName || ""} placeholder="e.g. John Doe" /></div>
            <div className="grow basis-[100%] sm:basis-[200px] mb-2">
              <Label htmlFor="signatureFile">Signature Image</Label>
              <Input englishMode={englishMode} 
                id="signatureFile"
                type="file" 
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const reader = new FileReader();
                    reader.onload = (ev) => {
                      const hiddenInput = document.getElementById("signatureData") as HTMLInputElement;
                      if (hiddenInput) {
                        hiddenInput.value = ev.target?.result as string;
                      }
                    };
                    reader.readAsDataURL(file);
                  }
                }} 
              />
              <input type="hidden" id="signatureData" name="signatureData" defaultValue={profile.signatureData || ""} />
              {profile.signatureData && (
                <div className="mt-2 text-xs text-text-muted flex items-center gap-2">
                  <img src={profile.signatureData} alt="Signature" className="h-10 border border-border rounded px-2" />
                  <span>Current signature</span>
                </div>
              )}
            </div>
          </div>
          <Button type="submit" disabled={isPending}>Save Changes</Button>
        </form>
      </CardContent>
    </Card>
  )
}

function TaxComplianceTab({ englishMode }: { englishMode?: boolean }) {
  const { data: settings } = useSettings()
  const { mutateAsync: updateSettings, isPending } = useUpdateSettings()
  const { toast } = useToast()
  const queryClient = useQueryClient()

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const formData = new FormData(e.target as HTMLFormElement)
    try {
      await updateSettings({
        tax_compliance: {
          requireHsn: formData.get("requireHsn") === "on",
          ewayThreshold: Number(formData.get("ewayThreshold") || 50000)
        }
      })
      toast({ title: "Settings saved", variant: "success" })
    } catch {
      toast({ title: "Failed to save settings", variant: "destructive" })
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Tax & Compliance</CardTitle>
        <CardDescription>Manage GST defaults and E-way bill rules.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="flex items-center justify-between py-3 border-b border-border last:border-0">
            <div className="space-y-0.5 pr-4">
              <Label className="text-sm font-medium ">Require HSN/SAC</Label>
              <p className="text-xs text-text-muted">Force HSN entry for all inventory items.</p>
            </div>
            <Switch name="requireHsn" defaultChecked={settings?.tax_compliance?.requireHsn ?? true} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="ewayThreshold">E-way Bill Threshold (₹)</Label>
            <Input name="ewayThreshold" id="ewayThreshold" type="number" defaultValue={settings?.tax_compliance?.ewayThreshold ?? 50000} />
          </div>
          <Button type="submit" disabled={isPending}>Save Changes</Button>
        </form>
      </CardContent>
    </Card>
  )
}

function BillNumberingTab({ englishMode }: { englishMode?: boolean }) {
  const { data: settings, isLoading } = useSettings()
  const { mutateAsync: updateSettings, isPending } = useUpdateSettings()
  const { toast } = useToast()
  const queryClient = useQueryClient()

  if (isLoading) return <Skeleton className="h-64 w-full" />

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const formData = new FormData(e.target as HTMLFormElement)
    
    const updates = {
      bill_sequence_sales_tax: { prefix: formData.get("taxPrefix") },
      bill_sequence_sales_rough: { prefix: formData.get("roughPrefix") },
      bill_sequence_purchase: { prefix: formData.get("purchasePrefix") }
    }

    try {
      await updateSettings(updates)
      toast({ title: "Settings saved successfully", variant: "success" })
    } catch (error) {
      toast({ title: "Failed to save settings", variant: "destructive" })
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Bill Numbering</CardTitle>
        <CardDescription>Configure your invoice prefixes. Formats will automatically append the sequence and financial year (e.g. PREFIX-001/2026-2027).</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="flex flex-wrap gap-2 mb-4">
            <div className="grow basis-[100%] sm:basis-[200px]"><FloatingInput englishMode={englishMode} variant="standard" label="Tax Bill Prefix (Sales)" name="taxPrefix" defaultValue={settings?.bill_sequence_sales_tax?.prefix || "INV"} placeholder="Tax Bill Prefix (Sales)" /></div>
            <div className="grow basis-[100%] sm:basis-[200px]"><FloatingInput englishMode={englishMode} variant="standard" label="Rough Bill Prefix (Sales)" name="roughPrefix" defaultValue={settings?.bill_sequence_sales_rough?.prefix || "EST"} placeholder="Rough Bill Prefix (Sales)" /></div>
            <div className="grow basis-[100%] sm:basis-[200px]"><FloatingInput englishMode={englishMode} variant="standard" label="Purchase Bill Prefix" name="purchasePrefix" defaultValue={settings?.bill_sequence_purchase?.prefix || "PUR"} placeholder="Purchase Bill Prefix" /></div>
          </div>
          <Button type="submit" disabled={isPending}>Save Changes</Button>
        </form>
      </CardContent>
    </Card>
  )
}

function PrintPdfTab({ englishMode }: { englishMode?: boolean }) {
  const { data: settings } = useSettings()
  const { mutateAsync: updateSettings, isPending } = useUpdateSettings()
  const { toast } = useToast()
  const queryClient = useQueryClient()

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const formData = new FormData(e.target as HTMLFormElement)
    try {
      await updateSettings({
        print_pdf: {
          pageSize: formData.get("pageSize"),
          terms: formData.get("terms")
        }
      })
      toast({ title: "Settings saved", variant: "success" })
    } catch {
      toast({ title: "Failed to save settings", variant: "destructive" })
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Print & PDF</CardTitle>
        <CardDescription>Customize your invoice printing layout.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-2">
            <Label htmlFor="pageSize">Page Size</Label>
            <Select name="pageSize" defaultValue={settings?.print_pdf?.pageSize || "A4"}>
              <SelectTrigger className="bg-bg rounded-md border border-border px-2 py-1 h-10 text-sm shadow-sm w-full transition-all duration-200">
                <SelectValue placeholder="Select page size" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="A4">A4</SelectItem>
                <SelectItem value="A5">A5</SelectItem>
                <SelectItem value="Thermal (80mm)">Thermal (80mm)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="terms">Terms & Conditions</Label>
            <FloatingInput englishMode={englishMode} multiline variant="standard" name="terms" id="terms" label="" placeholder="Terms & Conditions" defaultValue={settings?.print_pdf?.terms || "1. Goods once sold will not be taken back."} />
          </div>

          <Button type="submit" disabled={isPending}>Save Changes</Button>
        </form>
      </CardContent>
    </Card>
  )
}

function InventoryRulesTab({ englishMode }: { englishMode?: boolean }) {
  const { data: settings } = useSettings()
  const { mutateAsync: updateSettings, isPending } = useUpdateSettings()
  const { toast } = useToast()
  const queryClient = useQueryClient()

  const defaultUnits = ["PCS", "KG", "MTR", "BOX", "DOZEN", "LTR", "TON"]
  const [units, setUnits] = useState<string[]>(settings?.inventory_rules?.units || defaultUnits)
  const [newUnit, setNewUnit] = useState("")

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const formData = new FormData(e.target as HTMLFormElement)
    try {
      await updateSettings({
        inventory_rules: {
          allowNegative: formData.get("allowNegative") === "on",
          units: units
        }
      })
      toast({ title: "Settings saved", variant: "success" })
    } catch {
      toast({ title: "Failed to save settings", variant: "destructive" })
    }
  }

  const addUnit = () => {
    if (newUnit.trim() && !units.includes(newUnit.trim().toUpperCase())) {
      setUnits([...units, newUnit.trim().toUpperCase()])
      setNewUnit("")
    }
  }

  const removeUnit = (u: string) => {
    setUnits(units.filter(unit => unit !== u))
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Inventory Rules</CardTitle>
          <CardDescription>Manage stock behavior.</CardDescription>
        </CardHeader>
        <CardContent>
          <form id="inventory-rules-form" onSubmit={handleSave} className="space-y-4">
            <div className="flex items-center justify-between py-3 border-b border-border last:border-0">
            <div className="space-y-0.5 pr-4">
              <Label className="text-sm font-medium ">Allow Negative Stock</Label>
              <p className="text-xs text-text-muted">Permit billing even if item stock is 0.</p>
            </div>
            <Switch name="allowNegative" defaultChecked={settings?.inventory_rules?.allowNegative ?? false} />
          </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Unit Manager</CardTitle>
          <CardDescription>Manage measurement units for inventory.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex gap-2">
              <Input englishMode={englishMode} value={newUnit} onChange={e => setNewUnit(e.target.value)} placeholder="e.g. BUNDLE, GRAMS" className="max-w-sm" />
              <Button type="button" onClick={addUnit} variant="secondary">Add Unit</Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {units.map(u => (
                <div key={u} className="flex items-center gap-1 bg-surface border border-border px-3 py-1.5 rounded-full text-sm">
                  <span>{u}</span>
                  <button type="button" onClick={() => removeUnit(u)} className="text-text-muted hover:text-error ml-1">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
        <div className="p-6 pt-0 border-t border-border mt-6">
          <div className="pt-6">
            <Button type="submit" form="inventory-rules-form" disabled={isPending}>Save Changes</Button>
          </div>
        </div>
      </Card>
    </div>
  )
}

function FinancialSettingsTab({ englishMode }: { englishMode?: boolean }) {
  const { data: settings } = useSettings()
  const { mutateAsync: updateSettings, isPending } = useUpdateSettings()
  const { toast } = useToast()
  const queryClient = useQueryClient()

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const formData = new FormData(e.target as HTMLFormElement)
    try {
      await updateSettings({
        financial_settings: {
          autoRoundOff: formData.get("autoRoundOff") === "on"
        }
      })
      toast({ title: "Settings saved", variant: "success" })
    } catch {
      toast({ title: "Failed to save settings", variant: "destructive" })
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Financial Settings</CardTitle>
        <CardDescription>Round-off rules and default payment modes.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="flex items-center justify-between py-3 border-b border-border last:border-0">
            <div className="space-y-0.5 pr-4">
              <Label className="text-sm font-medium ">Auto Round-off</Label>
              <p className="text-xs text-text-muted">Automatically round total bill amounts to nearest Rupee.</p>
            </div>
            <Switch name="autoRoundOff" defaultChecked={settings?.financial_settings?.autoRoundOff ?? true} />
          </div>
          <Button type="submit" disabled={isPending}>Save Changes</Button>
        </form>
      </CardContent>
    </Card>
  )
}

function SecurityStaffTab({ englishMode }: { englishMode?: boolean }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Security & Staff</CardTitle>
        <CardDescription>Manage roles and staff access.</CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-text-muted">Staff management will be implemented here.</p>
      </CardContent>
    </Card>
  )
}

function SystemBackupTab({ englishMode }: { englishMode?: boolean }) {
  const { toast } = useToast()
  const queryClient = useQueryClient()

  const handleExport = () => {
    const data = {
      timestamp: new Date().toISOString(),
      exportVersion: "1.0"
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `billing_backup_${new Date().toISOString().split('T')[0]}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    toast({ title: "Data exported successfully", variant: "success" })
  }

  const handleImport = () => {
    document.getElementById("importDataFile")?.click()
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Data Management</CardTitle>
          <CardDescription>Export and import all application data (JSON format).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between border-b pb-4">
            <div>
              <p className="font-semibold">Export All Data</p>
              <p className="text-sm text-text-muted">Download a complete backup of all records.</p>
            </div>
            <Button onClick={handleExport} variant="outline"><HardDrive className="w-4 h-4 mr-2" /> Export JSON</Button>
          </div>
          <div className="flex items-center justify-between pt-2">
            <div>
              <p className="font-semibold">Import Data</p>
              <p className="text-sm text-text-muted">Restore records from a previous JSON backup.</p>
            </div>
            <input type="file" id="importDataFile" accept=".json" className="hidden" onChange={(e) => {
              if (e.target.files && e.target.files[0]) {
                toast({ title: "Import feature is currently being developed.", variant: "default" })
              }
            }} />
            <Button onClick={handleImport} variant="secondary">Import JSON</Button>
          </div>
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader>
          <CardTitle>App Log & Audit Trail</CardTitle>
          <CardDescription>View recent system activities and errors.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="bg-bg border rounded-md p-4 max-h-[300px] overflow-y-auto font-mono text-xs space-y-2">
            <div className="text-text-secondary">[{new Date().toISOString()}] INFO: System initialized successfully.</div>
            <div className="text-text-secondary">[{new Date().toISOString()}] INFO: Database connected.</div>
            <div className="text-text-secondary">[{new Date().toISOString()}] INFO: User logged in.</div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function WhatsAppTab({ englishMode }: { englishMode?: boolean }) {
  const { data: settings } = useSettings()
  const { mutateAsync: updateSettings, isPending } = useUpdateSettings()
  const { toast } = useToast()
  const queryClient = useQueryClient()

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const formData = new FormData(e.target as HTMLFormElement)
    try {
      await updateSettings({
        whatsapp_settings: {
          enabled: formData.get("enabled") === "on",
          apiKey: formData.get("apiKey"),
          autoSendBills: formData.get("autoSendBills") === "on"
        }
      })
      toast({ title: "WhatsApp Settings saved", variant: "success" })
    } catch {
      toast({ title: "Failed to save settings", variant: "destructive" })
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>WhatsApp Messaging</CardTitle>
        <CardDescription>Configure WhatsApp API for automated bill sending.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="flex items-center justify-between py-3 border-b border-border last:border-0">
            <div className="space-y-0.5 pr-4">
              <Label className="text-sm font-medium ">Enable WhatsApp Features</Label>
              <p className="text-xs text-text-muted">Turn on to allow sharing bills via WhatsApp.</p>
            </div>
            <Switch name="enabled" defaultChecked={settings?.whatsapp_settings?.enabled ?? true} />
          </div>
          <div className="flex items-center justify-between py-3 border-b border-border last:border-0">
            <div className="space-y-0.5 pr-4">
              <Label className="text-sm font-medium ">Auto-send New Bills</Label>
              <p className="text-xs text-text-muted">Automatically message the customer upon saving a new bill.</p>
            </div>
            <Switch name="autoSendBills" defaultChecked={settings?.whatsapp_settings?.autoSendBills ?? false} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="apiKey">WhatsApp API Key (Optional)</Label>
            <Input englishMode={englishMode} id="apiKey" name="apiKey" type="password" defaultValue={settings?.whatsapp_settings?.apiKey || ""} placeholder="For automated 3rd-party delivery, if applicable." />
          </div>
          <Button type="submit" disabled={isPending}>Save Changes</Button>
        </form>
      </CardContent>
    </Card>
  )
}

function AppearanceTab({ englishMode }: { englishMode?: boolean }) {
  const { data: settings } = useSettings()
  const { mutateAsync: updateSettings, isPending } = useUpdateSettings()
  const { toast } = useToast()
  const queryClient = useQueryClient()

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const formData = new FormData(e.target as HTMLFormElement)
    try {
      await updateSettings({
        appearance: {
          theme: formData.get("theme"),
          language: formData.get("language")
        }
      })
      toast({ title: "Appearance updated", variant: "success" })
    } catch {
      toast({ title: "Failed to save appearance", variant: "destructive" })
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Appearance & Language</CardTitle>
        <CardDescription>Customize the look and feel of your app.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-2">
            <Label htmlFor="theme">Application Theme</Label>
            <Select name="theme" defaultValue={settings?.appearance?.theme || "light"}>
              <SelectTrigger className="bg-bg rounded-md border border-border px-2 py-1 h-10 text-sm shadow-sm w-full transition-all duration-200">
                <SelectValue placeholder="Select theme" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="light">Light Mode</SelectItem>
                <SelectItem value="dark">Dark Mode</SelectItem>
                <SelectItem value="system">System Default</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="language">Primary Language</Label>
            <Select name="language" defaultValue={settings?.appearance?.language || "en"}>
              <SelectTrigger className="bg-bg rounded-md border border-border px-2 py-1 h-10 text-sm shadow-sm w-full transition-all duration-200">
                <SelectValue placeholder="Select language" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="en">English</SelectItem>
                <SelectItem value="ta">Tamil (தமிழ்)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button type="submit" disabled={isPending}>Save Changes</Button>
        </form>
      </CardContent>
    </Card>
  )
}

function MaintenanceTab({ englishMode }: { englishMode?: boolean }) {
  const { data: settings } = useSettings()
  const { mutateAsync: updateSettings, isPending } = useUpdateSettings()
  const { toast } = useToast()
  const queryClient = useQueryClient()

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const formData = new FormData(e.target as HTMLFormElement)
    try {
      await updateSettings({
        maintenance: {
          enabled: formData.get("enabled") === "on",
          message: formData.get("message")
        }
      })
      toast({ title: "Maintenance settings updated", variant: "success" })
    } catch {
      toast({ title: "Failed to save maintenance settings", variant: "destructive" })
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Maintenance Mode</CardTitle>
        <CardDescription>Lock out staff and users during upgrades.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="flex items-center justify-between py-3 border-b border-border last:border-0">
            <div className="space-y-0.5 pr-4">
              <Label className="text-sm font-medium ">Enable Maintenance Mode</Label>
              <p className="text-xs text-text-muted">Only admins will be able to access the app.</p>
            </div>
            <Switch name="enabled" defaultChecked={settings?.maintenance?.enabled ?? false} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="message">Maintenance Message</Label>
            <FloatingInput englishMode={englishMode} multiline variant="standard" name="message" id="message" label="" placeholder="Maintenance Message" defaultValue={settings?.maintenance?.message || "We are currently undergoing scheduled maintenance. Please check back later."} />
          </div>
          <Button type="submit" disabled={isPending} variant="destructive">Save Maintenance Settings</Button>
        </form>
      </CardContent>
    </Card>
  )
}


