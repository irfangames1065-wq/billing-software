import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { api } from "@/lib/api"
import { insertPartySchema } from "@billing-app/shared/src/schema"
import { z } from "zod"

type CreatePartyPayload = Record<string, any>

export function useParties(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ["parties"], enabled: options?.enabled !== undefined ? options.enabled : true,
    queryFn: async () => {
      const response = await api.get("/parties")
      return response.data
    },
  })
}

export function useCreateParty() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: Omit<CreatePartyPayload, "id" | "createdAt" | "updatedAt" | "deletedAt">) => {
      const response = await api.post("/parties", payload)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["parties"] })
    },
  })
}

export function useUpdateParty() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: Omit<CreatePartyPayload, "id" | "createdAt" | "updatedAt" | "deletedAt"> }) => {
      const response = await api.put(`/parties/${id}`, payload)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["parties"] })
    },
  })
}

export function useDeleteParty() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.delete(`/parties/${id}`)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["parties"] })
    },
  })
}

export function usePartyLedger(partyId: string) {
  return useQuery({
    queryKey: ["parties", partyId, "ledger"],
    queryFn: async () => {
      const response = await api.get(`/parties/${partyId}/ledger`)
      return response.data
    },
    enabled: !!partyId,
  })
}
