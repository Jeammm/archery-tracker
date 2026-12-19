import { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { LayoutDashboard, History, UserRound, Menu, Crosshair } from "lucide-react";
import { Sheet, SheetContent } from "./ui/sheet";
import { Button } from "./ui/button";
import { Logo } from "./layout/Logo";
import { UserMenu } from "./layout/UserMenu";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/sessions", label: "Sessions", icon: History },
  { to: "/profile", label: "Profile", icon: UserRound },
];

const Navigation = () => (
  <nav className="flex flex-col gap-1">
    <NavLink
      to="/trainingSession"
      className={({ isActive }) =>
        cn(
          "mb-4 flex items-center justify-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-all hover:shadow-glow",
          isActive && "shadow-glow",
        )
      }
    >
      <Crosshair size={18} /> Start training
    </NavLink>
    {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
      <NavLink
        key={to}
        to={to}
        className={({ isActive }) =>
          cn(
            "flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
            isActive && "bg-accent font-medium text-foreground",
          )
        }
      >
        <Icon size={18} /> {label}
      </NavLink>
    ))}
  </nav>
);

export const PageLayout = ({ children }: { children?: React.ReactElement }) => {
  const location = useLocation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => setIsMenuOpen(false), [location.pathname]);

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-border/60 bg-card/40 p-4 backdrop-blur-xl lg:flex">
        <Logo to="/dashboard" className="mb-8 px-2 pt-1" />
        <Navigation />
        <div className="mt-auto">
          <UserMenu />
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-40 flex h-14 items-center gap-2 border-b border-border/60 bg-background/80 px-3 backdrop-blur-xl lg:hidden">
        <Button variant="ghost" size="icon" onClick={() => setIsMenuOpen(true)} aria-label="Open menu">
          <Menu size={20} />
        </Button>
        <Logo to="/dashboard" />
        <div className="ml-auto">
          <UserMenu compact />
        </div>
      </header>
      <Sheet open={isMenuOpen} onOpenChange={setIsMenuOpen}>
        <SheetContent side="left" className="w-72 p-4" disableDefaultClose>
          <Logo to="/dashboard" className="mb-8 px-2 pt-1" />
          <Navigation />
        </SheetContent>
      </Sheet>

      <main className="lg:pl-64">
        <div className="mx-auto flex min-h-[calc(100vh-3.5rem)] w-full max-w-7xl flex-col px-4 py-6 md:px-8 md:py-8 lg:min-h-screen">
          {children}
        </div>
      </main>
    </div>
  );
};
