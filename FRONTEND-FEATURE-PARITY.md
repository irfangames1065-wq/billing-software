# Frontend Feature Parity Report

**Architecture**: React 19 / Vite 6 / Tailwind CSS SPA  
**Router**: React Router DOM (50 configured routes in `source/client/src/router/index.tsx`)  

---

## 1. Route & Module Inventory

| Module | Routes | Key Components | Status |
| :--- | :--- | :--- | :---: |
| **Authentication** | `/login`, `/setup` | `LoginPage`, `SetupPage` | **MATCHED** |
| **Dashboard** | `/` | `DashboardPage`, `MetricsOverview`, `RecentSales`, `RecentPurchases` | **IMPROVED** |
| **Sales** | `sales`, `sales/history`, `sales/new`, `sales/edit/:id`, `sales/:id`, `sales/parties`, `sales/inventory`, `sales/reports` | `SalesEntryPage`, `SalesHistoryPage`, `BillPreviewModal`, `TaxInvoiceTemplate` | **MATCHED** |
| **Purchases** | `purchases`, `purchases/history`, `purchases/new`, `purchases/edit/:id`, `purchases/:id`, `purchase/parties`, `purchase/inventory`, `purchase/reports` | `PurchaseDashboardPage`, `PurchaseEntryPage`, `PurchaseHistoryPage`, `ThermalBillTemplate` | **IMPROVED** |
| **Debit Notes** | `debit-note`, `debit-note/history`, `debit-note/new` | `PurchaseEntryPage (billClass='debit_note')` | **MATCHED** |
| **Credit Notes** | `credit-note`, `credit-note/history`, `credit-note/new` | `SalesEntryPage (billClass='credit_note')` | **MATCHED** |
| **Inventory** | `inventory` | `InventoryPage`, `ItemSelectorModal`, `CategoryManagementModal` | **MATCHED** |
| **Parties** | `parties` | `PartiesPage`, `PartyLedgerModal`, `PartySummary` | **MATCHED** |
| **Expenses** | `expenses` | `ExpensesPage`, `ExpenseCategoryModal` | **MATCHED** |
| **Reports** | `reports` | `ReportsPage`, `Gstr1View`, `DayBookView` | **MATCHED** |
| **Quotations** | `quotations`, `quotations/history`, `quotations/new`, `quotations/:id`, `quotations/edit/:id` | `QuotationEntryPage`, `QuotationHistoryPage` | **MATCHED** |
| **E-Way Bills** | `eway`, `eway/history`, `eway/new`, `eway/parties`, `eway/inventory` | `EwayUnifiedModal`, `EwayGeneratePage`, `EwayHistoryPage` | **MATCHED** |
| **Settings** | `settings` | `SettingsPage`, Store profile, Logo & Signature upload | **MATCHED** |

---

## 2. UI & UX Capabilities
- **Alt + J Transliteration**: Global shortcut to switch between English and Tamil typing mode.
- **Enter-Key Navigation**: Enter key auto-advances to the next input field across all billing forms.
- **Thermal & A4 Printing**: Instant print preview and native browser print integration.
- **Mobile Viewport Optimization**: Handles virtual viewport resizing when soft keyboards open.
