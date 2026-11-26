import { useState } from "react"
import { Plus, Menu, Truck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useNavigate } from "react-router-dom"
import { UniversalSearch } from "./UniversalSearch"
import { usePageStore } from "@/stores/page"
import { useEwayPortalStore } from "@/stores/ewayPortal"
import { useSettings } from "@/modules/settings/api"
import { cn, getFileUrl } from "@/lib/utils"

export function Header({ onToggleMobileSidebar, onToggleDesktopSidebar, isDesktopSidebarOpen }: { onToggleMobileSidebar?: () => void, onToggleDesktopSidebar?: () => void, isDesktopSidebarOpen?: boolean }) {
  const navigate = useNavigate()
  const pageTitle = usePageStore((state) => state.title)
  const { data: settings } = useSettings()
  const openEwayPortal = useEwayPortalStore((state) => state.openPortal)

  const handleDoubleClick = () => {
    const meta = document.querySelector('meta[name="viewport"]');
    if (meta) {
      const initialContent = meta.getAttribute('content') || 'width=device-width, initial-scale=1.0';
      meta.setAttribute('content', 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no');
      
      setTimeout(() => {
        meta.setAttribute('content', initialContent);
      }, 300);
    }
  };

  return (
    <header onDoubleClick={handleDoubleClick} className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-x-4 border-b border-border bg-surface px-4 shadow-sm sm:gap-x-6 sm:px-6 lg:px-8 transition-all duration-300 select-none">
      <div className="flex flex-1 gap-x-4 self-stretch lg:gap-x-6 items-center justify-between">
        
        {/* Left Side: Hamburger, Logo, Page Title */}
        <div className="flex items-center gap-4 flex-1">
          {/* Mobile Hamburger */}
          {onToggleMobileSidebar && (
            <Button variant="ghost" size="icon" onClick={onToggleMobileSidebar} className="lg:hidden -ml-2 text-text-secondary hover:text-text-primary">
              <Menu className="h-6 w-6" />
            </Button>
          )}

          {/* Desktop Hamburger (when sidebar is closed) */}
          {onToggleDesktopSidebar && !isDesktopSidebarOpen && (
            <Button variant="ghost" size="icon" onClick={onToggleDesktopSidebar} className="hidden lg:flex -ml-2 text-text-secondary hover:text-text-primary">
              <Menu className="h-6 w-6" />
            </Button>
          )}
          
          <div className="flex items-center gap-4">
            {/* Logo in Header (visible if mobile, or if desktop sidebar is closed) */}
            <div className={cn(
              "w-[168px] h-14 rounded flex items-center justify-center text-xs font-medium shrink-0 transition-all overflow-hidden",
              !settings?.store_logo && "bg-muted/50 border border-border/50 text-text-muted",
              !isDesktopSidebarOpen ? "lg:flex" : "lg:hidden"
            )}>
              {settings?.store_logo ? <img src={getFileUrl(settings.store_logo)} alt="Logo" className="w-full h-full object-contain" /> : "LOGO"}
            </div>

            {/* Page Title (Hidden on mobile) */}
            {pageTitle && (
              <>
                <div className="hidden lg:block h-6 w-px bg-border mx-2" />
                <h1 className="hidden md:block text-xl font-bold tracking-tight text-text-primary">{pageTitle}</h1>
              </>
            )}
          </div>
        </div>

        {/* Right Side: Search and Quick Actions */}
        <div className="flex items-center gap-2 lg:gap-3">
          <div className="hidden sm:block">
            <UniversalSearch />
          </div>

          {/* E-Way Bill Official Portal Button */}
          <Button 
            variant="outline" 
            size="sm" 
            onClick={openEwayPortal}
            className="flex items-center gap-1.5 border-violet-300 text-violet-700 hover:bg-violet-50 hover:text-violet-900 rounded-full px-3 sm:px-3.5 h-9 font-medium shadow-sm transition-all"
            title="Open Official Government E-Way Bill Portal"
          >
            <Truck className="w-4 h-4 text-violet-600 shrink-0" />
            <span className="text-xs sm:text-sm font-semibold">E-Way Bill</span>
          </Button>
          
          <Button 
            variant="default" 
            size="sm" 
            onClick={() => navigate('/purchase/new')}
            className="hidden sm:flex bg-violet-600 hover:bg-violet-700 text-white rounded-full px-4 h-9"
          >
            <Plus className="w-4 h-4 mr-1" />
            New Bill
          </Button>
        </div>
      </div>
    </header>
  )
}
