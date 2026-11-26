import { useQuery } from "@tanstack/react-query"
import { api } from "@/lib/api"

interface HealthCheckResponse {
  status: string
  time: string
}

export function useHealthCheck() {
  return useQuery({
    queryKey: ["healthCheck"],
    queryFn: async () => {
      const response = await api.get<HealthCheckResponse>("/health")
      return response.data
    },
    retry: false,
  })
}
