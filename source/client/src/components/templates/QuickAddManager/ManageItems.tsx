import React, { useState, useMemo } from "react"
import { useInventoryItems, useReorderItems, useUpdateInventoryItem } from "@/modules/inventory/api"
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors } from "@dnd-kit/core"
import { arrayMove, SortableContext, sortableKeyboardCoordinates, rectSortingStrategy, useSortable } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { Search, GripVertical } from "lucide-react"
import { Input } from "@/components/ui/input"

function SortableInventoryItem({ item }: any) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 10 : 1,
  }

  return (
    <div 
      ref={setNodeRef} 
      style={style} 
      className={`group relative flex items-center justify-center p-2 border rounded-lg bg-surface transition-all text-center h-[90px] shadow-sm ${isDragging ? "opacity-50 border-primary shadow-md" : "border-border/50 hover:border-primary/50"}`}
    >
      <button {...attributes} {...listeners} className="absolute top-1 right-1 cursor-grab active:cursor-grabbing text-text-muted hover:text-primary opacity-0 group-hover:opacity-100 transition-opacity p-1">
        <GripVertical className="w-4 h-4" />
      </button>
      <div className="flex flex-col items-center w-full">
        {item.nameTamil ? (
          <>
            <span className="font-bold text-[13px] text-text-primary leading-tight break-words">{item.nameTamil}</span>
            <span className="text-[10px] text-text-muted mt-0.5 break-words">({item.name})</span>
          </>
        ) : (
          <span className="font-bold text-[13px] text-text-primary leading-tight break-words">{item.name}</span>
        )}
        <div 
          className="mt-2 w-full px-1 flex items-center justify-center gap-1"
          onPointerDown={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
        >
          <span className="text-[9px] text-text-muted font-semibold">HSN</span>
          <Input 
            englishMode={true}
            className="h-6 text-[10px] px-1 text-center font-mono w-16"
            placeholder="HSN/SAC"
            defaultValue={item.hsnCode || ""}
            style={{ textTransform: 'uppercase' }}
            onChange={(e) => e.target.value = e.target.value.toUpperCase()}
            onBlur={(e) => {
              if (e.target.value !== (item.hsnCode || "")) {
                item.onUpdateHsn(item.id, e.target.value)
              }
            }}
          />
        </div>
      </div>
    </div>
  )
}

export function ManageItems({ categories, activeCategoryTab }: { categories: any[], activeCategoryTab: string }) {
  const { data: items = [] } = useInventoryItems()
  const { mutateAsync: updateItem } = useUpdateInventoryItem()
  const reorderItems = useReorderItems()
  const [search, setSearch] = useState("")

  const handleUpdateHsn = async (id: string, hsnCode: string) => {
    try {
      await updateItem({ id, payload: { hsnCode } })
    } catch (err) {}
  }

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const filteredItems = useMemo(() => {
    let list = []
    if (activeCategoryTab === "all") {
      list = [...items]
    } else if (activeCategoryTab === "featured") {
      list = items.filter((i: any) => i.isFeatured)
    } else {
      list = items.filter((item: any) => item.categoryId === activeCategoryTab)
    }
    
    // Sort by sortOrder locally just to be safe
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
  }, [items, activeCategoryTab, search])

  const handleDragEnd = (event: any) => {
    const { active, over } = event
    if (active.id !== over.id) {
      const oldIndex = filteredItems.findIndex((i: any) => i.id === active.id)
      const newIndex = filteredItems.findIndex((i: any) => i.id === over.id)
      const newOrder = arrayMove(filteredItems, oldIndex, newIndex)
      
      const payload = newOrder.map((i: any, index: number) => ({ id: i.id, sortOrder: index }))
      reorderItems.mutate(payload)
    }
  }

  return (
    <div className="flex flex-col h-full bg-bg">
      <div className="p-3 border-b border-border/50 bg-surface flex items-center justify-between sticky top-0 z-10 shadow-sm">
        <div>
          <h2 className="text-sm font-bold text-text-primary">Reorder Items</h2>
          <p className="text-[10px] text-text-muted">Drag items to change their order in this view.</p>
        </div>
        <div className="relative w-64">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-text-secondary z-10" />
          <Input 
            type="search" 
            placeholder="Search items to reorder..." 
            className="pl-8 h-8 w-full bg-bg border border-border/50 rounded-md text-[12px] focus:outline-none focus:border-primary"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            variant="unstyled"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 custom-scrollbar">
        {filteredItems.length === 0 ? (
          <div className="flex items-center justify-center h-32 text-text-muted text-sm border border-dashed rounded-lg">
            No items to reorder in this view.
          </div>
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2">
              <SortableContext items={filteredItems.map((i: any) => i.id)} strategy={rectSortingStrategy}>
                {filteredItems.map((item: any) => (
                  <SortableInventoryItem key={item.id} item={{...item, onUpdateHsn: handleUpdateHsn}} />
                ))}
              </SortableContext>
            </div>
          </DndContext>
        )}
      </div>
    </div>
  )
}
