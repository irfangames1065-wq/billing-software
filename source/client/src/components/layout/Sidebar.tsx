import { NavLink, useNavigate } from "react-router-dom"
import { Home, ShoppingCart, TrendingUp, Package, Users, Receipt, Settings, FileText, Landmark, LogOut, X, FileSignature } from "lucide-react"
import { cn, getFileUrl } from "@/lib/utils"
import { useAuthStore } from "@/stores/auth"
import { useSettings } from "@/modules/settings/api"
import { Button } from "@/components/ui/button"

const navigation = [
  { name: "Home", href: "/", icon: Home },
  { name: "Purchase", href: "/purchase", icon: ShoppingCart },
  { name: "Sales", href: "/sales", icon: TrendingUp },
  { name: "E-Way Bill", href: "/eway", icon: Landmark },
  { name: "Debit Note", href: "/debit-note", icon: FileText },
  { name: "Credit Note", href: "/credit-note", icon: FileText },
  { name: "Expenses", href: "/expenses", icon: Receipt },
  { name: "Inventory", href: "/inventory", icon: Package },
  { name: "Parties", href: "/parties", icon: Users },
  { name: "Quotations", href: "/quotations/history", icon: FileSignature },
  { name: "Reports", href: "/reports", icon: FileText },
  { name: "Settings", href: "/settings", icon: Settings },
]

export function Sidebar({ isMobileOpen = false, onMobileClose, isDesktopOpen = true, onDesktopClose }: { isMobileOpen?: boolean, onMobileClose?: () => void, isDesktopOpen?: boolean, onDesktopClose?: () => void }) {
  const logout = useAuthStore((state) => state.logout)
  const navigate = useNavigate()
  const { data: settings } = useSettings()

  const handleLogout = () => {
    logout()
    navigate("/login")
  }

  return (
    <>
      {/* Mobile overlay */}
      {isMobileOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40 lg:hidden transition-opacity" 
          onClick={onMobileClose} 
        />
      )}

      {/* Sidebar */}
      <div className={cn(
        "fixed inset-y-0 left-0 bg-[#2A1B54] border-r border-white/10 transition-transform duration-300 z-50 flex flex-col w-64",
        isMobileOpen ? "translate-x-0" : "-translate-x-full",
        isDesktopOpen ? "lg:translate-x-0" : "lg:-translate-x-full"
      )}>
        <div className="flex h-16 shrink-0 items-center px-4 border-b border-white/10 justify-between overflow-hidden">
          {/* 3:1 Logo Placeholder instead of 'Billing System' */}
          <div className={cn(
            "w-[168px] h-14 rounded flex items-center justify-center text-xs font-medium shrink-0 overflow-hidden",
            !settings?.store_logo && "bg-white/5 border border-white/10 text-violet-200"
          )}>
            {settings?.store_logo ? <img src={getFileUrl(settings.store_logo)} alt="Logo" className="w-full h-full object-contain" /> : "LOGO"}
          </div>
          <Button variant="ghost" size="icon" className="lg:hidden text-violet-200 hover:text-white" onClick={onMobileClose}>
            <X className="w-5 h-5" />
          </Button>
          <Button variant="ghost" size="icon" className="hidden lg:flex text-violet-200 hover:text-white" onClick={onDesktopClose}>
            <X className="w-5 h-5" />
          </Button>
        </div>
        
        <div className="flex flex-1 flex-col overflow-y-auto pt-5 pb-4">
          <nav className="flex-1 space-y-1 px-3">
            {navigation.map((item) => (
              <NavLink
                key={item.name}
                to={item.href}
                onClick={() => isMobileOpen && onMobileClose?.()}
                className={({ isActive }) =>
                  cn(
                    isActive
                      ? "bg-white text-[#2A1B54] shadow-md font-semibold"
                      : "text-violet-200 hover:bg-white/10 hover:text-white",
                    "group flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors relative"
                  )
                }
              >
                <item.icon className="shrink-0 h-5 w-5 mr-3" aria-hidden="true" />
                <span>{item.name}</span>
              </NavLink>
            ))}
            
            <div className="my-2 border-t border-white/10"></div>
            
            <button
              onClick={handleLogout}
              className="w-full group flex items-center px-3 py-2 text-sm rounded-md transition-all duration-200 border border-rose-300/30 text-rose-300 hover:border-rose-400 hover:text-rose-100 hover:font-bold hover:bg-rose-500/20"
            >
              <LogOut className="shrink-0 h-5 w-5 mr-3" aria-hidden="true" />
              <span>Logout</span>
            </button>
          </nav>
        </div>
      </div>
    </>
  )
}
