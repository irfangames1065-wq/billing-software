import { useAuthStore } from "@/stores/auth"

export interface FooterPreferences {
  showFooterMessage?: boolean
  footerMessageEnglish?: string
  footerMessageTamil?: string
}

export const DEFAULT_FOOTER_ENGLISH = "Thank You! Visit Again."
export const DEFAULT_FOOTER_TAMIL = "நன்றி! மீண்டும் வருக."

export function getFooterStorageKey(userId?: string): string {
  try {
    const storeUser = useAuthStore.getState().user
    const uid = userId || storeUser?.id || storeUser?.username
    if (uid) return `billing_footer_pref_${uid}`

    const raw = localStorage.getItem("auth-storage")
    if (raw) {
      const parsed = JSON.parse(raw)
      const u = parsed?.state?.user
      const parsedId = u?.id || u?.username
      if (parsedId) return `billing_footer_pref_${parsedId}`
    }
  } catch (e) {}
  return "billing_footer_pref_default"
}

export function getSavedFooterPreferences(userId?: string): FooterPreferences | null {
  try {
    const key = getFooterStorageKey(userId)
    const raw = localStorage.getItem(key)
    if (raw) {
      return JSON.parse(raw)
    }
  } catch (e) {
    console.error("Error reading footer preferences:", e)
  }
  return null
}

export function saveFooterPreferences(prefs: Partial<FooterPreferences>, userId?: string): void {
  try {
    const key = getFooterStorageKey(userId)
    const current = getSavedFooterPreferences(userId) || {}
    const updated: FooterPreferences = {
      ...current,
      ...prefs
    }
    localStorage.setItem(key, JSON.stringify(updated))
  } catch (e) {
    console.error("Error saving footer preferences:", e)
  }
}

export function getInitialFooterMessageEnglish(userId?: string): string {
  const saved = getSavedFooterPreferences(userId)
  if (saved && typeof saved.footerMessageEnglish === "string") {
    return saved.footerMessageEnglish
  }
  return DEFAULT_FOOTER_ENGLISH
}

export function getInitialFooterMessageTamil(userId?: string): string {
  const saved = getSavedFooterPreferences(userId)
  if (saved && typeof saved.footerMessageTamil === "string") {
    return saved.footerMessageTamil
  }
  return DEFAULT_FOOTER_TAMIL
}

export function getInitialShowFooterMessage(userId?: string): boolean {
  const saved = getSavedFooterPreferences(userId)
  if (saved && typeof saved.showFooterMessage === "boolean") {
    return saved.showFooterMessage
  }
  return true
}
