import * as React from "react"
import { Check, ChevronsUpDown, Search } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { useTransliteration } from "@/hooks/useTransliteration"

export interface ComboboxOption {
  value: string
  label: string
  keywords?: string[]
}

interface ComboboxProps {
  options: ComboboxOption[]
  value?: string
  onChange?: (value: string) => void
  placeholder?: string
  emptyText?: string
  className?: string
  englishMode?: boolean
}

export function Combobox({
  options,
  value,
  onChange,
  placeholder = "Select option...",
  emptyText = "No option found.",
  className,
  englishMode
}: ComboboxProps) {
  const [open, setOpen] = React.useState(false)
  const [searchQuery, setSearchQuery] = React.useState("")
  const inputRef = React.useRef<HTMLInputElement>(null)

  const {
    handleChange,
    handleKeyDown,
    handleBlur,
    renderSuggestions
  } = useTransliteration({
    englishMode,
    type: "search",
    inputRef,
    onChange: (e) => setSearchQuery(e.target.value)
  })

  // Manual filtering to ensure both English and Tamil names are searchable
  const filteredOptions = React.useMemo(() => {
    if (!searchQuery) return options;
    const lowerQ = searchQuery.toLowerCase();
    return options.filter(opt => {
      const extendValue = opt.value + " " + opt.label + " " + (opt.keywords?.join(" ") ?? "");
      return extendValue.toLowerCase().includes(lowerQ);
    });
  }, [options, searchQuery])

  return (
    <Popover open={open} onOpenChange={(o) => {
      setOpen(o)
      if (!o) setSearchQuery("") // Clear search when closed
    }}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn("w-full justify-between font-normal overflow-hidden", className)}
        >
          <span className="truncate flex-1 text-left min-w-0 pr-2">
            {value
              ? options.find((option) => option.value === value)?.label
              : placeholder}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
        <Command shouldFilter={false}>
          <div className="flex items-center border-b px-3" cmdk-input-wrapper="">
            <Search className="mr-2 h-4 w-4 shrink-0 opacity-50" />
            <input 
               ref={inputRef}
               value={searchQuery}
               onChange={handleChange}
               onKeyDown={handleKeyDown}
               onBlur={handleBlur}
               className="flex h-11 w-full rounded-md bg-transparent py-3 text-sm outline-none placeholder:text-text-muted disabled:cursor-not-allowed disabled:opacity-50"
               placeholder={placeholder}
               autoComplete="off"
               spellCheck="false"
            />
          </div>
          <CommandList>
            {filteredOptions.length === 0 && <CommandEmpty>{emptyText}</CommandEmpty>}
            <CommandGroup>
              {filteredOptions.map((option) => (
                <CommandItem
                  key={option.value}
                  value={option.value}
                  onSelect={() => {
                    onChange?.(option.value === value ? "" : option.value)
                    setOpen(false)
                    setSearchQuery("")
                  }}
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4",
                      value === option.value ? "opacity-100" : "opacity-0"
                    )}
                  />
                  {option.label}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
      {renderSuggestions()}
    </Popover>
  )
}
