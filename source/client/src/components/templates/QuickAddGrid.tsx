import React, { useState, useMemo } from "react"
import { Button } from "@/components/ui/button"
import { LayoutGrid, ChevronDown, ChevronUp } from "lucide-react"
import { useInventoryItems, useInventoryCategories } from "../../modules/inventory/api"
import { Label } from "@/components/ui/label"
import { isTamilScript } from "@/lib/tamilParties"

interface QuickAddGridProps {
  inventoryMode: "sale" | "purchase"
  onAddItem: (itemName: string, itemObj?: any, overrideRate?: number) => void
  onOpenFullscreen: () => void
  isQuickAddOpen: boolean
  setIsQuickAddOpen: (isOpen: boolean) => void
  activeCategoryTab: string
  setActiveCategoryTab: (tab: string) => void
  englishMode?: boolean
}

export function QuickAddGrid({
  inventoryMode,
  onAddItem,
  onOpenFullscreen,
  isQuickAddOpen,
  setIsQuickAddOpen,
  activeCategoryTab,
  setActiveCategoryTab,
  englishMode = false
}: QuickAddGridProps) {
  const { data: inventory = [] } = useInventoryItems()
  const { data: categories = [] } = useInventoryCategories()

  // Filter categories
  const visibleCategories = categories

  // Filter items based on active tab
  const visibleItems = useMemo(() => {
    // 1. Strictly filter to only items that belong to the current module
    const moduleItems = inventory.filter((i: any) => i.itemType === inventoryMode)

    // 2. Apply category filtering
    return moduleItems.filter((i: any) => {
      if (activeCategoryTab === "featured") {
        return i.isFeatured
      } else if (activeCategoryTab === "all") {
        return true
      } else {
        return i.categoryId === activeCategoryTab
      }
    })
  }, [inventory, inventoryMode, activeCategoryTab])

  return (
    <>
      <div className="flex items-center gap-2">
        <div className="h-4 w-[1px] bg-border/60 hidden sm:block shrink-0"></div>

        <button 
          type="button" 
          onClick={() => setIsQuickAddOpen(!isQuickAddOpen)} 
          className="flex items-center gap-1 text-sm font-semibold text-text-primary hover:text-primary transition-colors shrink-0 border border-border/50 px-1.5 py-0.5 rounded bg-surface shadow-sm"
        >
          {isQuickAddOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">Quick Add Items</span>
          <span className="sm:hidden">Labels</span>
        </button>
      </div>
      
      {isQuickAddOpen && (
        <div className="hidden sm:flex gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setActiveCategoryTab("featured")}
            className={`px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${activeCategoryTab === "featured" ? "bg-violet-100 text-violet-700 shadow-sm border border-violet-300" : "bg-surface border border-border text-text-secondary hover:bg-black/5"}`}
          >
            ★ Featured
          </button>
          {visibleCategories.map((cat: any) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategoryTab(cat.id)}
              className={`px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${activeCategoryTab === cat.id ? "bg-violet-100 text-violet-700 shadow-sm border border-violet-300" : "bg-surface border border-border text-text-secondary hover:bg-black/5"}`}
            >
              {cat.name.replace(" Category", "")}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setActiveCategoryTab("all")}
            className={`px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${activeCategoryTab === "all" ? "bg-violet-100 text-violet-700 shadow-sm border border-violet-300" : "bg-surface border border-border text-text-secondary hover:bg-black/5"}`}
          >
            All
          </button>
        </div>
      )}
      
      <Button 
        type="button" 
        variant="outline" 
        size="sm" 
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onOpenFullscreen();
        }} 
        className="shrink-0 h-6 text-[10px] border-primary/30 text-primary hover:bg-primary/10 px-2 sm:px-3 hidden sm:flex"
      >
        <LayoutGrid className="w-3 h-3 sm:mr-1" /> 
        <span>Fullscreen Browser</span>
      </Button>
    </>
  )
}

