import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { api } from "@/lib/api"
import { insertExpenseSchema } from "@billing-app/shared/src/schema"
import { z } from "zod"

export type CreateExpensePayload = {
  date: Date
  categoryId: string
  description?: string | null
  amount: string
  paymentMode: "cash" | "bank" | "upi" | "card"
}

export function useExpenses() {
  return useQuery({
    queryKey: ["expenses"],
    queryFn: async () => {
      const response = await api.get("/expenses")
      return response.data
    },
  })
}

export function useExpenseCategories() {
  return useQuery({
    queryKey: ["expenses", "categories"],
    queryFn: async () => {
      const response = await api.get("/expenses/categories")
      return response.data
    },
  })
}

export function useExpenseDescriptions(q?: string) {
  return useQuery<string[]>({
    queryKey: ["expenses", "descriptions", q],
    queryFn: async () => {
      const response = await api.get("/expenses/descriptions", {
        params: q ? { q } : undefined,
      })
      return response.data || []
    },
  })
}

export function useExpenseSummaryByCategory() {
  return useQuery({
    queryKey: ["expenses", "summary", "category"],
    queryFn: async () => {
      const response = await api.get("/expenses/summary/category")
      return response.data
    },
  })
}

export function useExpenseSummaryByMonth() {
  return useQuery({
    queryKey: ["expenses", "summary", "month"],
    queryFn: async () => {
      const response = await api.get("/expenses/summary/month")
      return response.data
    },
  })
}

export function useCreateExpense() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: CreateExpensePayload) => {
      const response = await api.post("/expenses", payload)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["expenses"] })
    },
  })
}

export function useUpdateExpense() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: CreateExpensePayload }) => {
      const response = await api.put(`/expenses/${id}`, payload)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["expenses"] })
    },
  })
}

export function useDeleteExpense() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.delete(`/expenses/${id}`)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["expenses"] })
    },
  })
}
