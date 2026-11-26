import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { api } from "@/lib/api"

export interface EwayItem {
  itemNo?: number
  productName: string
  productDesc?: string
  hsnCode: number | string
  quantity: number | string
  qtyUnit: string
  cgstRate?: number | string
  sgstRate?: number | string
  igstRate?: number | string
  cessRate?: number | string
  taxableAmount: number | string
}

export interface EwayPayload {
  id?: string
  billId?: string
  status?: "draft" | "prepared" | "generated" | "cancelled"
  ewayBillNumber?: string | null
  ewayBillDate?: string | null
  validUntil?: string | null
  supplyType?: string
  subSupplyType?: string
  docType?: string
  docNo: string
  docDate: string | Date
  fromGstin: string
  fromTrdName: string
  fromAddr1: string
  fromAddr2?: string
  fromPlace: string
  fromPincode: number | string
  fromStateCode: number | string
  actFromStateCode?: number | string
  toGstin: string
  toTrdName: string
  toAddr1: string
  toAddr2?: string
  toPlace: string
  toPincode: number | string
  toStateCode: number | string
  actToStateCode?: number | string
  transactionType?: number
  dispatchFromName?: string | null
  dispatchFromAddress?: string | null
  shippingName?: string | null
  shippingAddress?: string | null
  shippingGstin?: string | null
  totalValue: number | string
  cgstValue?: number | string
  sgstValue?: number | string
  igstValue?: number | string
  cessValue?: number | string
  otherValue?: number | string
  totInvValue: number | string
  transporterId?: string | null
  transporterName?: string | null
  transDocNo?: string | null
  transDocDate?: string | null
  transMode?: string
  transDistance: number | string
  vehicleNo?: string | null
  vehicleType?: string
  itemList: EwayItem[]
  invoiceAttachmentUrl?: string | null
  officialPdfUrl?: string | null
  cancelReason?: string | null
}

export function useEwayBills(filters?: { status?: string; search?: string; vehicleNo?: string }) {
  return useQuery({
    queryKey: ["ewayBills", filters],
    queryFn: async () => {
      const params = new URLSearchParams()
      if (filters?.status && filters.status !== "all") params.append("status", filters.status)
      if (filters?.search) params.append("search", filters.search)
      if (filters?.vehicleNo) params.append("vehicleNo", filters.vehicleNo)
      const res = await api.get(`/eway?${params.toString()}`)
      return res.data
    },
  })
}

export function useEwayStats() {
  return useQuery({
    queryKey: ["ewayStats"],
    queryFn: async () => {
      const res = await api.get("/eway/stats")
      return res.data
    },
  })
}

export function useEwayByBill(billId: string | null | undefined) {
  return useQuery({
    queryKey: ["ewayByBill", billId],
    queryFn: async () => {
      if (!billId) return null
      const res = await api.get(`/eway/by-bill/${billId}`)
      return res.data
    },
    enabled: Boolean(billId),
  })
}

export function useEwayBill(id: string | null | undefined) {
  return useQuery({
    queryKey: ["ewayBill", id],
    queryFn: async () => {
      if (!id) return null
      const res = await api.get(`/eway/${id}`)
      return res.data
    },
    enabled: Boolean(id),
  })
}

export function usePrepareEwayDraft() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: Partial<EwayPayload>) => {
      const res = await api.post("/eway/prepare", payload)
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ewayBills"] })
      queryClient.invalidateQueries({ queryKey: ["ewayStats"] })
      queryClient.invalidateQueries({ queryKey: ["ewayByBill"] })
    },
  })
}

export function useRecordEbn() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: { ewayBillNumber: string; ewayBillDate?: string; validUntil?: string; vehicleNo?: string } }) => {
      const res = await api.post(`/eway/${id}/record-ebn`, data)
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ewayBills"] })
      queryClient.invalidateQueries({ queryKey: ["ewayStats"] })
      queryClient.invalidateQueries({ queryKey: ["ewayByBill"] })
      queryClient.invalidateQueries({ queryKey: ["sales"] })
    },
  })
}

export function useUpdatePartB() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: { vehicleNo: string; fromPlace?: string; fromStateCode?: number; transMode?: string; transDocNo?: string; transDocDate?: string; reasonCode?: string; reasonRemarks?: string } }) => {
      const res = await api.post(`/eway/${id}/update-part-b`, data)
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ewayBills"] })
      queryClient.invalidateQueries({ queryKey: ["ewayStats"] })
      queryClient.invalidateQueries({ queryKey: ["ewayByBill"] })
    },
  })
}

export function useCancelEway() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, cancelReason }: { id: string; cancelReason: string }) => {
      const res = await api.post(`/eway/${id}/cancel`, { cancelReason })
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ewayBills"] })
      queryClient.invalidateQueries({ queryKey: ["ewayStats"] })
      queryClient.invalidateQueries({ queryKey: ["ewayByBill"] })
    },
  })
}

export function useUploadOfficialPdf() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, file }: { id: string; file: File }) => {
      const formData = new FormData()
      formData.append("file", file)
      const res = await api.post(`/eway/${id}/upload-pdf`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ewayBills"] })
      queryClient.invalidateQueries({ queryKey: ["ewayByBill"] })
    },
  })
}

export function useDeleteEway() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await api.delete(`/eway/${id}`)
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ewayBills"] })
      queryClient.invalidateQueries({ queryKey: ["ewayStats"] })
    },
  })
}

export function useExtractInvoice() {
  return useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData()
      formData.append("file", file)
      const res = await api.post("/eway/extract-invoice", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      return res.data
    },
  })
}

