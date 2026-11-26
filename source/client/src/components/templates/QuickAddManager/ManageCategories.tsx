import React, { useState } from "react"
import { useInventoryCategories, useCreateCategory, useUpdateCategory, useDeleteCategory, useReorderCategories } from "@/modules/inventory/api"
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors } from "@dnd-kit/core"
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, useSortable } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { GripVertical, Pencil, Trash2, Check, X, Plus } from "lucide-react"

function SortableCategoryItem({ category, onEdit, onDelete }: any) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: category.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 10 : 1,
  }

  return (
    <div ref={setNodeRef} style={style} className={`flex items-center gap-2 p-2 bg-surface border border-border/50 rounded-md mb-2 ${isDragging ? "opacity-50 shadow-md" : ""}`}>
      <button {...attributes} {...listeners} className="cursor-grab hover:text-primary active:cursor-grabbing text-text-muted p-1">
        <GripVertical className="w-4 h-4" />
      </button>
      <div className="flex-1 text-sm font-medium">{category.name}</div>
      <div className="text-xs px-2 py-0.5 rounded bg-black/5 text-text-secondary capitalize">{category.scope}</div>
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="sm" onClick={() => onEdit(category)} className="h-7 w-7 p-0 text-blue-600 hover:text-blue-700 hover:bg-blue-50">
          <Pencil className="w-3.5 h-3.5" />
        </Button>
        <Button variant="ghost" size="sm" onClick={() => onDelete(category)} className="h-7 w-7 p-0 text-red-600 hover:text-red-700 hover:bg-red-50">
          <Trash2 className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  )
}

export function ManageCategories() {
  const [englishMode, setEnglishMode] = useState(false)
  const { data: categories = [] } = useInventoryCategories()
  const createCategory = useCreateCategory()
  const updateCategory = useUpdateCategory()
  const deleteCategory = useDeleteCategory()
  const reorderCategories = useReorderCategories()

  const [isAdding, setIsAdding] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formData, setFormData] = useState({ name: "", scope: "global" })

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const handleDragEnd = (event: any) => {
    const { active, over } = event
    if (active.id !== over.id) {
      const oldIndex = categories.findIndex((c: any) => c.id === active.id)
      const newIndex = categories.findIndex((c: any) => c.id === over.id)
      const newOrder = arrayMove(categories, oldIndex, newIndex)
      
      const payload = newOrder.map((c: any, index: number) => ({ id: c.id, sortOrder: index }))
      reorderCategories.mutate(payload)
    }
  }

  const handleSave = () => {
    if (!formData.name) return
    if (editingId) {
      updateCategory.mutate({ id: editingId, payload: formData })
      setEditingId(null)
    } else {
      createCategory.mutate({ ...formData, sortOrder: categories.length })
      setIsAdding(false)
    }
    setFormData({ name: "", scope: "global" })
  }

  return (
    <div className="p-4 max-w-2xl mx-auto h-full flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-lg font-bold text-text-primary">Manage Categories</h2>
          <p className="text-xs text-text-muted">Drag to reorder. Items will appear in this order in the Quick Add grid.</p>
        </div>
        <Button size="sm" onClick={() => { setIsAdding(true); setEditingId(null); setFormData({ name: "", scope: "global" }) }}>
          <Plus className="w-4 h-4 mr-1" /> Add Category
        </Button>
      </div>

      {(isAdding || editingId) && (
        <div className="flex items-center gap-2 p-3 bg-primary/5 border border-primary/20 rounded-md mb-4">
          <Input englishMode={englishMode} 
            value={formData.name} 
            onChange={(e) => setFormData({ ...formData, name: e.target.value })} 
            placeholder="Category Name" 
            className="flex-1 h-8"
            autoFocus
          />
          <select 
            value={formData.scope} 
            onChange={(e) => setFormData({ ...formData, scope: e.target.value })}
            className="h-8 rounded-md border border-border bg-surface px-2 text-sm"
          >
            <option value="global">Global</option>
            <option value="sale">Sales Only</option>
            <option value="purchase">Purchases Only</option>
          </select>
          <Button size="sm" onClick={handleSave} className="h-8 px-3">
            <Check className="w-4 h-4 mr-1" /> Save
          </Button>
          <Button variant="ghost" size="sm" onClick={() => { setIsAdding(false); setEditingId(null) }} className="h-8 w-8 p-0 text-text-muted">
            <X className="w-4 h-4" />
          </Button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto min-h-0 custom-scrollbar pr-2">
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={categories.map((c: any) => c.id)} strategy={verticalListSortingStrategy}>
            {categories.map((category: any) => (
              <SortableCategoryItem 
                key={category.id} 
                category={category} 
                onEdit={(c: any) => {
                  setEditingId(c.id)
                  setIsAdding(false)
                  setFormData({ name: c.name, scope: c.scope })
                }}
                onDelete={(c: any) => {
                  if (window.confirm(`Delete category "${c.name}"? Items will be moved to uncategorized.`)) {
                    deleteCategory.mutate(c.id)
                  }
                }}
              />
            ))}
          </SortableContext>
        </DndContext>
        {categories.length === 0 && (
          <div className="text-center py-8 text-text-muted text-sm border border-dashed border-border rounded-lg">
            No categories found. Create one to get started.
          </div>
        )}
      </div>
    </div>
  )
}
