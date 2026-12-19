import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  Camera,
  Crosshair,
  Hand,
  ListChecks,
  PencilRuler,
  PersonStanding,
  QrCode,
  Sparkles,
  Target,
  Video,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/layout/Logo";
import { useAuth } from "@/context/AuthContext";

import KU from "@/assets/ku-logo.png";
import OpenCV from "@/assets/opencv-logo.png";
import TargetScoring from "@/assets/scoring_banner.png";
import PostureTracking from "@/assets/posture_banner.png";
import PostureTrackingDark from "@/assets/posture_banner_inverse.png";
import Stat from "@/assets/stat_banner.png";
import StatLight from "@/assets/stat_banner_light.png";

const STEPS = [
  {
    icon: QrCode,
    title: "Set up two cameras",
    description:
      "Your laptop or tablet films your posture. Scan the QR code with your phone and point it at the target — no extra hardware.",
  },
  {
    icon: Hand,
    title: "Record rounds hands-free",
    description:
      "Raise your right hand to start a round and your left hand to stop it. Keep shooting; every round uploads in the background.",
  },
  {
    icon: Sparkles,
    title: "Get scores and form feedback",
    description:
      "Each arrow is detected and scored automatically, and your joint angles are measured at the moment of release.",
  },
];

const FEATURES = [
  {
    icon: ListChecks,
    title: "Shot-by-shot timeline",
    description: "Every arrow with its score, time-to-shoot, posture snapshot and target image.",
  },
  {
    icon: Video,
    title: "Synced video replay",
    description: "Posture and target videos play side by side. Jump straight to any shot.",
  },
  {
    icon: BarChart3,
    title: "Progress dashboard",
    description: "Week-over-week practice time, rounds and scores, plus a training calendar.",
  },
  {
    icon: PencilRuler,
    title: "Manual corrections",
    description: "Missed a detection? Add, move or remove shots directly on the frame.",
  },
  {
    icon: Crosshair,
    title: "Custom target faces",
    description: "Upload your own target and mark the bullseye and rings for accurate scoring.",
  },
  {
    icon: Camera,
    title: "Any camera you own",
    description: "Runs in the browser. A phone and a laptop are all you need.",
  },
];

const scrollToHowItWorks = () =>
  document.getElementById("how-it-works")?.scrollIntoView({ behavior: "smooth", block: "start" });

