import { Filter, ArrowUp, ArrowDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Combobox } from "@/components/ui/combobox"
import { usePageStore } from "@/stores/page"

export function HistoryFilterBar({
  filters,
  setFilters,
  sortBy,
  setSortBy,
  sortOrder,
  setSortOrder,
  uniqueParties,
  uniqueItems,
}: any) {
  const activeCount = Object.values(filters).filter(v => !!v).length

  const englishMode = usePageStore(state => state.englishMode)

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm" className="h-9 relative">
            <Filter className="w-4 h-4 mr-2" />
            Filters
            {activeCount > 0 && (
              <Badge variant="default" className="ml-2 w-5 h-5 p-0 flex items-center justify-center rounded-full text-[10px]">
                {activeCount}
              </Badge>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-80 p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-semibold text-sm">Filter Records</h4>
            {activeCount > 0 && (
              <Button variant="ghost" size="sm" onClick={() => setFilters({})} className="h-auto p-0 text-xs text-primary">
                Clear all
              </Button>
            )}
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Start Date</Label>
                <Input type="date" className="h-8 text-xs" value={filters.startDate || ""} onChange={e => setFilters({ ...filters, startDate: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">End Date</Label>
                <Input type="date" className="h-8 text-xs" value={filters.endDate || ""} onChange={e => setFilters({ ...filters, endDate: e.target.value })} />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Supplier / Customer</Label>
              <Combobox
                options={uniqueParties || []}
                value={filters.partyId || ""}
                onChange={(val) => setFilters({ ...filters, partyId: val })}
                placeholder="Search name..."
                className="h-8 text-xs"
                englishMode={englishMode}
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Item / Product</Label>
              <Combobox
                options={uniqueItems || []}
                value={filters.itemId || ""}
                onChange={(val) => setFilters({ ...filters, itemId: val })}
                placeholder="Search item..."
                className="h-8 text-xs"
                englishMode={englishMode}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Min Price (₹)</Label>
                <Input type="number" placeholder="0" className="h-8 text-xs" value={filters.minPrice || ""} onChange={e => setFilters({ ...filters, minPrice: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Max Price (₹)</Label>
                <Input type="number" placeholder="Any" className="h-8 text-xs" value={filters.maxPrice || ""} onChange={e => setFilters({ ...filters, maxPrice: e.target.value })} />
              </div>
            </div>
          </div>
        </PopoverContent>
      </Popover>

      <div className="flex items-center gap-2 border border-border rounded-md px-1 py-1 bg-surface shadow-sm h-9">
        <Select value={sortBy} onValueChange={(val: any) => setSortBy(val)}>
          <SelectTrigger className="h-7 border-0 shadow-none focus:ring-0 bg-transparent text-sm w-[130px]">
            <SelectValue placeholder="Sort by" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="date">Bill Date</SelectItem>
            <SelectItem value="price">Price</SelectItem>
          </SelectContent>
        </Select>

        <div className="w-px h-4 bg-border mx-1" />

        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 rounded-sm"
          onClick={() => setSortOrder(sortOrder === "asc" ? "desc" : "asc")}
          title={sortOrder === "asc" ? "Ascending" : "Descending"}
        >
          {sortOrder === "asc" ? <ArrowUp className="w-4 h-4 text-text-primary" /> : <ArrowDown className="w-4 h-4 text-text-primary" />}
        </Button>
      </div>
    </div>
  )
}