export function QuickAddGridContent({
  inventoryMode,
  onAddItem,
  onOpenFullscreen,
  activeCategoryTab,
  setActiveCategoryTab,
  englishMode = false
}: Omit<QuickAddGridProps, "isQuickAddOpen" | "setIsQuickAddOpen">) {
  const { data: inventory = [] } = useInventoryItems()
  const { data: categories = [] } = useInventoryCategories()

  const visibleCategories = categories

  const visibleItems = useMemo(() => {
    // 1. Strictly filter to only items that belong to the current module
    const moduleItems = inventory.filter((i: any) => i.itemType === inventoryMode)

    // 2. Apply category filtering
    return moduleItems.filter((i: any) => {
      if (activeCategoryTab === "featured") return i.isFeatured
      if (activeCategoryTab === "all") return true
      return i.categoryId === activeCategoryTab
    })
  }, [inventory, inventoryMode, activeCategoryTab])

  return (
    <div className="animate-in slide-in-from-top-2 fade-in duration-200 mb-3">
      {/* Mobile Category Dropdown and Items Button */}
      <div className="sm:hidden mb-2 pb-2 border-b border-border/40 flex items-center gap-2">
        <select 
          value={activeCategoryTab} 
          onChange={(e) => setActiveCategoryTab(e.target.value)}
          className="flex-1 text-xs h-7 rounded border border-border/50 bg-surface px-2 focus:outline-none focus:border-primary"
        >
          <option value="featured">★ Featured</option>
          {visibleCategories.map((cat: any) => (
            <option key={cat.id} value={cat.id}>{cat.name.replace(" Category", "")}</option>
          ))}
          <option value="all">All Items</option>
        </select>

        <Button 
          type="button" 
          variant="outline" 
          size="sm" 
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onOpenFullscreen();
          }} 
          className="shrink-0 h-7 text-xs border-primary/30 text-primary hover:bg-primary/10 px-2.5"
        >
          <LayoutGrid className="w-3.5 h-3.5 mr-1" /> 
          <span>Items</span>
        </Button>
      </div>

      {/* Items Grid for Active Tab */}
      <div 
        className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-0.5 bg-surface p-0.5 rounded-md border border-border/50 max-h-[30vh] sm:max-h-32 overflow-y-auto touch-pan-y custom-scrollbar"
        style={{ WebkitOverflowScrolling: "touch", touchAction: "pan-y" }}
      >
        {visibleItems.map((invItem: any) => (
          <div key={invItem.id} className="group relative flex items-center h-full touch-pan-y">
            <button
              type="button"
              style={{ touchAction: "pan-y" }}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onAddItem(!englishMode ? (invItem.nameTamil || invItem.name) : invItem.name, invItem);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  e.stopPropagation();
                  onAddItem(!englishMode ? (invItem.nameTamil || invItem.name) : invItem.name, invItem);
                }
              }}
              className="w-full h-full min-h-[32px] py-1 px-0.5 bg-bg border border-border rounded text-[10px] sm:text-[11px] transition-colors flex flex-col items-center justify-center gap-0 group relative shadow-sm cursor-pointer hover:border-primary/50 hover:bg-primary/5 touch-pan-y"
            >
              {!englishMode ? (
                <span className="block font-bold text-xs group-hover:text-primary transition-colors group-hover:underline decoration-primary underline-offset-2 leading-[1.2]">
                  {invItem.nameTamil || invItem.name}
                </span>
              ) : (
                <span className="block font-medium text-xs group-hover:text-primary transition-colors group-hover:underline decoration-primary underline-offset-2 leading-[1.2]">
                  {invItem.name}
                </span>
              )}
              {invItem.tags && (
                <div className="flex flex-wrap gap-1 justify-center mt-1">
                  {(() => {
                    let parsedTags: any[] = []
                    try {
                      const parsed = JSON.parse(invItem.tags)
                      if (Array.isArray(parsed)) parsedTags = parsed
                    } catch {
                      parsedTags = invItem.tags.split(",").map((t: string) => ({ name: t.trim(), rate: 0 }))
                    }
                    const filteredTags = parsedTags.filter((tag: any) => {
                      if (!tag.name) return false
                      const isTamil = isTamilScript(tag.name)
                      return !englishMode ? isTamil : !isTamil
                    })
                    return filteredTags.map((tag: any, i: number) => (
                      <div 
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          onAddItem(tag.name, invItem, Number(tag.rate));
                        }} 
                        key={i} 
                        className="px-1 py-0.5 bg-black/5 hover:bg-primary/10 text-[8px] font-medium rounded whitespace-nowrap text-text-secondary hover:text-primary transition-colors cursor-pointer leading-none"
                      >
                        {tag.name} {Number(tag.rate) > 0 ? `(₹${tag.rate})` : ""}
                      </div>
                    ))
                  })()}
                </div>
              )}
            </button>
          </div>
        ))}
        {visibleItems.length === 0 && (
          <div className="col-span-full py-4 text-center text-xs text-text-muted">
            No items found in this category.
          </div>
        )}
      </div>
    </div>
  )
}
