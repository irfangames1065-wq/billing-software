import * as React from "react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { ChevronDown, ChevronUp, Settings2 } from "lucide-react"

interface PageActionBarProps {
  children: React.ReactNode
  rightActions?: React.ReactNode
  className?: string
}

export function PageActionBar({ children, rightActions, className }: PageActionBarProps) {
  const [isMobileOpen, setIsMobileOpen] = React.useState(false)
  const [isDesktopOpen, setIsDesktopOpen] = React.useState(true)

  return (
    <div className={cn("sticky top-16 z-20 w-full bg-surface/95 backdrop-blur shadow-sm border-b border-border/50 transition-all", className)}>
      <div className="flex flex-col lg:flex-row justify-between items-center p-2 sm:px-4 gap-2">
        
        {/* Toggle Controls (Hidden if desktop closed or mobile closed) */}
        <div className={cn(
          "flex-1 flex flex-wrap gap-2 lg:gap-4 items-center lg:justify-center transition-all",
          isMobileOpen ? "flex" : "hidden lg:flex",
          !isDesktopOpen && "lg:!hidden"
        )}>
          {children}
        </div>

        {/* Action Buttons & Expand Toggles (Always Visible) */}
        <div className="flex items-center justify-between lg:justify-end gap-2 w-full lg:w-auto shrink-0 ml-auto">
          {/* Mobile Toggle */}
          <Button 
            variant="outline" 
            size="sm" 
            className="lg:hidden text-xs h-8 px-2 bg-surface"
            onClick={() => setIsMobileOpen(!isMobileOpen)}
          >
            <Settings2 className="w-4 h-4 mr-1" />
            {isMobileOpen ? "Hide Toggles" : "Show Toggles"}
          </Button>

          <div className="flex gap-2 items-center">
            {rightActions}
          </div>
        </div>

      </div>
    </div>
  )
}
