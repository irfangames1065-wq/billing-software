import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { api } from "@/lib/api"

export function useSettings() {
  return useQuery({
    queryKey: ["settings"],
    queryFn: async () => {
      try {
        const { data } = await api.get(`/settings`)
        let parsed = data
        if (typeof parsed === "string") {
          try {
            parsed = JSON.parse(parsed)
          } catch {
            parsed = {}
          }
        }
        return parsed && typeof parsed === "object" ? parsed : {}
      } catch (err) {
        console.error("Error fetching settings:", err)
        return {}
      }
    },
  })
}

export function useUpdateSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (updates: Record<string, any>) => {
      const { data } = await api.post(`/settings`, updates)
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings"] })
    },
  })
}

export function useNextBillNumber(type: 'sales_tax' | 'sales_rough' | 'purchase' | 'eway' | 'debit_note' | 'credit_note') {
  return useQuery({
    queryKey: ["nextBillNumber", type],
    queryFn: async () => {
      const { data } = await api.get(`/settings/bill-number/${type}`)
      if (!data || typeof data.number === 'undefined') {
        throw new Error("Invalid bill number response")
      }
      return data.number as string
    },
    enabled: !!type,
    refetchOnWindowFocus: false,
    refetchOnMount: true
  })
}
