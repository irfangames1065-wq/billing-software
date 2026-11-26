import React, { useState, useMemo, useEffect } from "react"
import { Search, Star, X, Settings, ShoppingCart } from "lucide-react"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { useInventoryItems, useInventoryCategories, useUpdateInventoryItem, useDeleteInventoryItem } from "@/modules/inventory/api"
import { FloatingInput } from "@/components/ui/floating-input"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"
import { isTamilScript } from "@/lib/tamilParties"

import { ManageCategories } from "./QuickAddManager/ManageCategories"
import { ManageLabels } from "./QuickAddManager/ManageLabels"
import { ManageItems } from "./QuickAddManager/ManageItems"

interface ItemSelectorModalProps {
  open: boolean
  onClose: () => void
  onSelect: (itemName: string, itemObj?: any, overrideRate?: number) => void
  context?: 'sale' | 'purchase'
  englishMode?: boolean
}

export function ItemSelectorModal({ open, onClose, onSelect, context, englishMode: initialEnglishMode }: ItemSelectorModalProps) {
  const { data: items } = useInventoryItems()
  const { data: categories } = useInventoryCategories()
  const { mutateAsync: updateItem } = useUpdateInventoryItem()
  const { mutateAsync: deleteItem } = useDeleteInventoryItem()
  const { toast } = useToast()
  
  const [search, setSearch] = useState("")
  const [activeTab, setActiveTab] = useState<string>("all")
  const [englishMode, setEnglishMode] = useState(initialEnglishMode || false)
  const [isManageFeatured, setIsManageFeatured] = useState(false)
  const [featuredDraft, setFeaturedDraft] = useState<Record<string, boolean>>({})
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    if (open && initialEnglishMode !== undefined) {
      setEnglishMode(initialEnglishMode)
    }
  }, [open, initialEnglishMode])

  // Mode state
  const [mode, setMode] = useState<"select" | "manage">("select")
  const [manageTab, setManageTab] = useState<"items" | "categories" | "labels">("items")

  const handleToggleEditMode = () => {
    if (isManageFeatured) {
      setFeaturedDraft({})
    } else {
      const initialDraft: Record<string, boolean> = {}
      items?.forEach((i: any) => {
        initialDraft[i.id] = i.isFeatured || false
      })
      setFeaturedDraft(initialDraft)
    }
    setIsManageFeatured(!isManageFeatured)
  }

  const handleSaveFeatured = async () => {
    setIsSaving(true)
    try {
      const changes: any[] = []
      items?.forEach((i: any) => {
        if (featuredDraft[i.id] !== undefined && featuredDraft[i.id] !== (i.isFeatured || false)) {
          changes.push({ id: i.id, payload: { isFeatured: featuredDraft[i.id] } })
        }
      })
      await Promise.all(changes.map(change => updateItem(change)))
      setIsManageFeatured(false)
      setFeaturedDraft({})
      toast({ title: "Featured items saved", variant: "success" })
    } catch (err) {
      console.error(err)
      toast({ title: "Failed to save featured items", variant: "destructive" })
    } finally {
      setIsSaving(false)
    }
  }

  const processedCategories = useMemo(() => {
    if (!categories || !Array.isArray(categories)) return []
    // Remove scope filtering completely so Sales and Purchases share categories
    return categories
  }, [categories, context])

  const contextItems = useMemo(() => {
    if (!items || !Array.isArray(items)) return []
    if (context) {
      // Strict mode: only show items that belong to the current module (sale or purchase)
      return items.filter((i: any) => i.itemType === context)
    }
    // No context (other modules): fall back to intelligent deduplication
    const itemMap = new Map()
    items.forEach((i: any) => {
      if (!i.name) return
      const name = i.name.toLowerCase().trim()
      if (!itemMap.has(name)) {
        itemMap.set(name, i)
      }
    })
    return Array.from(itemMap.values())
  }, [items, context])

  const featuredItems = useMemo(() => {
    return contextItems.filter((i: any) => i.isFeatured)
  }, [contextItems])

  const filteredItems = useMemo(() => {
    let list = []
    if (activeTab === "all") list = contextItems
    else if (activeTab === "featured") list = featuredItems
    else list = contextItems.filter((item: any) => item.categoryId === activeTab)

    // Apply sort order
    list.sort((a: any, b: any) => (a.sortOrder || 0) - (b.sortOrder || 0))

    if (search.trim() !== "") {
      const q = search.toLowerCase()
      list = list.filter((item: any) => {
        const nameMatch = item.name.toLowerCase().includes(q) || (item.nameTamil && item.nameTamil.toLowerCase().includes(q))
        const tagsMatch = item.tags && item.tags.toLowerCase().includes(q)
        return nameMatch || tagsMatch
      })
    }
    return list
  }, [contextItems, activeTab, search, featuredItems])

  return (
    <Dialog open={open} onOpenChange={(val) => !val && onClose()}>
        <DialogContent 
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.stopPropagation()
            }
          }}
          className="max-w-[1200px] w-[95vw] h-[85dvh] md:h-[85dvh] m-0 p-0 rounded-2xl flex flex-col bg-bg border border-border overflow-hidden [&>button]:hidden shadow-2xl"
        >
          {/* Main Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-3 sm:px-6 sm:py-4 border-b bg-surface gap-3 shadow-sm z-20">
            <div className="flex items-center justify-between w-full sm:w-auto">
              <DialogTitle className="text-base sm:text-lg font-bold flex items-center gap-2 text-text-primary">
                {mode === "select" ? "Fullscreen Browser" : "Quick Add Manager"}
                {isManageFeatured && mode === "select" && <span className="text-[10px] bg-yellow-100 text-yellow-800 px-1.5 py-0.5 rounded-full font-bold ml-2">EDIT MODE</span>}
              </DialogTitle>
              <button 
                type="button" 
                onClick={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  onClose()
                }} 
                className="sm:hidden p-1.5 hover:bg-black/5 rounded-full bg-red-100 text-red-600 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            {mode === "select" && (
              <div className="flex-1 w-full max-w-xl mx-auto sm:mx-0 relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary z-10" />
                <FloatingInput 
                  type="text" 
                  label=""
                  placeholder="Search items by name or tags..." 
                  className="w-full pl-9 h-10 border-border/40 focus:border-primary shadow-sm rounded-lg"
                  value={search}
                  onChange={(e: any) => setSearch(e.target.value)}
                  onKeyDown={(e: React.KeyboardEvent) => {
                    if (e.key === "Enter") {
                      e.preventDefault()
                      e.stopPropagation()
                      if (filteredItems.length > 0 && !isManageFeatured) {
                        const item = filteredItems[0]
                        const selectedName = !englishMode ? (item.nameTamil || item.name) : item.name
                        onSelect(selectedName, item)
                        onClose()
                      }
                    }
                  }}
                  englishMode={englishMode}
                  autoFocus
                />
              </div>
            )}

            <div className="flex items-center gap-2 sm:gap-3 overflow-x-auto custom-scrollbar pb-1 sm:pb-0 shrink-0">
              {/* Mode Switcher */}
              <div className="flex bg-black/5 p-1 rounded-lg border border-border/50">
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    setMode("select")
                  }}
                  className={`px-3 py-1 text-xs font-semibold rounded-md flex items-center gap-1.5 transition-colors ${mode === "select" ? "bg-white shadow-sm text-primary" : "text-text-secondary hover:text-text-primary"}`}
                >
                  <ShoppingCart className="w-3.5 h-3.5" /> Select Mode
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    setMode("manage")
                  }}
                  className={`px-3 py-1 text-xs font-semibold rounded-md flex items-center gap-1.5 transition-colors ${mode === "manage" ? "bg-white shadow-sm text-primary" : "text-text-secondary hover:text-text-primary"}`}
                >
                  <Settings className="w-3.5 h-3.5" /> Manage Mode
                </button>
              </div>

              {mode === "select" && (
                <>
                  <div className="flex items-center gap-1.5 ml-2 mr-2">
                    <Label htmlFor="english-mode-modal" className="text-[11px] font-medium whitespace-nowrap cursor-pointer">English</Label>
                    <Switch id="english-mode-modal" checked={englishMode} onCheckedChange={setEnglishMode} className="scale-75" />
                  </div>
                  
                  {!isManageFeatured ? (
                    <button 
                      type="button"
                      onClick={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        handleToggleEditMode()
                      }} 
                      className="h-9 rounded-md transition-colors flex items-center gap-1.5 px-3 border bg-bg text-text-secondary border-border hover:bg-black/5 shadow-sm"
                    >
                      <Star className="w-4 h-4" />
                      <span className="text-[13px] font-medium whitespace-nowrap">Edit Featured</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5 border border-yellow-300 bg-yellow-50 rounded-md p-1 px-1.5 h-9 shadow-sm">
                      <button 
                        type="button"
                        onClick={(e) => {
                          e.preventDefault()
                          e.stopPropagation()
                          handleSaveFeatured()
                        }} 
                        disabled={isSaving}
                        className="px-3 h-7 rounded hover:bg-yellow-100 text-yellow-800 transition-colors flex items-center gap-1 font-bold text-[13px]"
                      >
                        {isSaving ? "Saving..." : "Save"}
                      </button>
                      <button 
                        type="button"
                        onClick={(e) => {
                          e.preventDefault()
                          e.stopPropagation()
                          handleToggleEditMode()
                        }} 
                        disabled={isSaving}
                        className="px-3 h-7 rounded hover:bg-red-100 text-red-600 transition-colors flex items-center gap-1 font-bold text-[13px]"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </>
              )}
              
              <button 
                type="button"
                onClick={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  onClose()
                }} 
                className="hidden sm:flex h-9 px-4 hover:bg-red-50 rounded-md bg-red-50/50 text-red-600 border border-red-100 transition-colors items-center gap-1.5 font-bold shadow-sm"
              >
                <span className="text-[13px]">Close</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col md:flex-row flex-1 overflow-hidden relative">
            
            {/* Sidebar / Tabs */}
            <div className="md:w-56 border-b md:border-b-0 md:border-r bg-surface flex-shrink-0 flex md:flex-col overflow-x-auto md:overflow-y-auto custom-scrollbar p-3 sm:p-4 gap-2 shadow-[2px_0_10px_-5px_rgba(0,0,0,0.1)] z-10">
              
              {mode === "select" ? (
                <>
                  <div className="text-[10px] font-bold text-text-muted uppercase tracking-wider px-2 py-1.5 mb-1 hidden md:block">Categories</div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                      setActiveTab("all")
                      setSearch("")
                    }}
                    className={`px-3 py-2 rounded-lg whitespace-nowrap text-sm font-semibold text-left transition-all flex items-center ${activeTab === "all" ? "bg-primary text-white shadow-md shadow-primary/20" : "text-text-secondary hover:bg-black/5 hover:text-text-primary"}`}
                  >
                    All Items
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                      setActiveTab("featured")
                      setSearch("")
                    }}
                    className={`px-3 py-2 rounded-lg whitespace-nowrap text-sm font-semibold text-left transition-all flex items-center gap-2 ${activeTab === "featured" ? "bg-primary text-white shadow-md shadow-primary/20" : "text-text-secondary hover:bg-black/5 hover:text-text-primary"}`}
                  >
                    <Star className={`w-4 h-4 ${activeTab === "featured" ? "fill-white" : ""}`} />
                    Featured
                  </button>
                  <div className="h-px bg-border/50 my-1.5 hidden md:block" />
                  {processedCategories.map((cat: any) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        setActiveTab(cat.id)
                        setSearch("")
                      }}
                      className={`px-3 py-2 rounded-lg whitespace-nowrap text-[13px] font-medium text-left transition-all flex items-center ${activeTab === cat.id ? "bg-primary text-white shadow-md shadow-primary/20" : "text-text-secondary hover:bg-black/5 hover:text-text-primary"}`}
                    >
                      {cat.name.replace(" Category", "")}
                    </button>
                  ))}
                </>
              ) : (
                <>
                  <div className="text-[10px] font-bold text-text-muted uppercase tracking-wider px-2 py-1.5 mb-1 hidden md:block">Manage</div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                      setManageTab("items")
                    }}
                    className={`px-3 py-2 rounded-lg whitespace-nowrap text-sm font-semibold text-left transition-all flex items-center ${manageTab === "items" ? "bg-primary text-white shadow-md shadow-primary/20" : "text-text-secondary hover:bg-black/5 hover:text-text-primary"}`}
                  >
                    Reorder Items
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                      setManageTab("categories")
                    }}
                    className={`px-3 py-2 rounded-lg whitespace-nowrap text-sm font-semibold text-left transition-all flex items-center ${manageTab === "categories" ? "bg-primary text-white shadow-md shadow-primary/20" : "text-text-secondary hover:bg-black/5 hover:text-text-primary"}`}
                  >
                    Categories
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                      setManageTab("labels")
                    }}
                    className={`px-3 py-2 rounded-lg whitespace-nowrap text-sm font-semibold text-left transition-all flex items-center ${manageTab === "labels" ? "bg-primary text-white shadow-md shadow-primary/20" : "text-text-secondary hover:bg-black/5 hover:text-text-primary"}`}
                  >
                    Manage Labels
                  </button>
                  
                  {(manageTab === "items" || manageTab === "labels") && (
                    <div className="mt-4 pt-4 border-t border-border/50">
                      <div className="text-[10px] font-bold text-text-muted uppercase tracking-wider px-2 py-1.5 mb-1 hidden md:block">Filter By Category</div>
                      <select 
                        value={activeTab} 
                        onChange={(e) => setActiveTab(e.target.value)}
                        className="w-full text-xs h-8 rounded-md border border-border/50 bg-bg px-2 focus:outline-none focus:border-primary shadow-sm"
                      >
                        <option value="featured">★ Featured</option>
                        {processedCategories.map((cat: any) => (
                          <option key={cat.id} value={cat.id}>{cat.name.replace(" Category", "")}</option>
                        ))}
                        <option value="all">All Items</option>
                      </select>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Content Area */}
            <div className="flex-1 overflow-hidden bg-bg/50 relative">
              
              {mode === "select" ? (
                <div className="h-full overflow-y-auto p-3 sm:p-4 custom-scrollbar bg-gradient-to-br from-bg to-surface">
                  {filteredItems.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full text-text-secondary space-y-3">
                      <div className="w-16 h-16 rounded-full bg-black/5 flex items-center justify-center">
                        <Search className="w-8 h-8 opacity-20" />
                      </div>
                      <p className="font-medium text-sm">No items found.</p>
                      {search && <p className="text-xs text-text-muted">Try a different search term.</p>}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2 sm:gap-3">
                        {filteredItems.map((item: any) => {
                          const isStarred = isManageFeatured ? featuredDraft[item.id] : item.isFeatured;
                          const handleSelectItem = (e?: React.MouseEvent | React.KeyboardEvent, customName?: string, rate?: number) => {
                            e?.preventDefault()
                            e?.stopPropagation()
                            if (isManageFeatured) {
                              setFeaturedDraft(prev => ({ ...prev, [item.id]: !prev[item.id] }))
                              return
                            }
                            const finalName = customName || (!englishMode ? (item.nameTamil || item.name) : item.name)
                            onSelect(finalName, item, rate)
                            onClose()
                          }

                          return (
                            <div
                              key={item.id}
                              onClick={(e) => {
                                if (isManageFeatured) {
                                  e.preventDefault()
                                  e.stopPropagation()
                                  setFeaturedDraft(prev => ({ ...prev, [item.id]: !prev[item.id] }))
                                } else {
                                  handleSelectItem(e)
                                }
                              }}
                              className={`flex flex-col items-center p-2 px-3 border rounded-xl bg-white transition-all duration-200 group text-center relative h-full w-full cursor-pointer ${isManageFeatured ? 'hover:-translate-y-0.5' : ''} ${isManageFeatured && isStarred ? 'border-yellow-400 bg-yellow-50 shadow-md ring-2 ring-yellow-400/20' : 'border-violet-100 hover:border-primary/40 hover:bg-primary/5 hover:shadow-lg hover:-translate-y-0.5 shadow-sm'}`}
                            >
                              {isManageFeatured && (
                                <div className="absolute top-2 right-2 transition-transform active:scale-75">
                                  <Star className={`w-4 h-4 transition-colors ${isStarred ? 'fill-yellow-400 text-yellow-500' : 'text-gray-300'}`} />
                                </div>
                              )}
                              
                              <div className="flex flex-col items-center w-full mb-2 mt-1">
                                {!englishMode ? (
                                  <button 
                                    type="button" 
                                    onClick={(e) => handleSelectItem(e)}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter" || e.key === " ") {
                                        e.preventDefault()
                                        e.stopPropagation()
                                        handleSelectItem(e)
                                      }
                                    }}
                                    className={`font-bold text-[14px] text-text-primary leading-tight w-full break-words ${!isManageFeatured ? 'group-hover:text-primary transition-colors' : 'pointer-events-none'}`}
                                  >
                                    {item.nameTamil || item.name}
                                  </button>
                                ) : (
                                  <button 
                                    type="button" 
                                    onClick={(e) => handleSelectItem(e)}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter" || e.key === " ") {
                                        e.preventDefault()
                                        e.stopPropagation()
                                        handleSelectItem(e)
                                      }
                                    }}
                                    className={`font-bold text-[14px] text-text-primary leading-tight w-full break-words ${!isManageFeatured ? 'group-hover:text-primary transition-colors' : 'pointer-events-none'}`}
                                  >
                                    {item.name}
                                  </button>
                                )}
                              </div>

                              {!isManageFeatured && (
                                <div className="flex flex-wrap gap-1 justify-center mt-auto w-full pb-1">
                                  {(() => {
                                    if (!item.tags) return null;
                                    let parsedTags: any[] = []
                                    try {
                                      const parsed = JSON.parse(item.tags)
                                      if (Array.isArray(parsed)) parsedTags = parsed
                                    } catch {
                                      parsedTags = item.tags.split(",").map((t: string) => ({ name: t.trim(), rate: 0 }))
                                    }
                                    const filteredTags = parsedTags.filter((tag: any) => {
                                      if (!tag.name) return false
                                      const isTamil = isTamilScript(tag.name)
                                      return !englishMode ? isTamil : !isTamil
                                    })
                                    return filteredTags.map((tag: any, i: number) => (
                                      <button 
                                        type="button" 
                                        key={i} 
                                        onClick={(e) => handleSelectItem(e, tag.name, Number(tag.rate))}
                                        onKeyDown={(e) => {
                                          if (e.key === "Enter" || e.key === " ") {
                                            e.preventDefault()
                                            e.stopPropagation()
                                            handleSelectItem(e, tag.name, Number(tag.rate))
                                          }
                                        }}
                                        className="px-2 py-0.5 bg-black/5 hover:bg-primary hover:text-white text-[10px] font-semibold rounded-md text-text-secondary border border-border/50 transition-all cursor-pointer shadow-sm active:scale-95"
                                      >
                                        {tag.name} {Number(tag.rate) > 0 ? `(₹${tag.rate})` : ""}
                                      </button>
                                    ))
                                  })()}
                                </div>
                              )}
                              
                              {!isManageFeatured && (
                                <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <button 
                                    type="button" 
                                    onClick={async (e) => {
                                      e.stopPropagation()
                                      e.preventDefault()
                                      const newName = window.prompt("Edit Item Name:", item.name)
                                      if(newName && newName !== item.name) {
                                        try {
                                          await updateItem({ id: item.id, payload: { name: newName } })
                                          toast({ title: "Item updated", variant: "success" })
                                        } catch(err) {
                                          toast({ title: "Failed to update item", variant: "destructive" })
                                        }
                                      }
                                    }}
                                    className="w-5 h-5 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-[10px] hover:bg-blue-200 transition-colors shadow-sm"
                                    title="Edit Item"
                                  >
                                    ✎
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                    </div>
                  )}
                </div>
              ) : (
                <div className="h-full overflow-hidden">
                  {manageTab === "items" && <ManageItems categories={categories} activeCategoryTab={activeTab} />}
                  {manageTab === "categories" && <ManageCategories />}
                  {manageTab === "labels" && <ManageLabels activeCategoryTab={activeTab} />}
                </div>
              )}
            </div>
          </div>
      </DialogContent>
    </Dialog>
  )
}
