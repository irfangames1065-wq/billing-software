import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Search, ShoppingCart, Receipt, Landmark, Package, Users, Wallet, Settings, CheckCircle2, ChevronRight, X, FileText } from "lucide-react"

const MODULES = [
  { id: "purchase", name: "Purchases", path: "/purchase", icon: ShoppingCart, desc: "Manage supplier bills and stock inwards" },
  { id: "sales", name: "Sales", path: "/sales", icon: Receipt, desc: "Create customer invoices and estimates" },
  { id: "eway", name: "E-Way Bill", path: "/eway", icon: Landmark, desc: "Manage E-Way bills and transport" },
  { id: "debit_note", name: "Debit Note", path: "/debit-note", icon: FileText, desc: "Issue debit notes to suppliers" },
  { id: "credit_note", name: "Credit Note", path: "/credit-note", icon: FileText, desc: "Issue credit notes to customers" },
  { id: "expenses", name: "Expenses", path: "/expenses", icon: Wallet, desc: "Track daily operational expenses" },
]

export function DashboardPage() {
  const navigate = useNavigate()
  const [showBanner, setShowBanner] = useState(false)

  useEffect(() => {
    const dismissed = localStorage.getItem("billing_app_welcome_dismissed")
    if (!dismissed) {
      setShowBanner(true)
    }
  }, [])

  const dismissBanner = () => {
    localStorage.setItem("billing_app_welcome_dismissed", "true")
    setShowBanner(false)
  }

  return (
    <div className="max-w-6xl mx-auto space-y-3 sm:space-y-6 pt-2 sm:pt-6 pb-4 sm:pb-10">
      
      {/* Hero Section */}
      <div className="hidden sm:flex flex-col items-center justify-center space-y-4 pb-2">
        <h1 className="text-4xl font-bold tracking-tight text-text-primary text-center">
          What would you like to do?
        </h1>
      </div>

      {/* First-Run Welcome Banner */}
      {showBanner && (
        <Card className="bg-gradient-to-r from-primary/10 to-primary/5 border-primary/20 shadow-sm relative overflow-hidden">
          <Button 
            variant="ghost" 
            size="icon" 
            className="absolute top-2 right-2 z-10 h-8 w-8 text-text-muted hover:bg-black/5 hover:text-text-primary rounded-full"
            onClick={dismissBanner}
          >
            <X className="h-4 w-4" />
          </Button>
        <div className="absolute right-0 top-0 w-64 h-64 bg-primary/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3"></div>
        <CardContent className="p-5">
          <h2 className="text-xl font-bold text-text-primary mb-2">Welcome to your new Billing App!</h2>
          <p className="text-text-secondary mb-4">Let's get your workspace set up and ready for business.</p>
          <div className="grid sm:grid-cols-2 gap-3 text-sm">
            <div className="flex items-center gap-2 text-text-primary">
              <CheckCircle2 className="w-5 h-5 text-success" />
              <span>Configure your Business Profile & Logo in Settings</span>
            </div>
            <div className="flex items-center gap-2 text-text-primary">
              <div className="w-5 h-5 rounded-full border-2 border-text-muted flex items-center justify-center text-[10px] text-text-muted font-bold">2</div>
              <span>Add your first Inventory Items</span>
            </div>
            <div className="flex items-center gap-2 text-text-primary">
              <div className="w-5 h-5 rounded-full border-2 border-text-muted flex items-center justify-center text-[10px] text-text-muted font-bold">3</div>
              <span>Set up your starting Bill Numbers</span>
            </div>
            <div className="flex items-center gap-2 text-text-primary">
              <div className="w-5 h-5 rounded-full border-2 border-text-muted flex items-center justify-center text-[10px] text-text-muted font-bold">4</div>
              <span>Create your first Sale!</span>
            </div>
          </div>
          </CardContent>
        </Card>
      )}

      {/* Module Navigation Grid and Mobile Quick Access */}
      <div className="flex flex-col gap-3 sm:gap-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 gap-3 sm:gap-4">
          {MODULES.map((mod) => (
            <button
              key={mod.id}
              onClick={() => navigate(mod.path)}
              className="group relative flex flex-col items-center sm:items-start justify-center sm:justify-start text-center sm:text-left p-3 sm:p-5 aspect-square sm:aspect-auto rounded-2xl bg-surface border border-border shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-300 overflow-hidden"
            >
              {/* Gradient hover border effect */}
              <div className="absolute inset-0 bg-gradient-to-br from-primary/20 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
              
              <div className="flex items-center justify-center sm:justify-between w-full mb-2 sm:mb-4">
                <div className="p-2 sm:p-3 rounded-xl bg-primary/10 text-primary group-hover:scale-110 transition-transform">
                  <mod.icon className="w-7 h-7 sm:w-6 sm:h-6" />
                </div>
                <ChevronRight className="hidden sm:block w-4 h-4 sm:w-5 sm:h-5 text-text-muted group-hover:text-primary group-hover:translate-x-1 transition-all" />
              </div>
              
              <h3 className="text-sm sm:text-lg font-bold text-text-primary mb-1 mt-2 sm:mt-0">{mod.name}</h3>
              <p className="text-sm text-text-secondary hidden sm:block">{mod.desc}</p>
            </button>
          ))}
        </div>

        {/* Quick Access Section */}
        <div className="sm:hidden">
          <Button 
            onClick={() => navigate("/purchase/new")} 
            variant="outline"
            className="h-12 rounded-2xl w-full text-base shadow-sm bg-surface hover:bg-black/5 dark:hover:bg-white/5"
          >
            <ShoppingCart className="mr-2 h-5 w-5" />
            New Purchase Bill
          </Button>
        </div>
      </div>
      
    </div>
  )
}
