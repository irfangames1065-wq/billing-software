import { create } from 'zustand'

interface PageState {
  title: string
  setTitle: (title: string) => void
  forceSidebarCollapsed: boolean
  setForceSidebarCollapsed: (v: boolean) => void
  englishMode: boolean
  setEnglishMode: (v: boolean) => void
}

export const usePageStore = create<PageState>((set) => ({
  title: '',
  setTitle: (title) => set({ title }),
  forceSidebarCollapsed: false,
  setForceSidebarCollapsed: (v) => set({ forceSidebarCollapsed: v }),
  englishMode: true,
  setEnglishMode: (v) => set({ englishMode: v }),
}))
