import { LogOut, Moon, Sun, Monitor, UserRound } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Theme, useTheme } from "@/components/theme-provider";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export const Avatar = ({ className }: { className?: string }) => {
  const { user } = useAuth();
  const initial = user?.name?.[0]?.toUpperCase() || "A";
  return user?.picture ? (
    <img
      src={user.picture}
      alt=""
      referrerPolicy="no-referrer"
      className={cn("h-9 w-9 rounded-full object-cover ring-1 ring-border", className)}
    />
  ) : (
    <div className={cn("grid h-9 w-9 place-items-center rounded-full bg-primary/15 text-sm font-semibold text-primary", className)}>
      {initial}
    </div>
  );
};

export const UserMenu = ({ compact = false }: { compact?: boolean }) => {
  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  if (!user) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "flex w-full items-center gap-3 rounded-xl p-2 text-left outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring",
          compact && "w-auto p-1",
        )}
      >
        <Avatar />
        {!compact && (
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{user.name}</p>
            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
          </div>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" side={compact ? "bottom" : "top"} className="w-60 rounded-xl">
        <DropdownMenuLabel className="font-normal">
          <p className="text-sm font-medium">{user.name}</p>
          <p className="text-xs text-muted-foreground">{user.email}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => navigate("/profile")} className="gap-2">
          <UserRound size={16} /> Profile
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="eyebrow py-1">Theme</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={theme} onValueChange={(value) => setTheme(value as Theme)}>
          <DropdownMenuRadioItem value="light" className="gap-2"><Sun size={15} /> Light</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark" className="gap-2"><Moon size={15} /> Dark</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="system" className="gap-2"><Monitor size={15} /> System</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => { logout(); navigate("/"); }} className="gap-2 text-destructive focus:text-destructive">
          <LogOut size={16} /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
