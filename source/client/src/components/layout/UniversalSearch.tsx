import * as React from "react"
import { Search, Receipt, Package, Users, ShoppingCart, X } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { useSales } from "@/modules/sales/api"
import { usePurchases } from "@/modules/purchases/api"
import { useParties } from "@/modules/parties/api"
import { useInventoryItems } from "@/modules/inventory/api"
import { Command as CommandPrimitive } from "cmdk"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command"
import { cn } from "@/lib/utils"

export function UniversalSearch() {
  const [isExpanded, setIsExpanded] = React.useState(false)
  const [query, setQuery] = React.useState("")
  const inputRef = React.useRef<HTMLInputElement>(null)
  const containerRef = React.useRef<HTMLDivElement>(null)
  
  const navigate = useNavigate()
  const { data: sales } = useSales(undefined, { enabled: isExpanded })
  const { data: purchases } = usePurchases(undefined, { enabled: isExpanded })
  const { data: parties } = useParties({ enabled: isExpanded })
  const { data: inventory } = useInventoryItems({ enabled: isExpanded })

  const runCommand = React.useCallback((command: () => void) => {
    setIsExpanded(false)
    setQuery("")
    command()
  }, [])

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setIsExpanded(true)
        setTimeout(() => inputRef.current?.focus(), 50)
      }
    }
    document.addEventListener("keydown", down)
    return () => document.removeEventListener("keydown", down)
  }, [])

  // Click outside to close
  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        if (!query) {
          setIsExpanded(false)
        }
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [query])

  const handleContainerClick = () => {
    if (!isExpanded) {
      setIsExpanded(true)
      setTimeout(() => inputRef.current?.focus(), 50)
    }
  }

  return (
    <div ref={containerRef} className="relative z-50">
      <Command className="overflow-visible bg-transparent">
        <div 
          onClick={handleContainerClick}
          className={cn(
            "flex items-center transition-all duration-300 ease-out overflow-hidden rounded-full",
            isExpanded 
              ? "w-64 sm:w-72 md:w-80 bg-surface shadow-md ring-0 border-none cursor-text" 
              : "w-9 h-9 justify-center bg-transparent hover:bg-border/50 cursor-pointer"
          )}
        >
          <div className={cn(
            "flex items-center justify-center shrink-0 transition-colors",
            isExpanded ? "pl-3 text-text-muted" : "text-text-secondary"
          )}>
            <Search className={cn("transition-all duration-300", isExpanded ? "h-4 w-4" : "h-5 w-5")} />
          </div>
          
          {isExpanded && (
            <>
              <CommandPrimitive.Input
                ref={inputRef}
                value={query}
                onValueChange={setQuery}
                placeholder="Search everywhere..."
                className="flex h-10 w-full bg-transparent px-2.5 text-sm outline-none border-none ring-0 placeholder:text-text-muted"
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    e.preventDefault()
                    if (query) {
                      setQuery("")
                    } else {
                      setIsExpanded(false)
                    }
                  }
                }}
              />
              {query && (
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    setQuery("")
                    inputRef.current?.focus()
                  }}
                  className="pr-3 text-text-muted hover:text-text-primary transition-colors shrink-0"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </>
          )}
        </div>

        {/* Dropdown Results */}
        {isExpanded && query.trim() !== "" && (
          <div className="absolute top-full right-0 sm:left-0 sm:right-auto mt-2 w-full min-w-[280px] sm:min-w-full rounded-lg shadow-lg border border-border bg-surface overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
            <CommandList className="max-h-[60vh] overflow-y-auto p-1">
              <CommandEmpty className="py-6 text-center text-sm text-text-muted">No results found.</CommandEmpty>
              
              {sales && sales.length > 0 && (
                <CommandGroup heading="Sales">
                  {sales.map((sale: any) => (
                    <CommandItem key={sale.id} value={`sale ${sale.billNumber}`} onSelect={() => runCommand(() => navigate(`/sales/history`))}>
                      <Receipt className="mr-2 h-4 w-4 text-text-muted" />
                      <span>#{sale.billNumber} (Sale)</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
              
              {sales && sales.length > 0 && <CommandSeparator />}
              {purchases && purchases.length > 0 && (
                <CommandGroup heading="Purchases">
                  {purchases.map((purchase: any) => (
                    <CommandItem key={purchase.id} value={`purchase ${purchase.billNumber}`} onSelect={() => runCommand(() => navigate(`/purchase/history`))}>
                      <ShoppingCart className="mr-2 h-4 w-4 text-text-muted" />
                      <span>#{purchase.billNumber} (Purchase)</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
              
              {purchases && purchases.length > 0 && <CommandSeparator />}
              {parties && parties.length > 0 && (
                <CommandGroup heading="Parties">
                  {parties.map((party: any) => (
                    <CommandItem key={party.id} value={`party ${party.name}`} onSelect={() => runCommand(() => navigate(`/parties`))}>
                      <Users className="mr-2 h-4 w-4 text-text-muted" />
                      <span>{party.name}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
              
              {parties && parties.length > 0 && <CommandSeparator />}
              {inventory && inventory.length > 0 && (
                <CommandGroup heading="Items">
                  {inventory.map((item: any) => (
                    <CommandItem key={item.id} value={`item ${item.name} ${item.nameTamil || ''}`} onSelect={() => runCommand(() => navigate(`/inventory`))}>
                      <Package className="mr-2 h-4 w-4 text-text-muted" />
                      <span>{item.name} {item.nameTamil ? `(${item.nameTamil})` : ''}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
            </CommandList>
          </div>
        )}
      </Command>
    </div>
  )
}
