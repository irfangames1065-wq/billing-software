import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { api } from "@/lib/api"
import { insertInventoryItemSchema, insertInventoryCategorySchema } from "@billing-app/shared/src/schema"
import { z } from "zod"

type CreateItemPayload = Record<string, any>
type CreateCategoryPayload = Record<string, any>

export function useInventoryItems(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ["inventory"],
    enabled: options?.enabled !== undefined ? options.enabled : true,
    queryFn: async () => {
      const response = await api.get("/inventory")
      return response.data
    },
  })
}

export function useInventoryCategories() {
  return useQuery({
    queryKey: ["inventory-categories"],
    queryFn: async () => {
      const response = await api.get("/inventory/categories")
      return response.data
    },
  })
}

export function useCreateInventoryItem() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: Omit<CreateItemPayload, "id" | "createdAt" | "updatedAt" | "deletedAt">) => {
      const response = await api.post("/inventory", payload)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventory"] })
    },
  })
}

export function useUpdateInventoryItem() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: Partial<Omit<CreateItemPayload, "id" | "createdAt" | "updatedAt" | "deletedAt">> }) => {
      const response = await api.put(`/inventory/${id}`, payload)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventory"] })
    },
  })
}

export function useDeleteInventoryItem() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.delete(`/inventory/${id}`)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventory"] })
    },
  })
}


export function useCreateCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: CreateCategoryPayload) => {
      const response = await api.post("/inventory/categories", payload)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventory-categories"] })
    },
  })
}

export function useUpdateCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: Partial<CreateCategoryPayload> }) => {
      const response = await api.put(`/inventory/categories/${id}`, payload)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventory-categories"] })
      queryClient.invalidateQueries({ queryKey: ["inventory"] })
    },
  })
}

export function useDeleteCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.delete(`/inventory/categories/${id}`)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventory-categories"] })
      queryClient.invalidateQueries({ queryKey: ["inventory"] })
    },
  })
}

export function useReorderCategories() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (categories: { id: string; sortOrder: number }[]) => {
      const response = await api.put("/inventory/categories/reorder", { categories })
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventory-categories"] })
    },
  })
}

export function useReorderItems() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (items: { id: string; sortOrder: number }[]) => {
      const response = await api.put("/inventory/reorder", { items })
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventory"] })
    },
  })
}

