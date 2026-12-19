import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/layout/Logo";

export const NotFound = () => (
  <div className="bg-glow flex min-h-[100svh] flex-col items-center justify-center gap-4 p-6 text-center">
    <LogoMark className="h-14 w-14" />
    <p className="eyebrow">404</p>
    <h1 className="text-3xl font-semibold tracking-tight">Missed the target</h1>
    <p className="max-w-sm text-muted-foreground">The page you are looking for does not exist or has moved.</p>
    <Button asChild className="mt-2">
      <Link to="/">Back to home</Link>
    </Button>
  </div>
);