export const Home = () => {
  const { user } = useAuth();
  const startHref = user ? "/dashboard" : "/login";

  return (
    <div className="relative min-h-screen overflow-x-hidden pt-16">
      {/* Hero */}
      <section className="bg-glow relative">
        <div
          aria-hidden
          className="bg-grid-pattern pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]"
        />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 pb-20 pt-14 md:px-8 md:pt-20 lg:grid-cols-[1.05fr_1fr] lg:pb-28">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-card/60 px-3 py-1 text-xs font-medium text-muted-foreground backdrop-blur">
              <Target size={14} className="text-primary" />
              Computer-vision coaching for archers
            </span>
            <h1 className="mt-6 text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
              Every arrow,
              <br />
              <span className="text-gradient">scored and analyzed.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base text-muted-foreground md:text-lg">
              Point one camera at yourself and your phone at the target. Archery Tracker records each round, scores every
              shot and measures your form, so you can see exactly what changed between a 7 and a 10.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg" className="h-12">
                <Link to={startHref}>
                  Start training <ArrowRight size={18} />
                </Link>
              </Button>
              <Button size="lg" variant="outline" className="h-12" onClick={scrollToHowItWorks}>
                How it works
              </Button>
            </div>
            <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-muted-foreground">
              <span className="flex items-center gap-2">
                <Crosshair size={16} className="text-primary" /> Automatic scoring
              </span>
              <span className="flex items-center gap-2">
                <PersonStanding size={16} className="text-primary" /> Posture analysis
              </span>
              <span className="flex items-center gap-2">
                <Video size={16} className="text-primary" /> Video replay
              </span>
            </div>
          </div>

          {/* Product preview */}
          <div className="relative">
            <div className="absolute -inset-6 -z-10 rounded-[2rem] bg-primary/10 blur-3xl" aria-hidden />
            <div className="surface overflow-hidden p-2 shadow-2xl">
              <div className="flex items-center gap-1.5 px-2 pb-2 pt-1">
                <span className="h-2.5 w-2.5 rounded-full bg-muted-foreground/30" />
                <span className="h-2.5 w-2.5 rounded-full bg-muted-foreground/30" />
                <span className="h-2.5 w-2.5 rounded-full bg-muted-foreground/30" />
              </div>
              <img src={Stat} alt="Training dashboard preview" className="hidden aspect-[16/10] w-full rounded-xl object-cover object-left-top dark:block" />
              <img src={StatLight} alt="Training dashboard preview" className="aspect-[16/10] w-full rounded-xl object-cover object-left-top dark:hidden" />
            </div>
            <div className="surface absolute -bottom-6 left-4 hidden items-center gap-3 px-4 py-3 shadow-lg sm:flex">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-success/15 text-success">
                <Target size={18} />
              </span>
              <div>
                <p className="text-lg font-semibold leading-none tabular-nums">10</p>
                <p className="mt-1 text-[11px] uppercase tracking-wider text-muted-foreground">Last shot</p>
              </div>
            </div>
            <div className="surface absolute -right-2 -top-5 hidden items-center gap-3 px-4 py-3 shadow-lg sm:flex">
              <div>
                <p className="text-lg font-semibold leading-none tabular-nums">87%</p>
                <p className="mt-1 text-[11px] uppercase tracking-wider text-muted-foreground">Accuracy</p>
              </div>
              <span className="rounded-full bg-success/15 px-2 py-0.5 text-xs font-medium text-success">+6%</span>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="scroll-mt-20 border-t border-border/60">
        <div className="mx-auto max-w-7xl px-4 py-20 md:px-8 md:py-24">
          <div className="max-w-2xl">
            <p className="eyebrow">How it works</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight md:text-4xl">From the shooting line to insights in three steps</h2>
          </div>
          <ol className="mt-12 grid gap-6 md:grid-cols-3">
            {STEPS.map(({ icon: Icon, title, description }, index) => (
              <li key={title} className="surface relative p-6">
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20">
                    <Icon size={20} />
                  </span>
                  <span className="text-4xl font-semibold tabular-nums text-muted-foreground/25">0{index + 1}</span>
                </div>
                <h3 className="mt-5 text-lg font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Features */}
      <section className="border-t border-border/60 bg-card/30">
        <div className="mx-auto max-w-7xl px-4 py-20 md:px-8 md:py-24">
          <div className="max-w-2xl">
            <p className="eyebrow">Features</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight md:text-4xl">Everything a coach would notice</h2>
            <p className="mt-3 text-muted-foreground">
              Built on OpenCV and pose estimation, tuned for recurve and compound target archery.
            </p>
          </div>

          <div className="mt-12 grid gap-6 lg:grid-cols-2">
            <div className="surface overflow-hidden">
              <div className="aspect-[16/9] overflow-hidden border-b border-border/60 bg-black">
                <img src={TargetScoring} alt="Automatic target scoring" className="h-full w-full object-cover" />
              </div>
              <div className="p-6">
                <h3 className="flex items-center gap-2 text-lg font-semibold">
                  <Crosshair size={18} className="text-primary" /> Automatic target scoring
                </h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  The target camera spots each new arrow, locates it relative to the bullseye and assigns the ring score.
                </p>
              </div>
            </div>
            <div className="surface overflow-hidden">
              <div className="aspect-[16/9] overflow-hidden border-b border-border/60 bg-card">
                <img src={PostureTracking} alt="Posture tracking" className="h-full w-full object-contain dark:hidden" />
                <img src={PostureTrackingDark} alt="Posture tracking" className="hidden h-full w-full object-contain dark:block" />
              </div>
              <div className="p-6">
                <h3 className="flex items-center gap-2 text-lg font-semibold">
                  <PersonStanding size={18} className="text-primary" /> Posture analysis
                </h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  Spine, shoulder, elbow, wrist, hip and knee angles are captured at every release so you can keep your form
                  consistent.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, description }) => (
              <div key={title} className="surface p-6 transition-colors hover:border-primary/40">
                <Icon size={20} className="text-primary" />
                <h3 className="mt-4 font-semibold">{title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t border-border/60">
        <div className="mx-auto max-w-7xl px-4 py-20 md:px-8">
          <div className="surface bg-glow relative overflow-hidden px-6 py-12 text-center md:px-12 md:py-16">
            <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">Ready to step up to the line?</h2>
            <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
              Sign in with Google, set up your cameras and record your first round in a couple of minutes.
            </p>
            <Button asChild size="lg" className="mt-8 h-12">
              <Link to={startHref}>
                Start training <ArrowRight size={18} />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border/60">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 md:flex-row md:items-center md:justify-between md:px-8">
          <div>
            <Logo />
            <p className="mt-2 text-sm text-muted-foreground">© {new Date().getFullYear()} Archery Tracker</p>
          </div>
          <div className="flex items-center gap-5 text-xs text-muted-foreground">
            <span className="flex items-center gap-2">
              <img src={OpenCV} alt="" className="h-7 w-7 object-contain opacity-80" /> Built with OpenCV
            </span>
            <span className="flex items-center gap-2">
              <img src={KU} alt="" className="h-7 w-7 object-contain opacity-80" /> Kasetsart University
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
};
