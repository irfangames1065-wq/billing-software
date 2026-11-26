import { useRouteError, isRouteErrorResponse, Link } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { AlertTriangle } from "lucide-react"

export function ErrorPage() {
  const error = useRouteError()
  console.error("Global Error Boundary caught:", error)

  let title = "Something went wrong"
  let message = "An unexpected error has occurred."

  if (isRouteErrorResponse(error)) {
    title = `${error.status} - ${error.statusText}`
    message = error.data?.message || "The requested resource could not be found."
  } else if (error instanceof Error) {
    message = error.message
  }

  return (
    <div className="flex h-screen w-screen flex-col items-center justify-center bg-bg">
      <div className="flex flex-col items-center space-y-4 text-center max-w-lg p-6 bg-surface rounded-xl border shadow-sm">
        <div className="p-4 bg-error/10 rounded-full">
          <AlertTriangle className="h-12 w-12 text-error" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-text-primary">{title}</h1>
        <p className="text-sm text-text-secondary">
          {message}
        </p>
        <div className="pt-4 flex gap-4">
          <Button variant="outline" onClick={() => window.location.reload()}>
            Refresh Page
          </Button>
          <Link to="/">
            <Button>
              Go to Dashboard
            </Button>
          </Link>
        </div>
      </div>
    </div>
  )
}
