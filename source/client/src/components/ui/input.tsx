import * as React from "react"
import { cn } from "@/lib/utils"
import { useTransliteration } from "@/hooks/useTransliteration"

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  englishMode?: boolean
  variant?: "standard" | "unstyled"
  isMonetary?: boolean
  rateFocusBehavior?: boolean
}

const isZeroOrEmpty = (val: any): boolean => {
  if (val === null || val === undefined || val === "") return true
  const num = Number(val)
  return !isNaN(num) && num === 0
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, englishMode, variant = "standard", isMonetary, rateFocusBehavior, value, onChange, onKeyDown, onBlur, onFocus, onPointerDown, onTouchStart, ...props }, forwardedRef) => {

    const isRateField = Boolean(
      rateFocusBehavior || 
      (isMonetary && (
        props.placeholder?.toLowerCase() === 'rate' || 
        props['aria-label']?.toLowerCase() === 'rate' ||
        props.name?.toLowerCase() === 'unitprice' ||
        props.id?.toLowerCase() === 'unitprice'
      ))
    )

    const [isFocused, setIsFocused] = React.useState(false)
    const hasUserTypedRef = React.useRef(false)

    // We need a local ref to pass to our hook, and we sync it with forwardedRef
    const innerRef = React.useRef<HTMLInputElement>(null)
    const setRefs = React.useCallback((node: HTMLInputElement) => {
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
      inputRef: innerRef as React.RefObject<HTMLInputElement>
    })

    const inputClasses = variant === "unstyled"
      ? cn("w-full h-full bg-transparent border-0 outline-none focus:ring-0 shadow-none text-sm p-0 m-0", className)
      : cn(
        "flex h-11 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm ring-offset-bg file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
        type === 'number' && 'font-mono text-right',
        className
      )

    React.useEffect(() => {
      const el = innerRef.current
      if (!el || type !== 'number') return

      const handleWheel = (e: WheelEvent) => {
        if (document.activeElement === el) {
          e.preventDefault()
          const direction = e.deltaY > 0 ? -1 : 1
          const step = parseFloat(String(props.step || (isMonetary ? '0.01' : '1')))
          const currentVal = parseFloat(el.value || '0')
          const newVal = currentVal + (direction * step)
          
          const nativeInputValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set
          if (nativeInputValueSetter) {
            let finalVal = newVal
            if (props.min !== undefined) {
              const min = parseFloat(String(props.min))
              if (finalVal < min) finalVal = min
            }
            if (props.max !== undefined) {
              const max = parseFloat(String(props.max))
              if (finalVal > max) finalVal = max
            }
            nativeInputValueSetter.call(el, isMonetary ? finalVal.toFixed(2) : String(finalVal))
            el.dispatchEvent(new Event('input', { bubbles: true }))
            el.dispatchEvent(new Event('change', { bubbles: true }))
          }
        }
      }
      
      el.addEventListener('wheel', handleWheel, { passive: false })
      return () => el.removeEventListener('wheel', handleWheel)
    }, [type, isMonetary, props.step, props.min, props.max])

    const handleLocalKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        e.preventDefault()
        const focusableElements = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        const elements = Array.from(document.querySelectorAll(focusableElements)) as HTMLElement[]
        const index = elements.indexOf(e.currentTarget)
        if (index > -1 && index + 1 < elements.length) {
          // Find next input/select/textarea if possible, else just next focusable
          const nextElements = elements.slice(index + 1)
          const nextInput = nextElements.find(el => el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA')
          if (nextInput) {
            nextInput.focus()
          } else {
            elements[index + 1].focus()
          }
        }
      }
      handleKeyDown(e)
    }

    const handlePointerDown = (e: React.PointerEvent<HTMLInputElement>) => {
      if (isRateField && !isFocused && (isZeroOrEmpty(value) || isZeroOrEmpty(e.currentTarget.value))) {
        if (innerRef.current) {
          innerRef.current.value = ""
        }
      }
      onPointerDown?.(e)
    }

    const handleTouchStart = (e: React.TouchEvent<HTMLInputElement>) => {
      if (isRateField && !isFocused && (isZeroOrEmpty(value) || isZeroOrEmpty(e.currentTarget.value))) {
        if (innerRef.current) {
          innerRef.current.value = ""
        }
      }
      onTouchStart?.(e)
    }

    const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
      setIsFocused(true)
      hasUserTypedRef.current = false

      if (isRateField) {
        if (isZeroOrEmpty(value) || isZeroOrEmpty(e.target.value)) {
          e.target.value = ""
          if (innerRef.current) {
            innerRef.current.value = ""
          }
          if (onChange) {
            const syntheticEvent = {
              ...e,
              target: { ...e.target, value: "" },
              currentTarget: { ...e.currentTarget, value: "" }
            }
            onChange(syntheticEvent as any)
          }
        }
      }

      onFocus?.(e)
    }

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (isRateField) {
        hasUserTypedRef.current = true
      }
      if (isMonetary && e.target.value !== "") {
        const val = e.target.value
        if (val.includes(".")) {
          const parts = val.split(".")
          if (parts[1].length > 2 || parts.length > 2) {
            e.target.value = `${parts[0]}.${parts.slice(1).join("").slice(0, 2)}`
          }
        }
      }
      handleChange(e)
    }

    const handleInputBlur = (e: React.FocusEvent<HTMLInputElement>) => {
      setIsFocused(false)
      hasUserTypedRef.current = false

      if (isRateField) {
        if (e.target.value === "" || isZeroOrEmpty(e.target.value)) {
          e.target.value = "0.00"
          if (onChange) {
            const syntheticEvent = {
              ...e,
              target: { ...e.target, value: "0.00" },
              currentTarget: { ...e.currentTarget, value: "0.00" }
            }
            onChange(syntheticEvent as any)
          }
        } else {
          const val = Number(e.target.value)
          if (!isNaN(val)) {
            const formatted = val.toFixed(2)
            e.target.value = formatted
            if (onChange) {
              const syntheticEvent = {
                ...e,
                target: { ...e.target, value: formatted },
                currentTarget: { ...e.currentTarget, value: formatted }
              }
              onChange(syntheticEvent as any)
            }
          }
        }
      } else if (isMonetary && e.target.value !== "") {
        const val = Number(e.target.value)
        if (!isNaN(val)) {
          e.target.value = val.toFixed(2)
          if (onChange) {
            onChange(e as any)
          }
        }
      }

      handleBlur(e)
    }

    let displayValue = value
    if (isRateField) {
      if (!isFocused) {
        if (isZeroOrEmpty(value)) {
          displayValue = "0.00"
        } else {
          const num = Number(value)
          displayValue = !isNaN(num) ? num.toFixed(2) : String(value ?? "")
        }
      } else {
        if (!hasUserTypedRef.current && isZeroOrEmpty(value)) {
          displayValue = ""
        } else {
          displayValue = value ?? ""
        }
      }
    }

    return (
      <div className="relative w-full h-full">
        <input
          type={type}
          className={inputClasses}
          ref={setRefs}
          value={isRateField ? displayValue : value}
          onChange={handleInputChange}
          onKeyDown={handleLocalKeyDown}
          onFocus={handleFocus}
          onBlur={handleInputBlur}
          onPointerDown={handlePointerDown}
          onTouchStart={handleTouchStart}
          step={isMonetary ? "0.01" : props.step}
          {...props}
        />
        {renderSuggestions()}
      </div>
    )
  }
)
Input.displayName = "Input"

export { Input }
