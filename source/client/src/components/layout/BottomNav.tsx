import { NavLink } from "react-router-dom"
import { Home, ShoppingCart, TrendingUp, Menu, Receipt, Package, Users, Landmark, FileText, Settings } from "lucide-react"
import { cn } from "@/lib/utils"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

const bottomNavigation = [
  { name: "Home", href: "/", icon: Home },
  { name: "Sales", href: "/sales", icon: TrendingUp },
  { name: "Purchase", href: "/purchase", icon: ShoppingCart },
  { name: "Expenses", href: "/expenses", icon: Receipt },
]

const moreNavigation = [
  { name: "E-Way Bill", href: "/eway", icon: Landmark },
  { name: "Debit Note", href: "/debit-note", icon: FileText },
  { name: "Credit Note", href: "/credit-note", icon: FileText },
  { name: "Inventory", href: "/inventory", icon: Package },
  { name: "Parties", href: "/parties", icon: Users },
  { name: "Reports", href: "/reports", icon: FileText },
  { name: "Settings", href: "/settings", icon: Settings },
]

export function BottomNav() {
  return (
    <div className="lg:hidden fixed bottom-0 left-0 z-50 w-full h-16 bg-surface border-t border-border hide-on-keyboard mobile-auto-hide-bottom">
      <div className="grid h-full max-w-lg grid-cols-5 mx-auto font-medium">
        {bottomNavigation.map((item) => (
          <NavLink
            key={item.name}
            to={item.href}
            className={({ isActive }) =>
              cn(
                isActive ? "text-primary" : "text-text-secondary hover:text-text-primary",
                "inline-flex flex-col items-center justify-center px-2 hover:bg-bg transition-colors"
              )
            }
          >
            <item.icon className="w-5 h-5 mb-1" />
            <span className="text-[10px] whitespace-nowrap">{item.name}</span>
          </NavLink>
        ))}
        
        <Popover>
          <PopoverTrigger asChild>
            <button className="inline-flex flex-col items-center justify-center px-2 text-text-secondary hover:text-text-primary hover:bg-bg transition-colors">
              <Menu className="w-5 h-5 mb-1" />
              <span className="text-[10px] whitespace-nowrap">More</span>
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-48 p-2 mb-2">
            <div className="flex flex-col space-y-1">
              {moreNavigation.map((item) => (
                <NavLink
                  key={item.name}
                  to={item.href}
                  className={({ isActive }) =>
                    cn(
                      isActive ? "bg-primary/10 text-primary" : "text-text-secondary hover:bg-bg hover:text-text-primary",
                      "flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors"
                    )
                  }
                >
                  <item.icon className="w-4 h-4 mr-3" />
                  {item.name}
                </NavLink>
              ))}
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </div>
  )
}
