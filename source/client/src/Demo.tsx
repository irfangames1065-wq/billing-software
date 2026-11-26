import { Button } from "./components/ui/button"
import { Input } from "./components/ui/input"
import { Checkbox } from "./components/ui/checkbox"
import { Switch } from "./components/ui/switch"
import { Badge } from "./components/ui/badge"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "./components/ui/card"
import { useToast } from "./hooks/use-toast"

export function Demo() {
  const { toast } = useToast()

  return (
    <div className="p-8 space-y-12">
      <section>
        <h2 className="text-2xl font-bold mb-4">Typography & Colors</h2>
        <div className="flex gap-4">
          <div className="w-16 h-16 bg-primary rounded shadow-md flex items-center justify-center text-white text-xs">Primary</div>
          <div className="w-16 h-16 bg-secondary rounded shadow-md flex items-center justify-center text-white text-xs">Secondary</div>
          <div className="w-16 h-16 bg-success rounded shadow-md flex items-center justify-center text-white text-xs">Success</div>
          <div className="w-16 h-16 bg-warning rounded shadow-md flex items-center justify-center text-white text-xs">Warning</div>
          <div className="w-16 h-16 bg-error rounded shadow-md flex items-center justify-center text-white text-xs">Error</div>
        </div>
      </section>

      <section>
        <h2 className="text-2xl font-bold mb-4">Buttons</h2>
        <div className="flex flex-wrap gap-4">
          <Button>Primary Button</Button>
          <Button variant="secondary">Secondary Button</Button>
          <Button variant="destructive">Destructive</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="link">Link</Button>
        </div>
      </section>

      <section>
        <h2 className="text-2xl font-bold mb-4">Inputs & Controls</h2>
        <div className="grid max-w-sm gap-4">
          <Input placeholder="Standard Text Input" />
          <Input type="number" placeholder="0.00" />
          <div className="flex items-center space-x-2">
            <Checkbox id="terms" />
            <label htmlFor="terms" className="text-sm font-medium">Accept terms and conditions</label>
          </div>
          <div className="flex items-center space-x-2">
            <Switch id="airplane-mode" />
            <label htmlFor="airplane-mode" className="text-sm font-medium">Airplane Mode</label>
          </div>
        </div>
      </section>

      <section>
        <h2 className="text-2xl font-bold mb-4">Badges</h2>
        <div className="flex gap-2">
          <Badge>Default</Badge>
          <Badge variant="secondary">Secondary</Badge>
          <Badge variant="outline">Outline</Badge>
          <Badge variant="success">Paid</Badge>
          <Badge variant="warning">Pending</Badge>
          <Badge variant="destructive">Overdue</Badge>
        </div>
      </section>

      <section>
        <h2 className="text-2xl font-bold mb-4">Cards & Toasts</h2>
        <div className="grid sm:grid-cols-2 gap-4 max-w-2xl">
          <Card>
            <CardHeader>
              <CardTitle>Invoice #INV-2023</CardTitle>
              <CardDescription>Created on Oct 24, 2023</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm">Invoice details and items go here. The shadow should look multi-layered and premium.</p>
            </CardContent>
            <CardFooter>
              <Button className="w-full">Pay Invoice</Button>
            </CardFooter>
          </Card>
          
          <Card className="flex flex-col justify-center items-center p-6 text-center space-y-4">
            <h3 className="font-semibold text-lg">Test Notifications</h3>
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={() => toast({ title: "Success!", description: "Operation completed successfully.", variant: "success" })}>Success Toast</Button>
              <Button variant="destructive" onClick={() => toast({ title: "Error", description: "Something went wrong.", variant: "destructive" })}>Error Toast</Button>
            </div>
          </Card>
        </div>
      </section>
    </div>
  )
}
