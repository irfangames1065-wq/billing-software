import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { api } from "@/lib/api"

export type CreateTaxBillPayload = {
  bill: Record<string, any>;
  items: Array<Record<string, any>>;
  taxDetails?: Array<Record<string, any>>;
  type?: string;
}

export function useTaxBills(type?: string) {
  return useQuery({
    queryKey: ["taxBills", type],
    queryFn: async () => {
      try {
        const response = await api.get(`/taxes/bills${type ? `?type=${type}` : ""}`)
        let data = response.data
        if (typeof data === "string") {
          try {
            data = JSON.parse(data)
          } catch {
            return []
          }
        }
        if (Array.isArray(data)) return data
        if (data && Array.isArray((data as any).data)) return (data as any).data
        return []
      } catch (err) {
        console.error("Error fetching tax bills:", err)
        return []
      }
    },
  })
}

export function useCreateTaxBill() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: CreateTaxBillPayload) => {
      const response = await api.post(`/taxes/bills?type=${payload.type || "eway"}`, payload)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["taxBills"] })
      queryClient.invalidateQueries({ queryKey: ["nextBillNumber"] })
    },
  })
}

export function useTaxBill(id: string) {
  return useQuery({
    queryKey: ["taxBills", id],
    queryFn: async () => {
      const response = await api.get(`/taxes/bills/${id}`)
      return response.data
    },
    enabled: !!id,
  })
}

export function useDeleteTaxBill() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.delete(`/taxes/bills/${id}`)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["taxBills"] })
    },
  })
}
