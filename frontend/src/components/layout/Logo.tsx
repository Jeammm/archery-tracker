import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

export const LogoMark = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 32 32" className={cn("h-8 w-8", className)} aria-hidden>
    <circle cx="16" cy="16" r="15" className="fill-primary/15 stroke-primary/40" strokeWidth="1" />
    <circle cx="16" cy="16" r="10.5" className="fill-none stroke-primary/70" strokeWidth="2" />
    <circle cx="16" cy="16" r="5.5" className="fill-primary" />
    <path d="M27 5 17.2 14.8" className="stroke-foreground" strokeWidth="2" strokeLinecap="round" />
    <path d="M27 5h-4M27 5v4" className="stroke-foreground" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const Logo = ({ to = "/", className }: { to?: string; className?: string }) => (
  <Link to={to} className={cn("flex items-center gap-2.5 font-semibold tracking-tight", className)}>
    <LogoMark />
    <span className="text-[15px]">
      Archery<span className="text-muted-foreground font-normal"> Tracker</span>
    </span>
  </Link>
);
