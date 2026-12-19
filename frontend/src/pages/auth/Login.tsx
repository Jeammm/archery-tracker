import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Activity, Crosshair, ScanLine, ShieldCheck } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/components/theme-provider";
import { renderGoogleButton } from "@/services/googleIdentity";
import { Logo } from "@/components/layout/Logo";
import { Loader } from "@/components/ui/loader";

const FEATURES = [
  { icon: Crosshair, title: "Automatic scoring", text: "Every arrow detected and scored from your target camera." },
  { icon: ScanLine, title: "Form analysis", text: "Pose tracking on each shot: draw, anchor and release." },
  { icon: Activity, title: "Progress over time", text: "Accuracy, time-to-shoot and trends across sessions." },
];

/** Only allow in-app redirects after login. */
const safeNext = (next: string | null) => (next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard");

const Login = () => {
  const { user, loginWithGoogle } = useAuth();
  const { lightOrDark } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const buttonRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const next = safeNext(params.get("next"));
  const tokenExpired = Boolean((location.state as { tokenExpired?: boolean } | null)?.tokenExpired);

  useEffect(() => {
    if (!buttonRef.current) return;
    setError(null);
    renderGoogleButton(
      buttonRef.current,
      async (credential) => {
        setIsSigningIn(true);
        const ok = await loginWithGoogle(credential);
        setIsSigningIn(false);
        if (ok) navigate(next, { replace: true });
      },
      lightOrDark === "dark" ? "dark" : "light",
    ).catch((e: Error) => setError(e.message));
  }, [lightOrDark, loginWithGoogle, navigate, next]);

  if (user) return <Navigate to={next} replace />;

  return (
    <div className="grid min-h-[100svh] lg:grid-cols-2">
      <section className="relative hidden overflow-hidden border-r border-border/60 bg-card/40 p-12 lg:flex lg:flex-col">
        <div className="bg-glow absolute inset-0" />
        <div className="bg-grid-pattern absolute inset-0 [mask-image:radial-gradient(ellipse_at_top_left,black,transparent_70%)]" />
        <Logo className="relative" />
        <div className="relative mt-auto max-w-md">
          <h2 className="text-4xl font-semibold leading-tight tracking-tight">
            Train smarter. <span className="text-gradient">Every arrow counts.</span>
          </h2>
          <ul className="mt-10 space-y-6">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
                  <Icon size={20} />
                </div>
                <div>
                  <p className="font-medium">{title}</p>
                  <p className="text-sm text-muted-foreground">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="bg-glow flex flex-col items-center justify-center p-6 lg:bg-none">
        <Logo className="mb-12 lg:hidden" />
        <div className="surface w-full max-w-sm p-8">
          <h1 className="text-2xl font-semibold tracking-tight">Welcome back</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {tokenExpired ? "Your session expired. Sign in again to continue." : "Sign in with your Google account to continue."}
          </p>

          <div className="mt-8 flex min-h-[44px] justify-center">
            {isSigningIn ? (
              <Loader spinnerSize="md"><span className="text-sm text-muted-foreground">Signing in…</span></Loader>
            ) : (
              <div ref={buttonRef} className="flex w-full justify-center" />
            )}
          </div>
          {error && (
            <p className="mt-4 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-center text-sm text-destructive">
              {error}
            </p>
          )}

          <div className="mt-8 flex items-center gap-2 text-xs text-muted-foreground">
            <ShieldCheck size={14} className="shrink-0" />
            We only read your name, email and profile picture from Google.
          </div>
        </div>
        <Link to="/" className="mt-6 text-sm text-muted-foreground hover:text-foreground">
          ← Back to home
        </Link>
      </section>
    </div>
  );
};

export default Login;
