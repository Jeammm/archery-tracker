import React, { ReactNode, useMemo } from "react";
import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  SortingState,
  useReactTable,
} from "@tanstack/react-table";
import { get } from "lodash";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { Skeleton } from "../ui/skeleton";
import { DataTablePagination } from "./datatable-pagination";

/** Optional per-column classes, e.g. `{ className: "hidden md:table-cell" }` to hide a column on small screens. */
export interface DataTableColumnMeta {
  className?: string;
}

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  loading?: boolean;
  emptyState?: ReactNode;
  itemLabel?: string;
}

const metaClass = (meta: unknown) => (meta as DataTableColumnMeta | undefined)?.className;

export function DataTable<TData, TValue>({ columns, data, loading, emptyState, itemLabel }: DataTableProps<TData, TValue>) {
  const [sorting, setSorting] = React.useState<SortingState>([]);

  const tableData = useMemo(() => (loading ? Array(8).fill({}) : data), [loading, data]);

  const columnsMemo = useMemo(
    () =>
      loading
        ? columns.map((column) => ({
            ...column,
            cell: () => (
              <div className="space-y-1.5 py-1">
                <Skeleton className="h-4 w-[70%] max-w-[140px] bg-muted" />
                <Skeleton className="h-3 w-[45%] max-w-[80px] bg-muted" />
              </div>
            ),
          }))
        : columns,
    [loading, columns],
  );

  const table = useReactTable({
    data: tableData,
    columns: columnsMemo,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    onSortingChange: setSorting,
    getSortedRowModel: getSortedRowModel(),
    state: { sorting },
  });

  const rows = table.getRowModel().rows;

  return (
    <div className="surface overflow-hidden">
      <Table>
        <TableHeader className="bg-muted/40">
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id} className="border-border/60 hover:bg-transparent">
              {headerGroup.headers.map((header) => (
                <TableHead
                  key={header.id}
                  className={cn(
                    "h-10 whitespace-nowrap px-4 text-xs font-medium uppercase tracking-wider text-muted-foreground",
                    metaClass(header.column.columnDef.meta),
                  )}
                >
                  {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody className="border-y-0">
          {rows.length ? (
            rows.map((row) => (
              <TableRow
                key={row.id}
                data-state={row.getIsSelected() && "selected"}
                className={cn("group border-border/50", !loading && "cursor-pointer hover:bg-accent/50")}
                onClick={(e) => {
                  if (loading) return;
                  e.preventDefault();
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  const actions = get(row?.original, "actions", {}) as Record<string, any>;
                  actions?.onClick?.(get(row?.original, "_id", ""));
                  actions?.onNavigate?.(get(row?.original, "_id", ""));
                }}
              >
                {row.getVisibleCells().map((cell) => (
                  <TableCell key={cell.id} className={cn("px-4 py-3", metaClass(cell.column.columnDef.meta))}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </TableCell>
                ))}
              </TableRow>
            ))
          ) : (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={columns.length} className="p-0">
                {emptyState ?? <p className="py-12 text-center text-sm text-muted-foreground">No results.</p>}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
      {!loading && data.length > 0 && (
        <div className="border-t border-border/60 px-4 py-3">
          <DataTablePagination table={table} itemLabel={itemLabel} />
        </div>
      )}
    </div>
  );
}
