import * as React from "react"

import { cn } from "@/lib/utils"
import { useTransliteration } from "@/hooks/useTransliteration"

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  englishMode?: boolean
}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, englishMode, value, onChange, onKeyDown, onBlur, ...props }, forwardedRef) => {
    const innerRef = React.useRef<HTMLTextAreaElement>(null)
    const setRefs = React.useCallback((node: HTMLTextAreaElement) => {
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
      type: "text",
      value,
      onChange,
      onKeyDown,
      onBlur,
      inputRef: innerRef as React.RefObject<HTMLTextAreaElement>
    })

    return (
      <div className="relative w-full h-full">
        <textarea
          className={cn(
            "flex min-h-[80px] w-full rounded-md border border-border bg-surface px-3 py-2 text-sm ring-offset-bg placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
            className
          )}
          ref={setRefs}
          value={value}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onBlur={handleBlur}
          {...props}
        />
        {renderSuggestions()}
      </div>
    )
  }
)
Textarea.displayName = "Textarea"

export { Textarea }
