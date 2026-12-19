import { RefObject } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Copy, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { ScorerState } from "@/types/session";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";

const STATE: Record<ScorerState, { label: string; tone: string }> = {
  no_face: { label: "Looking for the target face", tone: "bg-chart-2/90 text-white" },
  ready: { label: "Target found", tone: "bg-success/90 text-white" },
  scoring: { label: "Scoring", tone: "bg-destructive text-white" },
  occluded: { label: "Target blocked", tone: "bg-black/70 text-white" },
};

interface TargetPreviewProps {
  joinUrl: string;
  hasTarget: boolean;
  videoRef: RefObject<HTMLVideoElement>;
  previewConnected: boolean;
  scorerState: ScorerState | null;
}

/** The target camera's view, or the QR code that turns a phone into one. */
export const TargetPreview = ({ joinUrl, hasTarget, videoRef, previewConnected, scorerState }: TargetPreviewProps) => {
  const copyJoinLink = async () => {
    await navigator.clipboard.writeText(joinUrl);
    toast({ title: "Link copied", description: "Open it on the phone that films the target." });
  };
  const state = scorerState ? STATE[scorerState] : null;

  return (
    <div className="surface relative aspect-video overflow-hidden bg-black/90">
      <video ref={videoRef} autoPlay playsInline muted className={cn("h-full w-full object-contain", !previewConnected && "invisible")} />

      {!hasTarget && (
        <div className="bg-grid-pattern absolute inset-0 flex flex-col items-center justify-center gap-5 p-6 text-center text-white">
          <div className="rounded-2xl bg-white p-3 shadow-glow">
            <QRCodeSVG value={joinUrl} size={168} />
          </div>
          <div>
            <p className="text-lg font-semibold">Connect your target camera</p>
            <p className="mt-1 text-sm text-white/60">Scan with a phone, mount it near the target and point it at the face.</p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={copyJoinLink}>
              <Copy size={14} /> Copy link
            </Button>
            <Button size="sm" variant="secondary" onClick={() => window.open(joinUrl, "target-camera", "width=900,height=520")}>
              <ExternalLink size={14} /> Open here
            </Button>
          </div>
        </div>
      )}

      {hasTarget && !previewConnected && (
        <p className="absolute inset-0 grid place-items-center text-sm text-white/60">Connecting the preview…</p>
      )}

      <div className="absolute left-3 top-3 flex gap-2">
        <span className="rounded-full bg-black/60 px-3 py-1 text-xs font-medium text-white backdrop-blur">
          {hasTarget ? "Target camera live" : "Waiting for target camera"}
        </span>
        {state && <span className={cn("rounded-full px-3 py-1 text-xs font-medium backdrop-blur", state.tone)}>{state.label}</span>}
      </div>
    </div>
  );
};
