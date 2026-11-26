import * as React from "react"
import { createPortal } from "react-dom"
import { transliterate, transliterateWord } from "@/lib/transliterate"

export interface UseTransliterationProps {
  englishMode?: boolean
  type?: React.HTMLInputTypeAttribute
  value?: string | number | readonly string[]
  onChange?: React.ChangeEventHandler<HTMLInputElement | HTMLTextAreaElement>
  onKeyDown?: React.KeyboardEventHandler<HTMLInputElement | HTMLTextAreaElement>
  onBlur?: React.FocusEventHandler<HTMLInputElement | HTMLTextAreaElement>
  inputRef?: React.RefObject<HTMLInputElement | HTMLTextAreaElement | null>
}

function isMobileDevice(): boolean {
  if (typeof window === "undefined") return false
  const isSmallScreen = window.innerWidth <= 768 || (window.matchMedia && window.matchMedia("(max-width: 768px)").matches)
  const isMobileUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
  const hasTouch = "ontouchstart" in window || (typeof navigator !== "undefined" && navigator.maxTouchPoints > 0)
  return isSmallScreen || (isMobileUA && hasTouch)
}

function getWordAtCursor(text: string, cursorPos: number): { word: string; start: number; end: number } | null {
  if (!text || cursorPos < 0) return null
  let start = cursorPos
  while (start > 0 && /[a-zA-Z]/.test(text[start - 1])) {
    start--
  }
  let end = cursorPos
  while (end < text.length && /[a-zA-Z]/.test(text[end])) {
    end++
  }
  const word = text.substring(start, end)
  if (word.length === 0) return null
  return { word, start, end }
}

