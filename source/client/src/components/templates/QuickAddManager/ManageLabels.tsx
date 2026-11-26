import React, { useState, useMemo } from "react"
import { useInventoryItems, useUpdateInventoryItem } from "@/modules/inventory/api"
import { Search, Plus, X, Pencil } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useToast } from "@/hooks/use-toast"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"

export function ManageLabels({ activeCategoryTab }: { activeCategoryTab: string }) {
  const [englishMode, setEnglishMode] = React.useState(false);
  const { data: items = [] } = useInventoryItems()
  const { mutateAsync: updateItem } = useUpdateInventoryItem()
  const { toast } = useToast()
  
  const [search, setSearch] = useState("")

  const filteredItems = useMemo(() => {
    let list = []
    if (activeCategoryTab === "all") {
      list = [...items]
    } else if (activeCategoryTab === "featured") {
      list = items.filter((i: any) => i.isFeatured)
    } else {
      list = items.filter((item: any) => item.categoryId === activeCategoryTab)
    }
    
    list.sort((a: any, b: any) => (a.sortOrder || 0) - (b.sortOrder || 0))

    if (search.trim() !== "") {
      const q = search.toLowerCase()
      list = list.filter((item: any) => {
        const nameMatch = item.name.toLowerCase().includes(q) || (item.nameTamil && item.nameTamil.toLowerCase().includes(q))
        return nameMatch
      })
    }
    return list
  }, [items, activeCategoryTab, search])

  const parseLabels = (tagsStr: string | null) => {
    if (!tagsStr) return []
    try {
      const parsed = JSON.parse(tagsStr)
      if (Array.isArray(parsed)) return parsed
    } catch {
      return tagsStr.split(",").map(t => ({ name: t.trim(), rate: 0 })).filter(t => t.name)
    }
    return []
  }

  return (
    <div className="flex flex-col h-full bg-bg">
      <div className="p-3 border-b border-border/50 bg-surface flex items-center justify-between sticky top-0 z-10 shadow-sm">
        <div>
          <div className="flex justify-between w-full items-center"><h2 className="text-sm font-bold text-text-primary">Manage Labels</h2><div className="flex items-center gap-2"><Label htmlFor="english-mode-labels" className="text-[10px]">English</Label><Switch id="english-mode-labels" checked={englishMode} onCheckedChange={setEnglishMode} className="scale-75" /></div></div>
          <p className="text-[10px] text-text-muted">Edit labels (tags) for individual items in this category.</p>
        </div>
        <div className="relative w-64">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-text-secondary z-10" />
          <Input englishMode={englishMode} 
            type="search" 
            placeholder="Search items to edit labels..." 
            className="pl-8 h-8 w-full bg-bg border border-border/50 rounded-md text-[12px] focus:outline-none focus:border-primary"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            variant="unstyled"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 custom-scrollbar space-y-3">
        {filteredItems.length === 0 ? (
          <div className="flex items-center justify-center h-32 text-text-muted text-sm border border-dashed rounded-lg">
            No items found.
          </div>
        ) : (
          filteredItems.map((item: any) => (
            <ItemLabelRow key={item.id} item={item} parseLabels={parseLabels} updateItem={updateItem} toast={toast} />
          ))
        )}
      </div>
    </div>
  )
}

