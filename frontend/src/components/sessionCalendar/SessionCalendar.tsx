import * as React from "react";
import { DayPicker } from "react-day-picker";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { format, getDate } from "date-fns";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { Session } from "@/types/session";

export type SessionCalendarProps = React.ComponentProps<typeof DayPicker> & {
  sessions: Session[];
};

/** Month calendar that marks every day with at least one training session. */
function SessionCalendar({ className, classNames, showOutsideDays = true, sessions, ...props }: SessionCalendarProps) {
  const daysWithData = React.useMemo(() => {
    const days = new Set<string>();
    sessions?.forEach((session) => days.add(format(session.created_at, "yyyy/M/d")));
    return days;
  }, [sessions]);

  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn("p-1", className)}
      classNames={{
        months: "flex flex-col",
        month: "space-y-3 w-full",
        caption: "flex justify-center pt-1 relative items-center",
        caption_label: "text-sm font-semibold",
        nav: "space-x-1 flex items-center",
        nav_button: cn(buttonVariants({ variant: "ghost", size: "icon" }), "h-7 w-7 text-muted-foreground hover:text-foreground"),
        nav_button_previous: "absolute left-0",
        nav_button_next: "absolute right-0",
        table: "w-full border-collapse",
        head_row: "flex justify-between",
        head_cell: "w-9 text-center text-[11px] font-medium uppercase tracking-wider text-muted-foreground",
        row: "flex w-full justify-between mt-1",
        cell: "relative p-0 text-center text-sm focus-within:relative focus-within:z-20",
        day: cn(
          "inline-flex h-9 w-9 items-center justify-center rounded-xl p-0 text-sm font-normal transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-selected:opacity-100",
        ),
        day_selected:
          "!bg-primary !text-primary-foreground font-semibold hover:bg-primary hover:text-primary-foreground focus:bg-primary focus:text-primary-foreground",
        day_today: "ring-1 ring-inset ring-primary/50 font-semibold",
        day_outside: "day-outside text-muted-foreground/40",
        day_disabled: "text-muted-foreground/40 pointer-events-none",
        day_hidden: "invisible",
        ...classNames,
      }}
      components={{
        IconLeft: ({ className, ...props }) => <ChevronLeft className={cn("h-4 w-4", className)} {...props} />,
        IconRight: ({ className, ...props }) => <ChevronRight className={cn("h-4 w-4", className)} {...props} />,
        DayContent: ({ date }) => {
          const hasData = daysWithData.has(format(date, "yyyy/M/d"));
          return (
            <span className="relative flex flex-col items-center leading-none">
              <span>{getDate(date)}</span>
              <span className={cn("mt-1 h-1 w-1 rounded-full", hasData ? "bg-success" : "bg-transparent")} />
            </span>
          );
        },
      }}
      {...props}
    />
  );
}
SessionCalendar.displayName = "SessionCalendar";

export { SessionCalendar };
