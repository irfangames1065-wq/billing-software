import { useState, useMemo } from "react"
import { usePageStore } from "@/stores/page"

export type SortBy = "date" | "price"
export type SortOrder = "asc" | "desc"

export type FilterState = {
  startDate?: string
  endDate?: string
  partyId?: string
  itemId?: string
  minPrice?: string
  maxPrice?: string
}

export function useHistoryFilterSort<
  T extends {
    date: Date | string
    partyId?: string | number | null
    party?: { id?: string | number; name?: string; nameTamil?: string } | null
    totalAmount: string | number
    items?: { itemId?: string | number; itemName: string; itemNameTamil?: string }[] | null
  }
>(data: T[] | undefined) {
  const [filters, setFilters] = useState<FilterState>({})
  const [sortBy, setSortBy] = useState<SortBy>("date")
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc")
  const englishMode = usePageStore(state => state.englishMode)

  const uniqueParties = useMemo(() => {
    if (!Array.isArray(data) || data.length === 0) return []
    const partyMap = new Map()
    data.forEach((d) => {
      if (!d) return
      const pid = d.partyId || d.party?.id
      if (pid && d.party) {
        if (!partyMap.has(String(pid))) {
          const pName = d.party.name || "Unknown"
          const pNameTamil = d.party.nameTamil || pName
          partyMap.set(String(pid), {
            value: String(pid),
            label: englishMode ? pName : pNameTamil,
            keywords: [d.party.name || "", d.party.nameTamil || ""]
          })
        }
      }
    })
    return Array.from(partyMap.values())
  }, [data, englishMode])

  const uniqueItems = useMemo(() => {
    if (!Array.isArray(data) || data.length === 0) return []
    const itemMap = new Map()
    data.forEach((d) => {
      if (!d || !Array.isArray(d.items)) return
      d.items.forEach((item) => {
        if (!item || !item.itemId) return
        if (!itemMap.has(String(item.itemId))) {
          const iName = item.itemName || "Unknown"
          const iNameTamil = item.itemNameTamil || iName
          itemMap.set(String(item.itemId), {
            value: String(item.itemId),
            label: englishMode ? iName : iNameTamil,
            keywords: [item.itemName || "", item.itemNameTamil || ""]
          })
        }
      })
    })
    return Array.from(itemMap.values())
  }, [data, englishMode])

  const filteredAndSortedData = useMemo(() => {
    if (!Array.isArray(data) || data.length === 0) return []

    let processed = data.filter(Boolean)

    // Apply filters
    if (filters.startDate) {
      const start = new Date(filters.startDate).getTime()
      if (!isNaN(start)) {
        processed = processed.filter((d) => {
          if (!d?.date) return false
          const t = new Date(d.date).getTime()
          return !isNaN(t) && t >= start
        })
      }
    }
    if (filters.endDate) {
      const end = new Date(filters.endDate)
      end.setHours(23, 59, 59, 999)
      const endTime = end.getTime()
      if (!isNaN(endTime)) {
        processed = processed.filter((d) => {
          if (!d?.date) return false
          const t = new Date(d.date).getTime()
          return !isNaN(t) && t <= endTime
        })
      }
    }
    if (filters.partyId) {
      processed = processed.filter((d) => {
        if (!d) return false
        const pid = d.partyId || d.party?.id
        return String(pid) === filters.partyId
      })
    }
    if (filters.itemId) {
      processed = processed.filter((d) => {
        if (!d || !Array.isArray(d.items) || d.items.length === 0) return false
        return d.items.some((item) => item && String(item.itemId) === filters.itemId)
      })
    }
    if (filters.minPrice) {
      const min = Number(filters.minPrice)
      if (!isNaN(min)) {
        processed = processed.filter((d) => (Number(d?.totalAmount) || 0) >= min)
      }
    }
    if (filters.maxPrice) {
      const max = Number(filters.maxPrice)
      if (!isNaN(max)) {
        processed = processed.filter((d) => (Number(d?.totalAmount) || 0) <= max)
      }
    }

    // Apply sort
    processed.sort((a, b) => {
      if (!a || !b) return 0
      let comparison = 0
      if (sortBy === "date") {
        const getSortTime = (obj: any) => {
          if (!obj) return 0
          const dStr = obj.createdAt || obj.updatedAt || obj.date
          if (!dStr) return 0
          const t = new Date(dStr).getTime()
          return isNaN(t) ? 0 : t
        }
        comparison = getSortTime(a) - getSortTime(b)
      } else if (sortBy === "price") {
        const pA = Number(a.totalAmount) || 0
        const pB = Number(b.totalAmount) || 0
        comparison = pA - pB
      }
      return sortOrder === "asc" ? comparison : -comparison
    })

    return processed
  }, [data, filters, sortBy, sortOrder])

  return {
    filters,
    setFilters,
    sortBy,
    setSortBy,
    sortOrder,
    setSortOrder,
    filteredAndSortedData,
    uniqueParties,
    uniqueItems,
  }
}
