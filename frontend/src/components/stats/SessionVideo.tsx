import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Loader } from "@/components/ui/loader";
import { formatSecondsToMMSS } from "@/utils/dateTime";
import { formatTTS } from "@/utils/formatScore";
import { Hit, Session } from "@/types/session";
import { FPS } from "@/types/constant";
import { cn } from "@/lib/utils";
import { ProcessingFailed } from "./RetryButton";
import { AddMissingShotModal } from "../modal/AddMissingShotModal";
import { EditShotModal } from "../modal/EditShotModal";
import { DeleteShotModal } from "../modal/DeleteShotModal";
import { SmallHitPreview } from "../canvas/SmallHitPreview";

interface SessionVideoProps {
  sessionData: Session;
  selectedRound: number;
  fetchSessionData: () => void;
}

const ProcessingTile = ({ label }: { label: string }) => (
  <div className="relative h-full w-full">
    <Skeleton className="h-full w-full rounded-none" />
    <Loader containerClassName="absolute inset-0">
      <span className="text-sm text-muted-foreground">{label}</span>
    </Loader>
  </div>
);

export const SessionVideo = ({ sessionData, selectedRound, fetchSessionData }: SessionVideoProps) => {
  const round = sessionData.round_result[selectedRound];
  const { target_video_url, pose_video_url, score, target_status, pose_status, _id: roundId } = round;

  // The target video is the master clock; the pose video follows it.
  const targetRef = useRef<HTMLVideoElement>(null);
  const poseRef = useRef<HTMLVideoElement>(null);
  const itemRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [currentShot, setCurrentShot] = useState(0);

  const poseCanvasEditModal = useRef<HTMLCanvasElement>(null);
  const targetCanvasEditModal = useRef<HTMLCanvasElement>(null);
  const poseCanvasAddModal = useRef<HTMLCanvasElement>(null);
  const targetCanvasAddModal = useRef<HTMLCanvasElement>(null);

  const [editableShot, setEditableShot] = useState<Hit | null>(null);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const isVideoReady = target_status === "SUCCESS" && pose_status === "SUCCESS" && Boolean(target_video_url && pose_video_url);

  const updateCurrentShot = useCallback(
    (time: number) => {
      const frame = Math.floor(time * FPS);
      const shot = score?.find((s, i) => s.frame <= frame && (!score[i + 1] || score[i + 1].frame > frame));
      setCurrentShot(shot ? Number(shot.id) : 0);
    },
    [score],
  );

  // Smooth time/shot tracking while playing.
  useEffect(() => {
    if (!isPlaying) return;
    let frame = 0;
    const tick = () => {
      const t = targetRef.current?.currentTime ?? 0;
      setCurrentTime(t);
      updateCurrentShot(t);
      const pose = poseRef.current;
      if (pose && Math.abs(pose.currentTime - t) > 0.15) pose.currentTime = t; // correct drift
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [isPlaying, updateCurrentShot]);

  useEffect(() => {
    if (currentShot) itemRefs.current[currentShot]?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [currentShot]);

  // Reset when switching rounds.
  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setCurrentShot(0);
  }, [roundId]);

  const seek = (time: number) => {
    const t = Math.max(0, Math.min(time, duration || time));
    if (targetRef.current) targetRef.current.currentTime = t;
    if (poseRef.current) poseRef.current.currentTime = t;
    setCurrentTime(t);
    updateCurrentShot(t);
  };
  const seekToFrame = (frame: number) => seek(frame / FPS);

  const pause = () => {
    targetRef.current?.pause();
    poseRef.current?.pause();
  };
  const play = () => {
    if (targetRef.current?.ended) seek(0);
    void targetRef.current?.play();
    void poseRef.current?.play();
  };
  const togglePlay = () => (isPlaying ? pause() : play());

  const frameOfShot = (id: number) => score?.find((hit) => hit.id === id)?.frame ?? 0;

  const drawOnCanvas = (canvas: React.RefObject<HTMLCanvasElement>, video: HTMLVideoElement | null) => {
    if (!canvas.current || !video) return;
    canvas.current.width = video.videoWidth;
    canvas.current.height = video.videoHeight;
    canvas.current.getContext("2d")?.drawImage(video, 0, 0);
  };
  const captureVideos = () => {
    drawOnCanvas(poseCanvasAddModal, poseRef.current);
    drawOnCanvas(targetCanvasAddModal, targetRef.current);
    drawOnCanvas(poseCanvasEditModal, poseRef.current);
    drawOnCanvas(targetCanvasEditModal, targetRef.current);
  };

  const openEdit = (hit: Hit) => {
    pause();
    setEditableShot(hit);
    seekToFrame(hit.frame);
    setIsEditOpen(true);
  };
  const openDelete = (hit: Hit) => {
    pause();
    setEditableShot(hit);
    setIsDeleteOpen(true);
  };
  const openAdd = () => {
    pause();
    setIsAddOpen(true);
  };

  if (target_status === "FAILURE" || pose_status === "FAILURE") {
    return <ProcessingFailed round={round} fetchSessionsData={async () => fetchSessionData()} />;
  }

  return (
    <div className="mt-4 flex flex-1 flex-col gap-4">
      <DeleteShotModal
        isDeleteShotModalOpen={isDeleteOpen}
        setIsDeleteShotModalOpen={setIsDeleteOpen}
        hit={editableShot}
        roundId={roundId}
        fetchSessionData={fetchSessionData}
      />
      <EditShotModal
        isEditShotModalOpen={isEditOpen}
        setIsEditShotModalOpen={setIsEditOpen}
        captureVideos={captureVideos}
        hit={editableShot}
        roundId={roundId}
        poseCanvasRef={poseCanvasEditModal}
        targetCanvasRef={targetCanvasEditModal}
        fetchSessionData={fetchSessionData}
        currentTime={currentTime}
        seekToFrame={seekToFrame}
      />
      <AddMissingShotModal
        currentTime={currentTime}
        isAddShotModalOpen={isAddOpen}
        setIsAddShotModalOpen={setIsAddOpen}
        captureVideos={captureVideos}
        poseCanvasRef={poseCanvasAddModal}
        targetCanvasRef={targetCanvasAddModal}
        roundId={roundId}
        fetchSessionData={fetchSessionData}
      />

      <div className="surface overflow-hidden">
        <div className="grid cursor-pointer grid-cols-1 bg-black sm:grid-cols-2" onClick={isVideoReady ? togglePlay : undefined}>
          {[
            { ref: poseRef, src: pose_video_url, label: "Posture" },
            { ref: targetRef, src: target_video_url, label: "Target" },
          ].map(({ ref, src, label }) => (
            <div key={label} className="relative aspect-video overflow-hidden">
              {isVideoReady && src ? (
                <video
                  ref={ref}
                  src={src}
                  preload="auto"
                  playsInline
                  muted
                  className="h-full w-full object-contain"
                  onLoadedMetadata={label === "Target" ? (e) => setDuration(e.currentTarget.duration) : undefined}
                  onPlay={label === "Target" ? () => setIsPlaying(true) : undefined}
                  onPause={label === "Target" ? () => setIsPlaying(false) : undefined}
                  onEnded={label === "Target" ? () => setIsPlaying(false) : undefined}
                />
              ) : (
                <ProcessingTile label="Analyzing…" />
              )}
              <span className="absolute left-3 top-3 rounded-full bg-black/60 px-2.5 py-0.5 text-xs font-medium text-white backdrop-blur">
                {label}
              </span>
            </div>
          ))}
        </div>

        {/* Transport */}
        <div className="flex items-center gap-3 border-t border-border/60 p-3">
          <div className="flex items-center gap-1">
            <Button size="icon" variant="ghost" onClick={() => seekToFrame(frameOfShot(currentShot - 1))} disabled={!isVideoReady || currentShot <= 1} aria-label="Previous shot">
              <ChevronLeft size={18} />
            </Button>
            <Button size="icon" onClick={togglePlay} disabled={!isVideoReady} aria-label={isPlaying ? "Pause" : "Play"}>
              {isPlaying ? <Pause size={16} className="fill-current" /> : <Play size={16} className="fill-current" />}
            </Button>
            <Button size="icon" variant="ghost" onClick={() => seekToFrame(frameOfShot(currentShot + 1))} disabled={!isVideoReady || currentShot === score?.length} aria-label="Next shot">
              <ChevronRight size={18} />
            </Button>
          </div>
          <span className="w-24 shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
            {formatSecondsToMMSS(currentTime)} / {formatSecondsToMMSS(duration)}
          </span>
          <Slider value={[currentTime]} max={duration || 1} step={1 / FPS} onValueChange={([t]) => seek(t)} disabled={!isVideoReady} className="flex-1" />
          <Button variant="outline" size="sm" onClick={openAdd} disabled={!isVideoReady} className="hidden md:inline-flex">
            <Plus size={14} /> Add missed shot
          </Button>
        </div>
      </div>

      {/* Shots */}
      <div className="surface flex min-h-[260px] flex-1 flex-col overflow-hidden">
        <div className="flex items-center justify-between border-b border-border/60 px-4 py-3">
          <h2 className="font-semibold">
            Shots <span className="ml-1 text-sm font-normal text-muted-foreground">{score?.length ?? 0}</span>
          </h2>
          <Button variant="outline" size="sm" onClick={openAdd} disabled={!isVideoReady} className="md:hidden">
            <Plus size={14} /> Add
          </Button>
        </div>
        <div className="grid grid-cols-[3rem_4rem_4rem_1fr_4rem_7.5rem] items-center gap-2 border-b border-border/60 px-4 py-2 text-xs uppercase tracking-wider text-muted-foreground">
          <span>#</span>
          <span>Frame</span>
          <span>Score</span>
          <span>Location</span>
          <span>TTS</span>
          <span />
        </div>
        <div className="h-[220px] grow overflow-y-auto">
          {!isVideoReady ? (
            <ProcessingTile label="Analyzing shots…" />
          ) : score?.length ? (
            score.map((hit) => (
              <div
                key={`${hit.id}-${hit.frame}`}
                ref={(el) => (itemRefs.current[hit.id] = el)}
                onClick={() => seekToFrame(hit.frame)}
                className={cn(
                  "grid cursor-pointer grid-cols-[3rem_4rem_4rem_1fr_4rem_7.5rem] items-center gap-2 border-b border-border/40 px-4 py-1.5 text-sm transition-colors hover:bg-accent/60",
                  currentShot === Number(hit.id) && "bg-primary/10 hover:bg-primary/15",
                )}
              >
                <span className="font-medium">{hit.id}</span>
                <span className="tabular-nums text-muted-foreground">{hit.frame}</span>
                <span className="text-base font-semibold tabular-nums">{hit.score}</span>
                <SmallHitPreview point={hit.point} bullseye={hit.bullseye_relation} score={hit.score} />
                <span className="tabular-nums text-muted-foreground">{formatTTS(hit.tts)}</span>
                <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                  <Button onClick={() => seekToFrame(hit.frame)} size="icon" variant="ghost" aria-label="Play from shot">
                    <Play size={15} />
                  </Button>
                  <Button onClick={() => openEdit(hit)} size="icon" variant="ghost" aria-label="Edit shot">
                    <Pencil size={15} />
                  </Button>
                  <Button onClick={() => openDelete(hit)} size="icon" variant="ghost" className="hover:text-destructive" aria-label="Delete shot">
                    <Trash2 size={15} />
                  </Button>
                </div>
              </div>
            ))
          ) : (
            <p className="p-6 text-center text-sm text-muted-foreground">No shots detected. Add any that were missed.</p>
          )}
        </div>
      </div>
    </div>
  );
};
