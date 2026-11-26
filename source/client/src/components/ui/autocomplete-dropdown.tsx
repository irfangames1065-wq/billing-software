import React, { useState, useEffect, useRef } from "react"
import { createPortal } from "react-dom"

interface AutocompleteDropdownProps {
  inputRef: React.RefObject<HTMLInputElement>
  suggestions: string[]
  value: string
  onSelect: (val: string) => void
}

export function AutocompleteDropdown({ inputRef, suggestions, value, onSelect }: AutocompleteDropdownProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 0 })
  const [filtered, setFiltered] = useState<string[]>([])
  
  useEffect(() => {
    if (!value || value.trim() === "") {
      setIsOpen(false)
      return
    }
    
    // Filter suggestions based on value (case insensitive)
    const lowerVal = value.toLowerCase()
    const matches = suggestions.filter(s => s.toLowerCase().includes(lowerVal))
    setFiltered(matches)
    setIsOpen(matches.length > 0)
    
  }, [value, suggestions])
  
  useEffect(() => {
    if (isOpen && inputRef.current) {
      const rect = inputRef.current.getBoundingClientRect()
      setCoords({
        top: rect.bottom + window.scrollY + 2,
        left: rect.left + window.scrollX,
        width: rect.width
      })
    }
  }, [isOpen, inputRef])
  
  // Close on outside click
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (inputRef.current && inputRef.current.contains(e.target as Node)) return
      setIsOpen(false)
    }
    document.addEventListener("mousedown", handleOutside)
    return () => document.removeEventListener("mousedown", handleOutside)
  }, [inputRef])

  if (!isOpen || filtered.length === 0) return null

  return createPortal(
    <ul 
      className="absolute z-[99998] bg-white border border-border/40 rounded shadow-lg max-h-48 overflow-auto py-1"
      style={{ top: coords.top, left: coords.left, width: coords.width }}
    >
      {filtered.map((s, i) => (
        <li 
          key={i} 
          className="px-3 py-1.5 text-sm hover:bg-primary/10 cursor-pointer text-text"
          onMouseDown={(e) => {
            e.preventDefault() // prevent blur
            onSelect(s)
            setIsOpen(false)
          }}
        >
          {s}
        </li>
      ))}
    </ul>,
    document.body
  )
}
