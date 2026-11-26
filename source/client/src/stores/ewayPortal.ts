import { create } from 'zustand'

interface EwayPortalState {
  isOpen: boolean
  openPortal: () => void
  closePortal: () => void
  setIsOpen: (isOpen: boolean) => void
  togglePortal: () => void
}

export const useEwayPortalStore = create<EwayPortalState>((set) => ({
  isOpen: false,
  openPortal: () => set({ isOpen: true }),
  closePortal: () => set({ isOpen: false }),
  setIsOpen: (isOpen) => set({ isOpen }),
  togglePortal: () => set((state) => ({ isOpen: !state.isOpen })),
}))
