import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { api } from "@/lib/api"
import { useToast } from "@/hooks/use-toast"

export function useQuotations(searchQuery = "") {
  return useQuery({
    queryKey: ["quotations", searchQuery],
    queryFn: async () => {
      const { data } = await api.get("/quotations", {
        params: { q: searchQuery }
      })
      return data
    }
  })
}

export function useQuotation(id: string | null) {
  return useQuery({
    queryKey: ["quotations", id],
    queryFn: async () => {
      if (!id) return null
      const { data } = await api.get(`/quotations/${id}`)
      return data
    },
    enabled: !!id
  })
}

export function useCreateQuotation() {
  const queryClient = useQueryClient()
  const { toast } = useToast()

  return useMutation({
    mutationFn: async (payload: any) => {
      const { data } = await api.post("/quotations", payload)
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["quotations"] })
      toast({ title: "Success", description: "Quotation saved successfully." })
    },
    onError: (err: any) => {
      toast({ title: "Error", description: err?.response?.data?.error || "Failed to create quotation", variant: "destructive" })
    }
  })
}

export function useUpdateQuotation() {
  const queryClient = useQueryClient()
  const { toast } = useToast()

  return useMutation({
    mutationFn: async ({ id, payload }: { id: string, payload: any }) => {
      const { data } = await api.put(`/quotations/${id}`, payload)
      return data
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["quotations"] })
      queryClient.invalidateQueries({ queryKey: ["quotations", id] })
      toast({ title: "Success", description: "Quotation updated successfully." })
    },
    onError: (err: any) => {
      toast({ title: "Error", description: err?.response?.data?.error || "Failed to update quotation", variant: "destructive" })
    }
  })
}

export function useDeleteQuotation() {
  const queryClient = useQueryClient()
  const { toast } = useToast()

  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await api.delete(`/quotations/${id}`)
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["quotations"] })
      toast({ title: "Success", description: "Quotation deleted successfully." })
    },
    onError: (err: any) => {
      toast({ title: "Error", description: err?.response?.data?.error || "Failed to delete quotation", variant: "destructive" })
    }
  })
}
