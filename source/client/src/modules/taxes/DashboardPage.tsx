import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Plus, History, Users, Package, FileBarChart, ChevronRight, FileText, Truck, Sparkles, ExternalLink } from "lucide-react"
import { useTaxBills } from "./api"
import { useHistoryFilterSort } from "@/hooks/useHistoryFilterSort"
import { EwayUnifiedModal } from "@/components/templates/EwayUnifiedModal"
import { useEwayPortalStore } from "@/stores/ewayPortal"

export function TaxesDashboardPage({ documentType = "eway" }: { documentType?: "eway" | "debit_note" | "credit_note" }) {
  const navigate = useNavigate()

  const config = {
    eway: {
      title: "E-Way Bill",
      desc: "Manage E-Way bills and transport compliance.",
      path: "/eway",
      newItem: "New E-Way Bill",
      history: "E-Way History",
      recentText: "Recent E-Way bills will appear here...",
    },
    debit_note: {
      title: "Debit Note",
      desc: "Manage debit notes issued to suppliers.",
      path: "/debit-note",
      newItem: "New Debit Note",
      history: "Debit Note History",
      recentText: "Recent Debit Notes will appear here...",
    },
    credit_note: {
      title: "Credit Note",
      desc: "Manage credit notes issued to customers.",
      path: "/credit-note",
      newItem: "New Credit Note",
      history: "Credit Note History",
      recentText: "Recent Credit Notes will appear here...",
    }
  }

  const currentConfig = config[documentType]

  const NAV_CARDS = [
    { id: "new", name: currentConfig.newItem, path: `${currentConfig.path}/new`, icon: Plus, desc: `Create a new ${currentConfig.title}` },
    { id: "history", name: currentConfig.history, path: `${currentConfig.path}/history`, icon: History, desc: "View and manage past documents" },
    { id: "parties", name: "All Parties", path: "/parties", icon: Users, desc: "Unified view of all parties" },
    { id: "inventory", name: "All Items", path: "/inventory", icon: Package, desc: "Unified view of all items" },
    { id: "reports", name: "Reports", path: "/reports", icon: FileBarChart, desc: "Analytics & exports" },
  ]

  const { data: allBills, isLoading } = useTaxBills(documentType)
  const { filteredAndSortedData } = useHistoryFilterSort(allBills)
  const recentBills = filteredAndSortedData.slice(0, 5)
  const [ewayModalOpen, setEwayModalOpen] = useState(false)
  const openEwayPortal = useEwayPortalStore((state) => state.openPortal)

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-text-primary">{currentConfig.title}</h1>
          <p className="text-text-muted mt-1">{currentConfig.desc}</p>
        </div>
        {documentType === "eway" && (
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              onClick={openEwayPortal}
              variant="outline"
              className="gap-2 border-indigo-300 text-indigo-700 hover:bg-indigo-50 font-semibold shadow-sm"
              title="Open Official Government Portal Modal"
            >
              <Truck className="w-4 h-4 text-indigo-600" />
              <span>Official E-Way Portal</span>
            </Button>
            <Button
              onClick={() => setEwayModalOpen(true)}
              className="gap-2 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold shadow-md"
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>Launch E-Way Bill Suite</span>
            </Button>
          </div>
        )}
      </div>

      {documentType === "eway" && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-xl shadow-sm border border-indigo-900/40 gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-500/20 text-indigo-300 rounded-lg shrink-0">
              <Truck className="w-5 h-5 text-indigo-400" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-sm">Official GST E-Way Bill Portal</span>
                <Badge variant="outline" className="border-indigo-400/30 text-indigo-300 text-[10px] py-0 px-1.5 font-normal">
                  ewaybillgst.gov.in
                </Badge>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                Prepare your official bulk JSON or copy verified details here, then upload or record your government-issued EBN.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <Button
              type="button"
              onClick={() => {
                window.dispatchEvent(new CustomEvent("open-eway-portal", { detail: { autoFill: true } }))
              }}
              className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold bg-violet-600 hover:bg-violet-700 text-white px-3.5 py-2 rounded-lg transition-colors shrink-0 shadow-sm cursor-pointer border-0"
              title="Auto-fill verified invoice fields directly into official portal popup"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>Auto-Fill Invoice Details</span>
            </Button>
            <Button
              type="button"
              onClick={() => {
                const w = 900
                const h = 750
                const left = Math.max(0, Math.round((window.screen.width - w) / 2))
                const top = Math.max(0, Math.round((window.screen.height - h) / 2))
                const popup = window.open(
                  "https://ewaybillgst.gov.in/Login.aspx",
                  "GST_EwayBill_Login",
                  `width=${w},height=${h},top=${top},left=${left},resizable=yes,scrollbars=yes,status=yes`
                )
                if (!popup || popup.closed || typeof popup.closed === "undefined") {
                  window.open("https://ewaybillgst.gov.in/Login.aspx", "_blank", "noopener,noreferrer")
                }
              }}
              className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold bg-white text-slate-900 hover:bg-slate-100 px-3.5 py-2 rounded-lg transition-colors shrink-0 shadow-sm cursor-pointer border-0"
            >
              <span>Open Official Portal</span>
              <ExternalLink className="w-3.5 h-3.5 text-slate-900" />
            </Button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        {NAV_CARDS.map((card) => (
          <button
            key={card.id}
            onClick={() => {
              if (card.id === "new" && documentType === "eway") {
                setEwayModalOpen(true)
              } else {
                navigate(card.path)
              }
            }}
            className="group relative flex flex-col items-start p-5 text-left rounded-xl bg-surface border border-border shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
            
            <div className="flex items-center justify-between w-full mb-3">
              <div className="p-2.5 rounded-lg bg-primary/10 text-primary group-hover:scale-110 transition-transform">
                <card.icon className="w-5 h-5" />
              </div>
              <ChevronRight className="w-4 h-4 text-text-muted group-hover:text-primary group-hover:translate-x-1 transition-all" />
            </div>
            
            <h3 className="text-base font-semibold text-text-primary mb-1">{card.name}</h3>
            <p className="text-xs text-text-secondary line-clamp-2">{card.desc}</p>
          </button>
        ))}
      </div>

      {/* Quick View */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Recent Documents</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-sm text-text-muted text-center py-8">Loading recent documents...</div>
            ) : recentBills.length === 0 ? (
              <div className="text-sm text-text-muted text-center py-8">
                {currentConfig.recentText}
              </div>
            ) : (
              <div className="space-y-4">
                {recentBills.map((bill: any) => (
                  <div key={bill.id} className="flex items-center justify-between p-3 rounded-lg border border-border bg-background">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-md bg-primary/10 text-primary">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-text-primary">{bill.billNumber}</p>
                        <p className="text-xs text-text-muted">{bill.party?.name || "Unknown Party"}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-text-primary">₹{Number(bill.totalAmount).toFixed(2)}</p>
                      <p className="text-xs text-text-muted">{new Date(bill.date).toLocaleDateString()}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="mt-4 flex justify-end">
              <button onClick={() => navigate(`${currentConfig.path}/history`)} className="text-sm text-primary hover:underline font-medium">
                View All History &rarr;
              </button>
            </div>
          </CardContent>
        </Card>
      </div>

      {documentType === "eway" && (
        <EwayUnifiedModal
          open={ewayModalOpen}
          onOpenChange={setEwayModalOpen}
        />
      )}
    </div>
  )
}