export function useTransliteration({
  englishMode,
  type,
  value,
  onChange,
  onKeyDown,
  onBlur,
  inputRef
}: UseTransliterationProps) {
  // Desktop state
  const [suggestions, setSuggestions] = React.useState<string[]>([])
  const [activeSuggestionIndex, setActiveSuggestionIndex] = React.useState(0)
  const [isOpen, setIsOpen] = React.useState(false)
  const [isMobile, setIsMobile] = React.useState(() => isMobileDevice())

  const engBufferRef = React.useRef<string>("")
  const lastTamilRef = React.useRef<string>("")
  const startPosRef = React.useRef<number>(-1)
  const reqIdRef = React.useRef<number>(0)

  // Mobile state
  const [mobileSuggestions, setMobileSuggestions] = React.useState<string[]>([])
  const [isMobileOpen, setIsMobileOpen] = React.useState<boolean>(false)
  const [keyboardOffset, setKeyboardOffset] = React.useState<number>(0)
  const activeWordRef = React.useRef<{ word: string; start: number; end: number } | null>(null)
  const mobileReqIdRef = React.useRef<number>(0)
  const isSelectingSuggestionRef = React.useRef<boolean>(false)

  const isTextInput = !type || type === "text" || type === "search"

  React.useEffect(() => {
    const checkMobile = () => setIsMobile(isMobileDevice())
    checkMobile()
    window.addEventListener("resize", checkMobile)
    return () => window.removeEventListener("resize", checkMobile)
  }, [])

  // Desktop transliteration enabled when englishMode is explicitly false
  const isEnabled = englishMode === false && isTextInput

  // Handle mobile visualViewport for keyboard docking
  React.useEffect(() => {
    if (!isMobile) return

    const handleViewportChange = () => {
      if (window.visualViewport) {
        const offset = Math.max(
          0,
          window.innerHeight - (window.visualViewport.height + window.visualViewport.offsetTop)
        )
        setKeyboardOffset(offset)
      }
    }

    window.visualViewport?.addEventListener("resize", handleViewportChange)
    window.visualViewport?.addEventListener("scroll", handleViewportChange)
    window.addEventListener("resize", handleViewportChange)

    return () => {
      window.visualViewport?.removeEventListener("resize", handleViewportChange)
      window.visualViewport?.removeEventListener("scroll", handleViewportChange)
      window.removeEventListener("resize", handleViewportChange)
    }
  }, [isMobile])

  // Desktop commit word
  const commitWord = React.useCallback(() => {
    engBufferRef.current = ""
    lastTamilRef.current = ""
    startPosRef.current = -1
    setIsOpen(false)
  }, [])

  // Desktop click listener & Mobile cursor track
  React.useEffect(() => {
    const el = inputRef?.current
    if (!el) return

    if (isMobile && isTextInput) {
      const checkCursorWord = () => {
        if (isSelectingSuggestionRef.current) return
        const text = el.value || ""
        const curPos = el.selectionStart ?? text.length
        const wordInfo = getWordAtCursor(text, curPos)
        if (wordInfo && /^[a-zA-Z]+$/.test(wordInfo.word)) {
          activeWordRef.current = wordInfo
          const currentReqId = ++mobileReqIdRef.current
          transliterateWord(wordInfo.word).then(res => {
            if (currentReqId === mobileReqIdRef.current && res && res.length > 0) {
              setMobileSuggestions(res)
              setIsMobileOpen(true)
            }
          })
        } else {
          setIsMobileOpen(false)
        }
      }

      el.addEventListener("keyup", checkCursorWord)
      el.addEventListener("focus", checkCursorWord)
      el.addEventListener("click", checkCursorWord)
      return () => {
        el.removeEventListener("keyup", checkCursorWord)
        el.removeEventListener("focus", checkCursorWord)
        el.removeEventListener("click", checkCursorWord)
      }
    } else {
      const handleElClick = () => {
        commitWord()
      }
      el.addEventListener("click", handleElClick)
      return () => el.removeEventListener("click", handleElClick)
    }
  }, [inputRef, isMobile, isTextInput, commitWord])

  // Desktop input replacer
  const replaceInInput = React.useCallback((newTamil: string) => {
    const el = inputRef?.current
    if (!el) return
    const currentVal = String(el.value || "")
    const start = startPosRef.current
    if (start < 0 || start > currentVal.length) return

    const oldLen = lastTamilRef.current.length
    const before = currentVal.substring(0, start)
    const after = currentVal.substring(start + oldLen)
    const newVal = before + newTamil + after

    const isTextArea = el.tagName.toLowerCase() === "textarea"
    const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
      isTextArea ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype,
      "value"
    )?.set

    if (nativeInputValueSetter) {
      nativeInputValueSetter.call(el, newVal)
      const inputEv = new Event("input", { bubbles: true })
      el.dispatchEvent(inputEv)
      const changeEv = new Event("change", { bubbles: true })
      el.dispatchEvent(changeEv)
    }

    const newCursor = start + newTamil.length
    el.setSelectionRange(newCursor, newCursor)
    lastTamilRef.current = newTamil
  }, [inputRef])

  // Mobile selection handler
  const handleMobileSelect = React.useCallback((selectedTamil: string) => {
    isSelectingSuggestionRef.current = true
    const el = inputRef?.current
    if (!el) return
    const currentVal = String(el.value || "")
    const wordInfo = activeWordRef.current

    let start = wordInfo ? wordInfo.start : -1
    let end = wordInfo ? wordInfo.end : -1

    if (start < 0 || end < start || currentVal.substring(start, end) !== wordInfo?.word) {
      const curPos = el.selectionStart ?? currentVal.length
      const derived = getWordAtCursor(currentVal, curPos)
      if (derived) {
        start = derived.start
        end = derived.end
      } else if (wordInfo?.word) {
        const idx = currentVal.lastIndexOf(wordInfo.word)
        if (idx !== -1) {
          start = idx
          end = idx + wordInfo.word.length
        }
      }
    }

    if (start >= 0 && end >= start) {
      const before = currentVal.substring(0, start)
      const after = currentVal.substring(end)
      const newVal = before + selectedTamil + after

      const isTextArea = el.tagName.toLowerCase() === "textarea"
      const proto = isTextArea ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype
      const nativeSetter = Object.getOwnPropertyDescriptor(proto, "value")?.set

      if (nativeSetter) {
        nativeSetter.call(el, newVal)
        const tracker = (el as any)._valueTracker
        if (tracker) tracker.setValue(currentVal === newVal ? "" : currentVal)
        el.dispatchEvent(new Event("input", { bubbles: true }))
        el.dispatchEvent(new Event("change", { bubbles: true }))
      } else {
        el.value = newVal
        onChange?.({ target: { value: newVal } } as any)
      }

      const newCursor = start + selectedTamil.length
      el.setSelectionRange(newCursor, newCursor)
    }

    setIsMobileOpen(false)
    setMobileSuggestions([])
    activeWordRef.current = null

    setTimeout(() => {
      isSelectingSuggestionRef.current = false
      el?.focus()
    }, 50)
  }, [inputRef, onChange])

  // Desktop fetchAndSuggest
  const fetchAndSuggest = React.useCallback(async (word: string) => {
    const currentReqId = ++reqIdRef.current
    if (!word.trim()) {
      setSuggestions([])
      setIsOpen(false)
      return
    }
    const res = await transliterateWord(word)
    if (currentReqId !== reqIdRef.current || engBufferRef.current !== word) {
      return
    }
    setSuggestions(res)
    setActiveSuggestionIndex(0)
    if (res.length > 0 && res[0]) {
      replaceInInput(res[0])
    }
    setIsOpen(res.length > 0)
  }, [replaceInInput])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    onChange?.(e)

    if (isMobile && isTextInput) {
      const text = e.target.value || ""
      const curPos = e.target.selectionStart ?? text.length

      // In Tamil mode on mobile, pressing space after Thanglish auto-converts to top suggestion
      if (englishMode === false && curPos > 1 && text[curPos - 1] === " " && mobileSuggestions.length > 0 && activeWordRef.current) {
        const prevWord = activeWordRef.current.word
        const wordBeforeSpace = text.substring(activeWordRef.current.start, curPos - 1)
        if (wordBeforeSpace.toLowerCase() === prevWord.toLowerCase()) {
          const topTamil = mobileSuggestions[0]
          const before = text.substring(0, activeWordRef.current.start)
          const after = text.substring(curPos)
          const newVal = before + topTamil + " " + after

          const el = e.target
          const isTextArea = el.tagName.toLowerCase() === "textarea"
          const proto = isTextArea ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype
          const nativeSetter = Object.getOwnPropertyDescriptor(proto, "value")?.set
          if (nativeSetter) {
            nativeSetter.call(el, newVal)
            const tracker = (el as any)._valueTracker
            if (tracker) tracker.setValue(text === newVal ? "" : text)
            el.dispatchEvent(new Event("input", { bubbles: true }))
            el.dispatchEvent(new Event("change", { bubbles: true }))
          } else {
            el.value = newVal
          }
          const newCursor = activeWordRef.current.start + topTamil.length + 1
          el.setSelectionRange(newCursor, newCursor)
          setIsMobileOpen(false)
          setMobileSuggestions([])
          activeWordRef.current = null
          return
        }
      }

      const wordInfo = getWordAtCursor(text, curPos)
      if (wordInfo && /^[a-zA-Z]+$/.test(wordInfo.word)) {
        activeWordRef.current = wordInfo
        const currentReqId = ++mobileReqIdRef.current
        transliterateWord(wordInfo.word).then(res => {
          if (currentReqId === mobileReqIdRef.current && res && res.length > 0) {
            setMobileSuggestions(res)
            setIsMobileOpen(true)
          }
        })
      } else {
        activeWordRef.current = null
        setIsMobileOpen(false)
      }
    } else {
      if (!isEnabled) {
        setIsOpen(false)
      }
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (isMobile) {
      onKeyDown?.(e)
      return
    }

    if (!isEnabled) {
      onKeyDown?.(e)
      return
    }

    // Pass through modifier key combinations (Ctrl+V, Cmd+A, etc.) natively
    if (e.ctrlKey || e.metaKey || e.altKey) {
      commitWord()
      onKeyDown?.(e)
      return
    }

    if (engBufferRef.current.length > 0) {
      if (e.key === "Escape") {
        e.preventDefault()
        commitWord()
        return
      }
      if (e.key === "Enter") {
        if (isOpen && suggestions.length > 0 && activeSuggestionIndex > 0) {
          e.preventDefault()
          replaceInInput(suggestions[activeSuggestionIndex])
          commitWord()
          return
        }
        commitWord()
        onKeyDown?.(e)
        return
      }
      if (e.key === " ") {
        if (isOpen && suggestions.length > 0 && activeSuggestionIndex > 0) {
          replaceInInput(suggestions[activeSuggestionIndex])
        }
        commitWord()
        onKeyDown?.(e)
        return
      }
      if (e.key === "ArrowDown" && isOpen && suggestions.length > 0) {
        e.preventDefault()
        const nextIdx = (activeSuggestionIndex + 1) % suggestions.length
        setActiveSuggestionIndex(nextIdx)
        replaceInInput(suggestions[nextIdx])
        return
      }
      if (e.key === "ArrowUp" && isOpen && suggestions.length > 0) {
        e.preventDefault()
        const prevIdx = (activeSuggestionIndex - 1 + suggestions.length) % suggestions.length
        setActiveSuggestionIndex(prevIdx)
        replaceInInput(suggestions[prevIdx])
        return
      }
      if (e.key === "Backspace") {
        e.preventDefault()
        engBufferRef.current = engBufferRef.current.slice(0, -1)
        if (engBufferRef.current.length === 0) {
          replaceInInput("")
          commitWord()
        } else {
          const newEng = engBufferRef.current
          const fallback = transliterate(newEng)
          replaceInInput(fallback)
          fetchAndSuggest(newEng)
        }
        return
      }
      if (["ArrowLeft", "ArrowRight", "Home", "End", "Tab", "PageUp", "PageDown"].includes(e.key)) {
        commitWord()
        onKeyDown?.(e)
        return
      }
      if (/^[0-9]$/.test(e.key)) {
        commitWord()
        onKeyDown?.(e)
        return
      }
      if (/^[.!?,;:\-_/()[\]{}@#$%^&*+=|\\~`"']$/.test(e.key)) {
        commitWord()
        onKeyDown?.(e)
        return
      }
    }

    // Direct real-time Tamil input insertion when typing standard English letters
    if (e.key.length === 1 && /^[a-zA-Z]$/.test(e.key)) {
      e.preventDefault()
      if (engBufferRef.current.length === 0) {
        startPosRef.current = inputRef?.current?.selectionStart || 0
        engBufferRef.current = e.key
      } else {
        engBufferRef.current += e.key
      }
      const currentEng = engBufferRef.current
      const fallbackTamil = transliterate(currentEng)
      replaceInInput(fallbackTamil)
      setIsOpen(true)
      setActiveSuggestionIndex(0)
      fetchAndSuggest(currentEng)
      return
    }

    onKeyDown?.(e)
  }

  const handleBlur = (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (isMobile) {
      setTimeout(() => {
        if (!isSelectingSuggestionRef.current && document.activeElement !== inputRef?.current) {
          setIsMobileOpen(false)
          activeWordRef.current = null
        }
      }, 250)
    } else {
      setTimeout(() => {
        commitWord()
      }, 200)
    }
    onBlur?.(e)
  }

  const renderSuggestions = () => {
    if (isMobile) {
      if (!isMobileOpen || mobileSuggestions.length === 0 || !isTextInput) return null

      return createPortal(
        <div
          data-tamil-mobile-bar="true"
          style={{
            bottom: `${keyboardOffset}px`,
            pointerEvents: "auto",
            touchAction: "pan-x"
          }}
          className="fixed left-0 right-0 z-[999999] bg-white/95 backdrop-blur-md border-t-2 border-[#471CA8]/30 shadow-[0_-4px_24px_rgba(71,28,168,0.2)] flex items-center px-2 py-1.5 gap-2 select-none animate-in fade-in slide-in-from-bottom-2"
          onPointerDown={(e) => {
            e.preventDefault()
            e.stopPropagation()
          }}
          onMouseDown={(e) => {
            e.preventDefault()
            e.stopPropagation()
          }}
        >
          <div className="flex items-center gap-1 text-[11px] font-bold text-[#471CA8] px-2 py-1 bg-[#471CA8]/10 rounded-md shrink-0">
            <span>தமிழ்</span>
          </div>
          <div className="flex-1 flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 scroll-smooth">
            {mobileSuggestions.map((suggestion, index) => (
              <button
                key={index}
                type="button"
                className={`px-3.5 py-1 text-sm font-semibold rounded-full whitespace-nowrap transition-all shrink-0 active:scale-95 ${
                  index === 0
                    ? "bg-[#471CA8] text-white shadow-sm hover:bg-[#3b178b]"
                    : "bg-[#F5F4FB] text-[#1A1028] hover:bg-[#E8E5F0] border border-[#E8E5F0]"
                }`}
                onPointerDown={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  handleMobileSelect(suggestion)
                }}
                onClick={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  handleMobileSelect(suggestion)
                }}
              >
                {suggestion}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="p-1.5 text-[#6B5F80] hover:text-[#1A1028] rounded-full shrink-0"
            aria-label="Close suggestions"
            onPointerDown={(e) => {
              e.preventDefault()
              e.stopPropagation()
              setIsMobileOpen(false)
            }}
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              setIsMobileOpen(false)
            }}
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>,
        document.body
      )
    }

    // Desktop rendering (100% UNCHANGED)
    if (!isOpen || !isEnabled || suggestions.length === 0) return null

    return createPortal(
      <div
        className="fixed bottom-6 right-6 z-[99999] w-72 bg-white border-2 border-[#471CA8]/25 rounded-xl shadow-[0_12px_36px_rgba(71,28,168,0.22)] overflow-hidden flex flex-col transition-all duration-150 animate-in fade-in slide-in-from-bottom-2"
        onMouseDown={(e) => e.preventDefault()}
      >
        <div className="px-3.5 py-2 text-xs text-[#6B5F80] bg-[#F5F4FB] border-b border-[#E8E5F0] font-semibold flex justify-between items-center">
          <span className="flex items-center gap-1.5 text-[#471CA8] font-bold">
            <span>🇮n</span> Google Tamil Input
          </span>
          <span className="text-[11px] text-[#6B5F80]">Use ↑↓ or 1-5</span>
        </div>
        <ul className="max-h-56 overflow-auto py-1 divide-y divide-[#E8E5F0]/60">
          {suggestions.map((suggestion, index) => (
            <li
              key={index}
              className={`px-3.5 py-2.5 text-base tracking-wide cursor-pointer transition-colors flex justify-between items-center ${
                index === activeSuggestionIndex
                  ? "bg-[#471CA8] text-white font-bold shadow-sm"
                  : "text-[#1A1028] hover:bg-[#F5F4FB] font-medium"
              }`}
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                replaceInInput(suggestion)
                commitWord()
              }}
              onMouseEnter={() => setActiveSuggestionIndex(index)}
            >
              <span>{suggestion}</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[11px] ${
                  index === activeSuggestionIndex
                    ? "bg-white/20 text-white font-bold"
                    : "bg-[#E8E5F0]/70 text-[#6B5F80] font-semibold"
                }`}
              >
                {index === 0 ? "Space" : index + 1}
              </span>
            </li>
          ))}
        </ul>
      </div>,
      document.body
    )
  }

  return {
    handleChange,
    handleKeyDown,
    handleBlur,
    renderSuggestions
  }
}
