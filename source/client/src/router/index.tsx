import { createBrowserRouter, Navigate, Outlet } from "react-router-dom"
import { lazy } from "react"
import { useAuthStore } from "@/stores/auth"
import { AppLayout } from "@/components/layout/AppLayout"
import { ErrorPage } from "@/modules/error/ErrorPage"
import { NotFoundPage } from "@/modules/error/NotFoundPage"

const LoginPage = lazy(() => import("@/modules/auth/login").then(m => ({ default: m.LoginPage })))
const SetupPage = lazy(() => import("@/modules/auth/setup").then(m => ({ default: m.SetupPage })))
const DashboardPage = lazy(() => import("@/modules/dashboard/page").then(m => ({ default: m.DashboardPage })))
const SettingsPage = lazy(() => import("@/modules/settings/page").then(m => ({ default: m.SettingsPage })))
const PurchaseDashboardPage = lazy(() => import("@/modules/purchases/DashboardPage").then(m => ({ default: m.PurchaseDashboardPage })))
const PurchaseListPage = lazy(() => import("@/modules/purchases/history").then(m => ({ default: m.PurchaseListPage })))
const PurchaseEntryPage = lazy(() => import("@/modules/purchases/entry").then(m => ({ default: m.PurchaseEntryPage })))
const SalesDashboardPage = lazy(() => import("@/modules/sales/DashboardPage").then(m => ({ default: m.SalesDashboardPage })))
const SalesListPage = lazy(() => import("@/modules/sales/history").then(m => ({ default: m.SalesListPage })))
const SalesEntryPage = lazy(() => import("@/modules/sales/entry").then(m => ({ default: m.SalesEntryPage })))
const InventoryListPage = lazy(() => import("@/modules/inventory/page").then(m => ({ default: m.InventoryListPage })))
const PartiesListPage = lazy(() => import("@/modules/parties/page").then(m => ({ default: m.PartiesListPage })))
const ExpensesPage = lazy(() => import("@/modules/expenses/page").then(m => ({ default: m.ExpensesPage })))
const TaxesDashboardPage = lazy(() => import("@/modules/taxes/DashboardPage").then(m => ({ default: m.TaxesDashboardPage })))
const TaxBillsListPage = lazy(() => import("@/modules/taxes/history").then(m => ({ default: m.TaxBillsListPage })))
const TaxBillEntryPage = lazy(() => import("@/modules/taxes/entry").then(m => ({ default: m.TaxBillEntryPage })))
const ReportsPage = lazy(() => import("@/modules/reports/page").then(m => ({ default: m.ReportsPage })))
const QuotationsListPage = lazy(() => import("@/modules/quotations/page").then(m => ({ default: m.QuotationsListPage })))
const QuotationsEntryPage = lazy(() => import("@/modules/quotations/entry").then(m => ({ default: m.QuotationsEntryPage })))