function ItemLabelRow({ item, parseLabels, updateItem, toast }: any) {
  const currentLabels = parseLabels(item.tags)
  const [labels, setLabels] = useState<{name: string, rate: number}[]>(currentLabels)
  
  const [newLabelName, setNewLabelName] = useState("")
  const [newLabelRate, setNewLabelRate] = useState("")

  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const [editLabelName, setEditLabelName] = useState("")
  const [editLabelRate, setEditLabelRate] = useState("")

  const handleSave = async (updatedLabels: any[]) => {
    try {
      await updateItem({ id: item.id, payload: { tags: JSON.stringify(updatedLabels) } })
      // Toast omitted for silent save, or show brief success
    } catch (err) {
      toast({ title: "Failed to update labels", variant: "destructive" })
      // Revert if failed
      setLabels(currentLabels)
    }
  }

  const addLabel = () => {
    if (!newLabelName.trim()) return
    const newLabels = [...labels, { name: newLabelName.trim(), rate: Number(newLabelRate) || 0 }]
    setLabels(newLabels)
    setNewLabelName("")
    setNewLabelRate("")
    handleSave(newLabels)
  }

  const removeLabel = (index: number) => {
    const newLabels = labels.filter((_, i) => i !== index)
    setLabels(newLabels)
    handleSave(newLabels)
  }

  const saveEdit = (index: number) => {
    if (!editLabelName.trim()) return
    const newLabels = [...labels]
    newLabels[index] = { name: editLabelName.trim(), rate: Number(editLabelRate) || 0 }
    setLabels(newLabels)
    setEditingIndex(null)
    handleSave(newLabels)
  }

  return (
    <div className="p-3 bg-surface border border-border/50 rounded-lg shadow-sm flex flex-col md:flex-row gap-4 md:items-start">
      <div className="w-full md:w-1/3 shrink-0">
        <h3 className="font-bold text-sm text-text-primary leading-tight">{item.nameTamil || item.name}</h3>
        {item.nameTamil && <p className="text-xs text-text-muted mt-0.5">{item.name}</p>}
      </div>
      
      <div className="flex-1 flex flex-col gap-2 border-t md:border-t-0 md:border-l border-border/50 pt-3 md:pt-0 md:pl-4">
        
        {/* Existing Labels */}
        <div className="flex flex-wrap gap-2">
          {labels.map((label, idx) => (
            editingIndex === idx ? (
              <div key={idx} className="flex items-center gap-1 bg-primary/5 p-1 rounded border border-primary/20">
                <Input  
                  value={editLabelName} 
                  onChange={e => setEditLabelName(e.target.value)} 
                  className="w-24 h-7 text-xs px-2" 
                  autoFocus 
                  onKeyDown={e => e.key === "Enter" && saveEdit(idx)}
                />
                <Input  
                  type="number" 
                  value={editLabelRate} 
                  onChange={e => setEditLabelRate(e.target.value)} 
                  className="w-16 h-7 text-xs px-2" 
                  placeholder="₹"
                  onKeyDown={e => e.key === "Enter" && saveEdit(idx)}
                />
                <Button variant="ghost" size="sm" onClick={() => saveEdit(idx)} className="h-7 w-7 p-0 text-primary hover:bg-primary/10">
                  <Pencil className="w-3.5 h-3.5" />
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setEditingIndex(null)} className="h-7 w-7 p-0 text-text-muted hover:bg-black/5">
                  <X className="w-3.5 h-3.5" />
                </Button>
              </div>
            ) : (
              <div key={idx} className="group relative flex items-center bg-black/5 rounded text-xs font-medium border border-border/50 transition-colors">
                <span className="px-2 py-1 flex items-center gap-1 text-text-secondary">
                  {label.name} {label.rate > 0 && <span className="opacity-70">(₹{label.rate})</span>}
                </span>
                
                <div className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/5 rounded-r">
                  <button 
                    onClick={() => {
                      setEditingIndex(idx)
                      setEditLabelName(label.name)
                      setEditLabelRate(label.rate.toString())
                    }}
                    className="p-1 hover:text-blue-600 transition-colors"
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                  <button 
                    onClick={() => removeLabel(idx)}
                    className="p-1 hover:text-red-600 transition-colors border-l border-border/50"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              </div>
            )
          ))}
          {labels.length === 0 && <span className="text-xs text-text-muted italic py-1">No labels defined.</span>}
        </div>

        {/* Add New Label */}
        <div className="flex items-center gap-2 mt-1">
          <Input  
            value={newLabelName}
            onChange={e => setNewLabelName(e.target.value)}
            placeholder="New label..."
            className="w-32 h-7 text-xs px-2"
            onKeyDown={e => e.key === "Enter" && addLabel()}
          />
          <Input 
            type="number"
            value={newLabelRate}
            onChange={e => setNewLabelRate(e.target.value)}
            placeholder="Rate ₹"
            className="w-20 h-7 text-xs px-2"
            onKeyDown={e => e.key === "Enter" && addLabel()}
          />
          <Button variant="outline" size="sm" onClick={addLabel} className="h-7 px-2 text-xs border-dashed" disabled={!newLabelName.trim()}>
            <Plus className="w-3 h-3 mr-1" /> Add
          </Button>
        </div>

      </div>
    </div>
  )
}
