import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { api } from "@/lib/api"

export type CreateSalePayload = {
  idempotencyKey?: string
  bill: {
    billClass: "tax" | "rough"
    date: Date
    partyId?: string
    partyName?: string
    partyAddress?: string
    partyPhone?: string
    partyGstin?: string
    subTotal: string
    taxAmount: string
    roundOff: string
    totalAmount: string
    amountPaid: string
    advanceAmount?: string
    onlinePaymentAmount?: string
    status: "paid" | "partial" | "unpaid" | "draft"
    type: "sale"
    billNumber: string
    vehicleNumber?: string
    ewayBillNumber?: string
    poNumber?: string
    notes?: string
    paymentMode?: string
    dispatchFromName?: string
    dispatchFromAddress?: string
    shippingName?: string
    shippingAddress?: string
    shippingGstin?: string
    shippingPhone?: string
    showBankDetails?: boolean
    bankDetails?: any
    showDeclaration?: boolean
    declaration?: string | null
    showTerms?: boolean
    termsOfDelivery?: string | null
    showFooterMessage?: boolean
    footerMessageEnglish?: string | null
    footerMessageTamil?: string | null
    language?: "ta" | "en"
  }
  items: Array<{
    itemId?: string
    itemName: string
    quantity: string
    unitPrice: string
    taxRate: string
    totalPrice: string
    discountPercent?: string
    hsnCode?: string
    unit?: string
    displayOrder?: number
    sortOrder?: number
  }>
  taxDetails?: Array<{
    taxType: "CGST" | "SGST" | "IGST" | "CESS"
    taxRate: string
    taxableAmount: string
    taxAmount: string
  }>
}

export function useSales(params?: { limit?: number; page?: number }, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: params ? ["sales", params] : ["sales"],
    enabled: options?.enabled !== undefined ? options.enabled : true,
    queryFn: async () => {
      try {
        const response = await api.get("/sales", { params })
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
        console.error("Error fetching sales:", err)
        return []
      }
    },
  })
}

export function useCreateSale() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: CreateSalePayload) => {
      const response = await api.post("/sales", payload, {
        headers: payload.idempotencyKey ? { "x-idempotency-key": payload.idempotencyKey } : undefined
      })
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sales"] })
      queryClient.invalidateQueries({ queryKey: ["inventory"] })
      queryClient.invalidateQueries({ queryKey: ["parties"] })
      queryClient.invalidateQueries({ queryKey: ["nextBillNumber"] })
    },
  })
}

export function useUpdateSale() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: CreateSalePayload }) => {
      const response = await api.put(`/sales/${id}`, payload)
      return response.data
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["sales"] })
      queryClient.invalidateQueries({ queryKey: ["sales", id] })
      queryClient.invalidateQueries({ queryKey: ["inventory"] })
      queryClient.invalidateQueries({ queryKey: ["parties"] })
    },
  })
}

export function useSale(id: string) {
  return useQuery({
    queryKey: ["sales", id],
    queryFn: async () => {
      const response = await api.get(`/sales/${id}`)
      let data = response.data
      if (typeof data === "string") {
        try {
          data = JSON.parse(data)
        } catch (e) {
          console.error("Failed to parse sale data JSON:", e)
        }
      }
      return data
    },
    enabled: !!id,
  })
}

export function useDeleteSale() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.delete(`/sales/${id}`)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sales"] })
      queryClient.invalidateQueries({ queryKey: ["inventory"] })
      queryClient.invalidateQueries({ queryKey: ["parties"] })
    },
  })
}