// Protected Route Wrapper
const ProtectedRoute = () => {
  const { isAuthenticated, isSetupRequired } = useAuthStore()

  if (isSetupRequired) {
    return <Navigate to="/setup" replace />
  }

  if (import.meta.env.VITE_MAINTENANCE_MODE === 'true') {
    return <Outlet />
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  return <Outlet />
}

export const router = createBrowserRouter([
  {
    path: "/login",
    element: <LoginPage />,
    errorElement: <ErrorPage />
  },
  {
    path: "/setup",
    element: <SetupPage />,
  },
  {
    path: "/",
    element: <ProtectedRoute />,
    errorElement: <ErrorPage />,
    children: [
      {
        element: <AppLayout />,
        children: [
          {
            index: true,
            element: <DashboardPage />,
          },
          {
            path: "settings",
            element: <SettingsPage />,
          },
          {
            path: "eway",
            element: <TaxesDashboardPage documentType="eway" />,
          },
          {
            path: "eway/history",
            element: <TaxBillsListPage defaultTab="eway" />,
          },
          {
            path: "eway/new",
            element: <TaxBillEntryPage defaultTab="eway" />,
          },
          {
            path: "eway/parties",
            element: <Navigate to="/parties" replace />,
          },
          {
            path: "eway/inventory",
            element: <Navigate to="/inventory" replace />,
          },
          {
            path: "debit-note",
            element: <TaxesDashboardPage documentType="debit_note" />,
          },
          {
            path: "debit-note/history",
            element: <TaxBillsListPage defaultTab="debit_note" />,
          },
          {
            path: "debit-note/new",
            element: <TaxBillEntryPage defaultTab="debit_note" />,
          },
          {
            path: "credit-note",
            element: <TaxesDashboardPage documentType="credit_note" />,
          },
          {
            path: "credit-note/history",
            element: <TaxBillsListPage defaultTab="credit_note" />,
          },
          {
            path: "credit-note/new",
            element: <TaxBillEntryPage defaultTab="credit_note" />,
          },
          {
            path: "sales",
            element: <SalesDashboardPage />,
          },
          {
            path: "sales/history",
            element: <SalesListPage />,
          },
          {
            path: "sales/new",
            element: <SalesEntryPage />,
          },
          {
            path: "sales/edit/:id",
            element: <SalesEntryPage />,
          },
          {
            path: "sales/:id",
            element: <SalesEntryPage />,
          },
          {
            path: "sales/parties",
            element: <Navigate to="/parties" replace />,
          },
          {
            path: "sales/inventory",
            element: <Navigate to="/inventory" replace />,
          },
          {
            path: "sales/reports",
            element: <Navigate to="/reports" replace />,
          },
          {
            path: "sale",
            element: <Navigate to="/sales" replace />,
          },
          {
            path: "sale/*",
            element: <Navigate to="/sales" replace />,
          },
          {
            path: "purchase",
            element: <PurchaseDashboardPage />,
          },
          {
            path: "purchase/history",
            element: <PurchaseListPage />,
          },
          {
            path: "purchase/new",
            element: <PurchaseEntryPage />,
          },
          {
            path: "purchase/edit/:id",
            element: <PurchaseEntryPage />,
          },
          {
            path: "purchase/:id",
            element: <PurchaseEntryPage />,
          },
          {
            path: "purchases",
            element: <Navigate to="/purchase" replace />,
          },
          {
            path: "purchases/history",
            element: <Navigate to="/purchase/history" replace />,
          },
          {
            path: "purchases/new",
            element: <Navigate to="/purchase/new" replace />,
          },
          {
            path: "purchases/edit/:id",
            element: <PurchaseEntryPage />,
          },
          {
            path: "purchases/:id",
            element: <PurchaseEntryPage />,
          },
          {
            path: "purchase/parties",
            element: <Navigate to="/parties" replace />,
          },
          {
            path: "purchase/inventory",
            element: <Navigate to="/inventory" replace />,
          },
          {
            path: "purchase/reports",
            element: <Navigate to="/reports" replace />,
          },
          {
            path: "inventory",
            element: <InventoryListPage />,
          },
          {
            path: "parties",
            element: <PartiesListPage />,
          },
          {
            path: "expenses",
            element: <ExpensesPage />,
          },
          {
            path: "reports",
            element: <ReportsPage />,
          },
          {
            path: "quotations",
            element: <Navigate to="/quotations/history" replace />,
          },
          {
            path: "quotations/history",
            element: <QuotationsListPage />,
          },
          {
            path: "quotations/new",
            element: <QuotationsEntryPage />,
          },
          {
            path: "quotations/:id",
            element: <QuotationsEntryPage />,
          },
          {
            path: "quotations/edit/:id",
            element: <QuotationsEntryPage />,
          },
          {
            path: "quotation",
            element: <Navigate to="/quotations/history" replace />,
          },
          {
            path: "quotation/*",
            element: <Navigate to="/quotations/history" replace />,
          },
        ],
      },
    ],
  },
  {
    path: "*",
    element: <NotFoundPage />,
  }
])
