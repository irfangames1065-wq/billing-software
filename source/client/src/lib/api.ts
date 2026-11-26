import axios from "axios"
import { useAuthStore } from "@/stores/auth"

export const api = axios.create({
  baseURL: "/api", // Proxied in Vite or handled via .htaccess
  timeout: 60000, // 60s for stable network connections
  headers: {
    "Content-Type": "application/json",
  },
})

// Request Interceptor: Inject Token
api.interceptors.request.use(
  (config) => {
    const token = useAuthStore.getState().token
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// Response Interceptor: Handle 401 Unauthorized
api.interceptors.response.use(
  (response) => {
    return response
  },
  (error) => {
    if (error.response && error.response.status === 401) {
      // Token expired or invalid, log out the user
      useAuthStore.getState().logout()
      
      // Optionally redirect to login, but the router's ProtectedRoute
      // will handle this automatically since isAuthenticated becomes false.
    }
    return Promise.reject(error)
  }
)
