import * as React from "react"
import type {
  ColumnDef,
  ColumnFiltersState,
  SortingState,
} from "@tanstack/react-table"
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table"

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Search, Inbox } from "lucide-react"

import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { usePageStore } from "@/stores/page"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

declare module '@tanstack/react-table' {
  interface ColumnMeta<TData, TValue> {
    className?: string;
  }
}

export interface SearchMode {
  key: string
  label: string
  placeholder: string
}

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[]
  data: TData[]
  searchKey?: string
  searchPlaceholder?: string
  secondarySearchKey?: string
  secondarySearchPlaceholder?: string
  searchModes?: SearchMode[]
  density?: "compact" | "regular" | "comfortable"
  toolbar?: React.ReactNode
}

export function DataTable<TData, TValue>({
  columns,
  data,
  searchKey,
  searchPlaceholder = "Search...",
  secondarySearchKey,
  secondarySearchPlaceholder = "Search by supplier name...",
  searchModes,
  density = "regular",
  toolbar,
}: DataTableProps<TData, TValue>) {
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>(
    []
  )
  const [rowSelection, setRowSelection] = React.useState({})
  const englishMode = usePageStore(state => state.englishMode)
  const setEnglishMode = usePageStore(state => state.setEnglishMode)

  const [activeModeKey, setActiveModeKey] = React.useState<string>(() => {
    if (searchModes && searchModes.length > 0) {
      return searchModes[0].key
    }
    return searchKey || ""
  })

  // Synchronize active mode if searchModes or searchKey updates
  React.useEffect(() => {
    if (searchModes && searchModes.length > 0) {
      if (!searchModes.some(m => m.key === activeModeKey)) {
        setActiveModeKey(searchModes[0].key)
      }
    } else if (searchKey && activeModeKey !== searchKey) {
      setActiveModeKey(searchKey)
    }
  }, [searchModes, searchKey])

  const activeMode = searchModes?.find(m => m.key === activeModeKey)
  const currentSearchKey = activeMode ? activeMode.key : (searchKey || activeModeKey)
  const currentPlaceholder = activeMode ? activeMode.placeholder : searchPlaceholder

  const [searchValue, setSearchValue] = React.useState("")

  const safeData = React.useMemo(() => (Array.isArray(data) ? data : []), [data])

  const table = useReactTable({
    data: safeData,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    onSortingChange: setSorting,
    getSortedRowModel: getSortedRowModel(),
    onColumnFiltersChange: setColumnFilters,
    getFilteredRowModel: getFilteredRowModel(),
    onRowSelectionChange: setRowSelection,
    state: {
      sorting,
      columnFilters,
      rowSelection,
    },
  })

  const handleModeChange = (newKey: string) => {
    if (newKey === activeModeKey) return
    // Clear filter on the previously active column
    if (activeModeKey) {
      table.getColumn(activeModeKey)?.setFilterValue(undefined)
    }
    setActiveModeKey(newKey)
    // Apply current search value to the newly selected column
    if (searchValue.trim()) {
      table.getColumn(newKey)?.setFilterValue(searchValue)
    }
  }

  const handleSearchChange = (val: string) => {
    setSearchValue(val)
    if (currentSearchKey) {
      table.getColumn(currentSearchKey)?.setFilterValue(val.length > 0 ? val : undefined)
    }
  }

  // Handle external filter clear
  React.useEffect(() => {
    if (!currentSearchKey) return
    const colFilter = table.getColumn(currentSearchKey)?.getFilterValue() as string | undefined
    if (colFilter === undefined && searchValue !== "") {
      setSearchValue("")
    }
  }, [columnFilters, currentSearchKey])

  const densityClass = density === "compact"
    ? "py-1 px-2 text-xs"
    : density === "comfortable"
      ? "py-5 px-6 text-base"
      : ""

  return (
    <div className="space-y-4">
      {(currentSearchKey || toolbar) && (
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 w-full">
          {currentSearchKey ? (
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full md:w-auto min-w-0">
              {searchModes && searchModes.length > 1 && (
                <Select value={activeModeKey} onValueChange={handleModeChange}>
                  <SelectTrigger className="h-10 w-auto min-w-[170px] sm:min-w-[195px] shrink-0 bg-surface border-border font-medium text-xs sm:text-sm">
                    <SelectValue placeholder="Select search mode" />
                  </SelectTrigger>
                  <SelectContent>
                    {searchModes.map((mode) => (
                      <SelectItem key={mode.key} value={mode.key} className="text-xs sm:text-sm font-medium">
                        {mode.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              <div className="relative flex-1 md:flex-none w-full md:w-[280px] min-w-0">
                <Search className="absolute left-2.5 top-3 h-4 w-4 text-text-muted" />
                <Input
                  englishMode={englishMode}
                  placeholder={englishMode ? currentPlaceholder : `${currentPlaceholder} (Tamil)`}
                  value={searchValue}
                  onChange={(event) => handleSearchChange(event.target.value)}
                  className="pl-9 h-10 w-full"
                />
              </div>
              <div className="flex items-center gap-1.5 px-2.5 bg-surface border border-border rounded-md h-10 shrink-0 shadow-sm">
                <Label htmlFor={`search-mode-${currentSearchKey}`} className="text-[11px] font-medium whitespace-nowrap cursor-pointer">
                  {englishMode ? "English" : "தமிழ்"}
                </Label>
                <Switch
                  id={`search-mode-${currentSearchKey}`}
                  checked={englishMode}
                  onCheckedChange={setEnglishMode}
                  className="scale-75"
                />
              </div>

              {secondarySearchKey && (
                <div className="relative flex-1 md:flex-none w-full md:w-[280px] min-w-0">
                  <Search className="absolute left-2.5 top-3 h-4 w-4 text-text-muted" />
                  <Input
                    englishMode={englishMode}
                    placeholder={secondarySearchPlaceholder}
                    value={(table.getColumn(secondarySearchKey)?.getFilterValue() as string) ?? ""}
                    onChange={(event) => table.getColumn(secondarySearchKey)?.setFilterValue(event.target.value || undefined)}
                    className="pl-9 h-10 w-full"
                  />
                </div>
              )}
            </div>
          ) : <div />}
          {toolbar && (
            <div className="flex-1 flex flex-wrap items-center justify-end gap-2 w-full">
              {toolbar}
            </div>
          )}
        </div>
      )}
      <div className="rounded-md border bg-surface">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  return (
                    <TableHead key={header.id} className={`${densityClass} ${header.column.columnDef.meta?.className || ""}`}>
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )}
                    </TableHead>
                  )
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && "selected"}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id} className={`${densityClass} ${cell.column.columnDef.meta?.className || ""}`}>
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext()
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-48 text-center"
                >
                  <div className="flex flex-col items-center justify-center space-y-3">
                    <div className="bg-primary/10 p-3 rounded-full">
                      <Inbox className="w-6 h-6 text-primary" />
                    </div>
                    <p className="text-text-secondary font-medium">No records found</p>
                    <p className="text-sm text-text-muted">There is no data to display for this view.</p>
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <div className="flex items-center justify-between px-2">
        <div className="flex-1 text-sm text-text-muted">
          {table.getFilteredSelectedRowModel().rows.length} of{" "}
          {table.getFilteredRowModel().rows.length} row(s) selected.
        </div>
        <div className="flex items-center space-x-2 text-text-primary">
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  )
}
