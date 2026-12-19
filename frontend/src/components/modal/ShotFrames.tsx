import { ReactNode } from "react";

interface ShotFramesProps {
  poseCanvasRef: React.RefObject<HTMLCanvasElement>;
  targetCanvasRef: React.RefObject<HTMLCanvasElement>;
  /** Rendered on top of the target frame (e.g. the draggable hit marker). */
  targetOverlay?: ReactNode;
}

const FrameLabel = ({ children }: { children: ReactNode }) => (
  <span className="pointer-events-none absolute left-2 top-2 z-10 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur">
    {children}
  </span>
);

/** Side-by-side posture/target frames captured from the paused videos. */
export const ShotFrames = ({ poseCanvasRef, targetCanvasRef, targetOverlay }: ShotFramesProps) => (
  <div className="grid grid-cols-1 gap-3 xs:grid-cols-2">
    <div className="relative overflow-hidden rounded-xl bg-black">
      <canvas ref={poseCanvasRef} className="aspect-video h-full w-full" />
      <FrameLabel>Posture</FrameLabel>
    </div>
    <div className="relative overflow-hidden rounded-xl bg-black">
      <canvas ref={targetCanvasRef} className="aspect-video h-full w-full" />
      <FrameLabel>Target · drag to place</FrameLabel>
      {targetOverlay}
    </div>
  </div>
);

export const Field = ({ label, children, className }: { label: string; children: ReactNode; className?: string }) => (
  <div className={className}>
    <p className="mb-1.5 text-sm font-medium">{label}</p>
    {children}
  </div>
);
