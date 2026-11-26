import { create } from "zustand"
import { persist } from "zustand/middleware"

export type UserRole = "admin" | "staff"

export interface User {
  id: string
  username: string
  role: UserRole
}

interface AuthState {
  user: User | null
  token: string | null
  isAuthenticated: boolean
  isSetupRequired: boolean
  
  login: (user: User, token: string) => void
  logout: () => void
  setSetupRequired: (required: boolean) => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      isSetupRequired: false,

      login: (user, token) => set({ user, token, isAuthenticated: true }),
      logout: () => set({ user: null, token: null, isAuthenticated: false }),
      setSetupRequired: (isSetupRequired) => set({ isSetupRequired }),
    }),
    {
      name: "auth-storage",
    }
  )
)
