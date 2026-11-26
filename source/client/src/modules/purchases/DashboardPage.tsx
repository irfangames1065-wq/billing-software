import { formatDate } from "@/lib/utils"
import { useNavigate } from "react-router-dom"
import { usePurchases } from "./api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Plus, History, Users, Package, FileBarChart, ChevronRight } from "lucide-react"

const NAV_CARDS = [
  { id: "new", name: "New Purchase", path: "/purchase/new", icon: Plus, desc: "Create a new purchase bill" },
  { id: "history", name: "Purchase History", path: "/purchase/history", icon: History, desc: "View and manage past bills" },
  { id: "parties", name: "Suppliers", path: "/purchase/parties", icon: Users, desc: "Manage supplier accounts" },
  { id: "inventory", name: "Purchase Items", path: "/purchase/inventory", icon: Package, desc: "Manage inward inventory" },
  { id: "reports", name: "Reports", path: "/purchase/reports", icon: FileBarChart, desc: "Purchase analytics & exports" },
]

export function PurchaseDashboardPage() {
  const navigate = useNavigate()
  const { data: purchases, isLoading, isError, refetch } = usePurchases({ limit: 5 })
  const recentPurchases = Array.isArray(purchases) ? purchases.slice(0, 5) : []

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-text-primary">Purchases</h1>
        <p className="text-text-muted mt-1">Manage supplier bills, inward stock, and purchase history.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        {NAV_CARDS.map((card) => (
          <button
            key={card.id}
            onClick={() => navigate(card.path)}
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
            <CardTitle className="text-lg">Recent Purchases</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-sm text-text-muted text-center py-8">Loading recent purchases...</div>
            ) : isError ? (
              <div className="text-sm text-error text-center py-8">
                Failed to load recent purchases.
                <button onClick={() => refetch()} className="ml-2 text-primary underline">Retry</button>
              </div>
            ) : recentPurchases.length > 0 ? (
              <div className="space-y-4">
                {recentPurchases.map((purchase: any) => (
                  <div key={purchase.id} className="flex justify-between items-center border-b border-border/50 pb-2 last:border-0 last:pb-0">
                    <div>
                      <p className="font-medium text-sm">#{purchase.billNumber}</p>
                      <p className="text-xs text-text-muted">{formatDate(purchase.date)} • {purchase.party?.name || 'Unknown'}</p>
                    </div>
                    <p className="font-mono font-semibold text-sm">₹{Number(purchase.totalAmount).toFixed(2)}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-sm text-text-muted text-center py-8">
                Recent bills will appear here...
              </div>
            )}
            <div className="mt-4 flex justify-end">
              <button onClick={() => navigate("/purchase/history")} className="text-sm text-primary hover:underline font-medium">
                View All History &rarr;
              </button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
