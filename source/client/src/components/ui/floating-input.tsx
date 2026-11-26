import * as React from "react"
import { cn } from "@/lib/utils"
import { useTransliteration } from "@/hooks/useTransliteration"
import { AutocompleteDropdown } from "@/components/ui/autocomplete-dropdown"

export interface FloatingInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement | HTMLTextAreaElement>, 'placeholder'> {
  label: string
  multiline?: boolean
  variant?: "floating" | "standard"
  placeholder?: string
  englishMode?: boolean
  isMonetary?: boolean
  suggestions?: string[]
  onSuggestionSelect?: (val: string) => void
}

const FloatingInput = React.forwardRef<HTMLInputElement | HTMLTextAreaElement, FloatingInputProps>(
  ({ className, type, label, id, placeholder, multiline, variant = "floating", englishMode, isMonetary, suggestions, onSuggestionSelect, value, onChange, onKeyDown, onBlur, ...props }, forwardedRef) => {
    const generatedId = id || React.useId()
    
    const isFloating = variant === "floating"

    const inputClass = cn(
      "block w-full text-xs sm:text-sm font-medium text-text-primary bg-bg rounded-md border border-border appearance-none focus:outline-none focus:ring-2 focus:ring-accent-orange/30 focus:border-primary transition-all duration-200",
      isFloating ? "px-2.5 pb-2.5 pt-5 peer" : "px-2 py-1 text-xs",
      multiline ? (isFloating ? "min-h-[80px] resize-y" : "min-h-[50px] resize-y") : isFloating ? "min-h-[48px] h-12" : "min-h-[32px] h-8",
      className
    )
    
    // Transliteration integration
    const innerRef = React.useRef<HTMLInputElement | HTMLTextAreaElement>(null)
    const setRefs = React.useCallback((node: HTMLInputElement | HTMLTextAreaElement) => {
      innerRef.current = node
      if (typeof forwardedRef === "function") {
        forwardedRef(node)
      } else if (forwardedRef) {
        forwardedRef.current = node
      }
    }, [forwardedRef])

    const {
      handleChange,
      handleKeyDown,
      handleBlur,
      renderSuggestions
    } = useTransliteration({
      englishMode,
      type,
      value,
      onChange,
      onKeyDown,
      onBlur,
      inputRef: innerRef
    })

    return (
      <div className="relative w-full">
        {multiline ? (
          <textarea
            id={generatedId}
            className={inputClass + " overflow-hidden resize-none"}
            ref={setRefs as React.Ref<HTMLTextAreaElement>}
            placeholder={isFloating ? " " : placeholder}
            value={value}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            onBlur={handleBlur}
            onInput={(e) => {
              e.currentTarget.style.height = 'auto';
              e.currentTarget.style.height = e.currentTarget.scrollHeight + 'px';
              props.onInput?.(e);
            }}
            {...(props as Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'placeholder'>)}
          />
        ) : (
          <input
            type={type}
            id={generatedId}
            className={inputClass}
            ref={setRefs as React.Ref<HTMLInputElement>}
            placeholder={isFloating ? " " : placeholder}
            value={value}
            onChange={(e) => {
              if (isMonetary && e.target.value !== "") {
                const val = e.target.value;
                if (val.includes(".")) {
                  const parts = val.split(".");
                  if (parts[1].length > 2 || parts.length > 2) {
                    e.target.value = `${parts[0]}.${parts.slice(1).join("").slice(0, 2)}`;
                  }
                }
              }
              handleChange(e);
            }}
            onKeyDown={handleKeyDown}
            onBlur={(e) => {
              if (isMonetary && e.target.value !== "") {
                const val = Number(e.target.value);
                if (!isNaN(val)) {
                  e.target.value = val.toFixed(2);
                  if (onChange) {
                    onChange(e as any);
                  }
                }
              }
              handleBlur(e);
            }}
            step={isMonetary ? "0.01" : (props as any).step}
            {...(props as Omit<React.InputHTMLAttributes<HTMLInputElement>, 'placeholder'>)}
          />
        )}
        {isFloating && (
          <label
            htmlFor={generatedId}
            className="absolute text-sm text-text-muted duration-300 transform -translate-y-3.5 scale-75 top-3.5 z-10 origin-[0] start-2.5 peer-focus:text-primary peer-placeholder-shown:scale-100 peer-placeholder-shown:translate-y-0 peer-focus:scale-75 peer-focus:-translate-y-3.5 cursor-text"
          >
            {label}
          </label>
        )}
        {renderSuggestions()}
        {suggestions && suggestions.length > 0 && (
          <AutocompleteDropdown
            inputRef={innerRef as React.RefObject<HTMLInputElement>}
            suggestions={suggestions}
            value={String(value || "")}
            onSelect={(val) => {
              if (onSuggestionSelect) {
                onSuggestionSelect(val)
              } else if (onChange) {
                // Try to simulate a change event if onSuggestionSelect is not provided
                const fakeEvent = { target: { value: val } } as any;
                onChange(fakeEvent);
              }
            }}
          />
        )}
      </div>
    )
  }
)
FloatingInput.displayName = "FloatingInput"

export { FloatingInput }
