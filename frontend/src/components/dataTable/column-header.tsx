import { Column } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface DataTableColumnHeaderProps<TData, TValue> extends React.HTMLAttributes<HTMLDivElement> {
  column: Column<TData, TValue>;
  title: string;
}

/** Sortable header: click cycles ascending → descending → off. */
export function DataTableColumnHeader<TData, TValue>({ column, title, className }: DataTableColumnHeaderProps<TData, TValue>) {
  if (!column.getCanSort()) {
    return <div className={cn(className)}>{title}</div>;
  }

  const sorted = column.getIsSorted();
  const Icon = sorted === "desc" ? ArrowDown : sorted === "asc" ? ArrowUp : ArrowUpDown;

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        if (sorted === "desc") column.clearSorting();
        else column.toggleSorting(sorted === "asc");
      }}
      className={cn(
        "-ml-2 inline-flex items-center gap-1.5 rounded-full px-2 py-1 uppercase tracking-wider transition-colors hover:bg-accent hover:text-foreground",
        sorted && "text-foreground",
        className,
      )}
    >
      {title}
      <Icon size={13} className={cn(!sorted && "opacity-50")} />
    </button>
  );
}
