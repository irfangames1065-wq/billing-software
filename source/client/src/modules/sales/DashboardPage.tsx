import { formatDate } from "@/lib/utils"
import { useNavigate } from "react-router-dom"
import { useSales } from "./api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Plus, History, Users, Package, FileBarChart, ChevronRight } from "lucide-react"

const NAV_CARDS = [
  { id: "new", name: "New Sale", path: "/sales/new", icon: Plus, desc: "Create a customer invoice" },
  { id: "history", name: "Sales History", path: "/sales/history", icon: History, desc: "View and manage past sales" },
  { id: "parties", name: "Customers", path: "/sales/parties", icon: Users, desc: "Manage customer accounts" },
  { id: "inventory", name: "Sales Items", path: "/sales/inventory", icon: Package, desc: "Manage sales inventory and rates" },
  { id: "reports", name: "Reports", path: "/sales/reports", icon: FileBarChart, desc: "Sales analytics & exports" },
]

export function SalesDashboardPage() {
  const navigate = useNavigate()
  const { data: sales, isLoading } = useSales()
  const recentSales = Array.isArray(sales) ? sales.slice(0, 5) : []

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-text-primary">Sales</h1>
        <p className="text-text-muted mt-1">Manage customer invoices, sales history, and receivables.</p>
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
            <CardTitle className="text-lg">Recent Sales</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-sm text-text-muted text-center py-8">Loading recent sales...</div>
            ) : recentSales.length > 0 ? (
              <div className="space-y-4">
                {recentSales.map((sale: any) => (
                  <div key={sale.id} className="flex justify-between items-center border-b border-border/50 pb-2 last:border-0 last:pb-0">
                    <div>
                      <p className="font-medium text-sm">#{sale.billNumber}</p>
                      <p className="text-xs text-text-muted">{formatDate(sale.date)} • {sale.party?.name || 'Cash Sale'}</p>
                    </div>
                    <p className="font-mono font-semibold text-sm">₹{Number(sale.totalAmount).toFixed(2)}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-sm text-text-muted text-center py-8">
                Recent sales will appear here...
              </div>
            )}
            <div className="mt-4 flex justify-end">
              <button onClick={() => navigate("/sales/history")} className="text-sm text-primary hover:underline font-medium">
                View All History &rarr;
              </button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
