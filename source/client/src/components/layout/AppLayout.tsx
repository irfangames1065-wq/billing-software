import { Outlet } from "react-router-dom"
import { useState, Suspense } from "react"
import { Sidebar } from "./Sidebar"
import { cn } from "@/lib/utils"
import { BottomNav } from "./BottomNav"
import { Header } from "./Header"
import { useScrollDirection } from "@/hooks/useScrollDirection"
import { usePageStore } from "@/stores/page"
import { EwayOfficialPortalModal } from "@/components/templates/EwayOfficialPortalModal"

export function AppLayout() {
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false)
  const [isDesktopSidebarOpenState, setIsDesktopSidebarOpenState] = useState(true)
  const forceSidebarCollapsed = usePageStore((state) => state.forceSidebarCollapsed)
  useScrollDirection();

  const isDesktopSidebarOpen = forceSidebarCollapsed ? false : isDesktopSidebarOpenState;

  return (
    <div className="min-h-[100dvh] bg-bg">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 z-[100] bg-primary text-surface px-4 py-2 rounded-md font-medium">
        Skip to main content
      </a>
      <Sidebar 
        isMobileOpen={isMobileSidebarOpen} 
        onMobileClose={() => setIsMobileSidebarOpen(false)} 
        isDesktopOpen={isDesktopSidebarOpen}
        onDesktopClose={() => setIsDesktopSidebarOpenState(false)}
      />
      <div className={cn("flex flex-col min-h-[100dvh] transition-all duration-300", isDesktopSidebarOpen ? "lg:pl-64" : "")}>
        <Header 
          onToggleMobileSidebar={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)} 
          onToggleDesktopSidebar={() => setIsDesktopSidebarOpenState(!isDesktopSidebarOpenState)}
          isDesktopSidebarOpen={isDesktopSidebarOpen}
        />
        <main id="main-content" className="flex-1 pb-16 lg:pb-0">
          <div className="w-full p-4 sm:p-6 lg:p-6">
            <Suspense fallback={<div className="flex items-center justify-center h-[50vh]"><div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" /></div>}>
              <Outlet />
            </Suspense>
          </div>
        </main>
        <BottomNav />
      </div>
      <EwayOfficialPortalModal />
    </div>
  )
}
