import React, { useState } from "react"
import { FloatingInput } from "@/components/ui/floating-input"
import { isTamilScript, getPartyDisplayName } from "@/lib/tamilParties"

export interface PartySelectorProps {
  type: "customer" | "supplier"
  parties: any[]
  partyName: string
  setPartyName: (val: string) => void
  partyId: string
  setPartyId: (val: string) => void
  phone: string
  setPhone: (val: string) => void
  gstin?: string
  setGstin?: (val: string) => void
  address?: string
  setAddress?: (val: string) => void
  englishMode?: boolean
  variant?: "floating" | "standard"
  label?: string
}

export function PartySelector({
  type,
  parties,
  partyName,
  setPartyName,
  partyId,
  setPartyId,
  phone,
  setPhone,
  gstin,
  setGstin,
  address,
  setAddress,
  englishMode,
  variant = "floating",
  label
}: PartySelectorProps) {
  const [showSuggestions, setShowSuggestions] = useState(false)

  const isTamilSearch = isTamilScript(partyName)

  // Filter parties by name (English & Tamil), phone, gstin
  const filteredParties = parties.filter(c => {
    if (!partyName) return false;
    const search = partyName.toLowerCase().trim()
    const nameMatch = Boolean(c.name && c.name.toLowerCase().includes(search))
    const tamilMatch = Boolean((c.nameTamil || c.tamilName) && (c.nameTamil || c.tamilName).toLowerCase().includes(search))
    const phoneMatch = Boolean(c.phone && c.phone.includes(search))
    const gstinMatch = Boolean(c.gstin && c.gstin.toLowerCase().includes(search))
    return nameMatch || tamilMatch || phoneMatch || gstinMatch
  })

  // Show all parties if input is empty but focused
  const displayParties = partyName ? filteredParties : parties.slice(0, 50) // limit to 50 for performance

  const handleSelect = (c: any) => {
    const fallback = c.name || c.nameTamil || c.tamilName || ""
    const displayName = isTamilSearch && (c.nameTamil || c.tamilName) ? (c.nameTamil || c.tamilName) : fallback
    setPartyName(displayName)
    setPartyId(c.id)
    setGstin?.((c.gstin || "").toUpperCase())
    setPhone(c.phone || "")
    setAddress?.(c.address || c.addressTamil || "")
    setShowSuggestions(false)
  }

  return (
    <div className="space-y-3">
      <div className="relative">
        <FloatingInput 
          variant={variant}
          label={label || (type === "customer" ? "Customer Name" : "Supplier Name")}
          placeholder={variant === "standard" ? (label || (type === "customer" ? "Customer Name" : "Supplier Name")) : undefined}
          value={partyName} 
          onChange={e => {
            setPartyName(e.target.value)
            setPartyId("") // Clear party ID when typing
          }} 
          onFocus={() => setShowSuggestions(true)}
          onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
          englishMode={englishMode}
        />
        
        {showSuggestions && displayParties.length > 0 && (
          <div className="absolute z-[100] w-full mt-1 bg-white border border-gray-300 rounded-md shadow-2xl max-h-60 overflow-y-auto">
            {displayParties.map(c => {
              const display = getPartyDisplayName(c, partyName)
              return (
                <div 
                  key={c.id} 
                  className="px-3 py-2 hover:bg-gray-100 cursor-pointer flex flex-col border-b border-gray-200 last:border-0"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelect(c);
                  }}
                >
                  <div className="flex items-baseline justify-between">
                    <span className="font-medium text-sm text-black">{display.primary}</span>
                    {display.secondary && (
                      <span className="text-xs text-muted-foreground ml-2">({display.secondary})</span>
                    )}
                  </div>
                  {type === "customer" ? (
                    <span 
                      className="text-xs text-muted-foreground truncate mt-0.5 block max-w-full"
                      title={(() => {
                        const rawAddr = (!englishMode && (c.addressTamil || c.address_tamil)) ? (c.addressTamil || c.address_tamil) : (c.address || c.addressTamil || c.address_tamil || "");
                        return (typeof rawAddr === "string" && rawAddr.trim()) || "Address not available";
                      })()}
                    >
                      {(() => {
                        const rawAddr = (!englishMode && (c.addressTamil || c.address_tamil)) ? (c.addressTamil || c.address_tamil) : (c.address || c.addressTamil || c.address_tamil || "");
                        const cleanAddr = typeof rawAddr === "string" ? rawAddr.replace(/[\r\n]+/g, ", ").replace(/\s{2,}/g, " ").trim() : "";
                        return cleanAddr ? (cleanAddr.toLowerCase().startsWith("address:") ? cleanAddr : `Address: ${cleanAddr}`) : "Address not available";
                      })()}
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground flex gap-3 mt-1">
                      {c.phone && <span>📞 {c.phone}</span>}
                      {c.gstin && <span>🏢 {c.gstin}</span>}
                    </span>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
