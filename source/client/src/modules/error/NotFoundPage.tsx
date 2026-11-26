import { Link } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { ShieldAlert } from "lucide-react"

export function NotFoundPage() {
  return (
    <div className="flex h-screen w-screen flex-col items-center justify-center bg-bg">
      <div className="flex flex-col items-center space-y-4 text-center">
        <ShieldAlert className="h-24 w-24 text-error opacity-80" />
        <h1 className="text-4xl font-bold tracking-tight text-text-primary">404 - Page Not Found</h1>
        <p className="text-lg text-text-muted max-w-[500px]">
          Oops! The page you are looking for does not exist. It might have been moved or deleted.
        </p>
        <Link to="/">
          <Button size="lg" className="mt-4">
            Back to Dashboard
          </Button>
        </Link>
      </div>
    </div>
  )
}
