import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Crosshair } from "lucide-react";
import { api, apiErrorMessage } from "@/services/api";
import { toast } from "@/hooks/use-toast";
import { useFaces } from "@/hooks/useFaces";
import { cn } from "@/lib/utils";
import { Face, Session } from "@/types/session";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/common/PageHeader";
import { FaceDiagram } from "@/components/target/FaceDiagram";

const FACE_KEY = "lastFace";
const ARROW_KEY = "arrowDiameterMm";
const DEFAULT_ARROW_MM = 5.5;

/** Start a session: pick the face you shoot at. No photos or calibration needed. */
export const FaceSelect = () => {
  const navigate = useNavigate();
  const { faces, error } = useFaces();
  const [selected, setSelected] = useState<string>(() => localStorage.getItem(FACE_KEY) || "wa_122");
  const [arrowMm, setArrowMm] = useState<string>(() => localStorage.getItem(ARROW_KEY) || String(DEFAULT_ARROW_MM));
  const [isStarting, setIsStarting] = useState(false);

  const arrowValue = Number(arrowMm);
  const arrowValid = Number.isFinite(arrowValue) && arrowValue >= 3 && arrowValue <= 10;

  const start = async () => {
    if (isStarting || !arrowValid) return;
    setIsStarting(true);
    try {
      const { data } = await api.post<Session>("/sessions", { face: selected, arrow_diameter_mm: arrowValue });
      localStorage.setItem(FACE_KEY, selected);
      localStorage.setItem(ARROW_KEY, String(arrowValue));
      navigate(`/trainingSession/live/${data._id}`);
    } catch (err) {
      toast({ title: "Couldn't start the session", description: apiErrorMessage(err), variant: "destructive" });
      setIsStarting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 pb-28">
      <PageHeader
        eyebrow="New session"
        title="Choose your target face"
        description="The scorer finds the face's coloured rings by itself and scores every arrow as it lands."
      />

      {error ? (
        <p className="text-sm text-destructive">Couldn't load the target faces: {apiErrorMessage(error)}</p>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {!faces
            ? [...Array(5)].map((_, i) => <Skeleton key={i} className="aspect-[3/4] rounded-2xl bg-muted" />)
            : faces.map((face) => (
                <FaceCard key={face.id} face={face} selected={face.id === selected} onSelect={() => setSelected(face.id)} />
              ))}
        </div>
      )}

      <div className="surface flex max-w-md flex-col gap-2 p-4">
        <label htmlFor="arrow-mm" className="text-sm font-medium">
          Arrow shaft diameter (mm)
        </label>
        <Input
          id="arrow-mm"
          inputMode="decimal"
          value={arrowMm}
          onChange={(e) => setArrowMm(e.target.value)}
          className={cn("h-10 w-32 rounded-xl tabular-nums", !arrowValid && "border-destructive")}
        />
        <p className="text-xs text-muted-foreground">
          Used for line cutters: an arrow touching a line scores the higher ring. Most target arrows are 5–6 mm.
        </p>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 px-4 pb-4 lg:left-64 md:px-8">
        <div className="surface mx-auto flex max-w-3xl items-center gap-3 bg-card/90 p-2 pl-4 shadow-2xl">
          <div className="min-w-0 flex-1">
            <p className="eyebrow">Target face</p>
            <p className="truncate font-medium">{faces?.find((f) => f.id === selected)?.name ?? "…"}</p>
          </div>
          <Button size="lg" className="shrink-0 px-5" disabled={isStarting || !faces || !arrowValid} onClick={start}>
            <Crosshair size={18} /> {isStarting ? "Starting…" : "Start session"}
          </Button>
        </div>
      </div>
    </div>
  );
};

const FaceCard = ({ face, selected, onSelect }: { face: Face; selected: boolean; onSelect: () => void }) => (
  <button
    type="button"
    aria-pressed={selected}
    onClick={onSelect}
    className={cn(
      "surface relative flex flex-col items-center gap-3 p-4 text-left outline-none transition-all hover:-translate-y-0.5 hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-ring",
      selected && "border-primary shadow-glow hover:border-primary",
    )}
  >
    <span
      className={cn(
        "absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full border-2 border-border",
        selected && "border-primary bg-primary text-primary-foreground",
      )}
    >
      {selected && <Check size={14} strokeWidth={3} />}
    </span>
    <FaceDiagram face={face} shots={[]} arrowDiameterMm={0} className="w-4/5" />
    <span className="w-full">
      <span className="block font-semibold">{face.name}</span>
      <span className="text-xs text-muted-foreground">
        {face.diameter_cm} cm · {11 - face.lowest_ring} rings
      </span>
    </span>
  </button>
);
