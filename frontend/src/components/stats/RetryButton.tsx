import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { RefreshCw, TriangleAlert } from "lucide-react";
import { api, apiErrorMessage } from "@/services/api";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { Round } from "@/types/session";
import { Button } from "../ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "../ui/accordion";

interface SessionDataProps {
  round: Round;
  className?: string;
  containerClassName?: string;
  refreshAfterRetry?: boolean;
  fetchSessionsData?: () => Promise<void>;
}

export const RetryButton = (props: SessionDataProps) => {
  const navigate = useNavigate();
  const { round, className, refreshAfterRetry, fetchSessionsData } = props;
  const [isRetrying, setIsRetrying] = useState(false);

  const onClickRetryProcess = async (event: React.MouseEvent<HTMLElement>) => {
    event.stopPropagation();
    setIsRetrying(true);
    try {
      await api.post(`/rounds/${round._id}/process`, {});
      toast({ title: "Re-processing started", description: "This round will update automatically when it's done.", variant: "success" });
      refreshAfterRetry && navigate(0);
      fetchSessionsData && fetchSessionsData();
    } catch (error) {
      toast({ title: "Couldn't restart processing", description: apiErrorMessage(error), variant: "destructive" });
    } finally {
      setIsRetrying(false);
    }
  };

  return (
    <Button onClick={onClickRetryProcess} className={cn("shrink-0", className)} variant="outline" size="sm" disabled={isRetrying}>
      <RefreshCw size={14} className={cn(isRetrying && "animate-spin")} />
      {isRetrying ? "Retrying…" : "Retry"}
    </Button>
  );
};

export const ProcessingFailed = (props: SessionDataProps) => {
  const { round, containerClassName } = props;
  const errors = [
    { label: "Posture", message: round.pose_error_message },
    { label: "Target", message: round.target_error_message },
    { label: "Capture", message: round.capture_error_message },
  ].filter((e) => e.message);

  return (
    <div className={cn("surface relative mt-4 overflow-hidden border-destructive/30 p-4 md:p-5", containerClassName)}>
      <span className="absolute inset-y-0 left-0 w-1 bg-destructive" aria-hidden />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-destructive/15 text-destructive">
            <TriangleAlert size={18} />
          </span>
          <div>
            <p className="font-medium">We couldn't analyze this round</p>
            <p className="text-sm text-muted-foreground">Something went wrong while processing the videos. You can try again.</p>
          </div>
        </div>
        <RetryButton {...props} />
      </div>
      {errors.length > 0 && (
        <Accordion type="single" collapsible className="mt-2">
          <AccordionItem value="errorMessage" className="border-b-0">
            <AccordionTrigger className="py-2 text-sm text-muted-foreground hover:no-underline">Error details</AccordionTrigger>
            <AccordionContent>
              <div className="space-y-1 rounded-xl bg-muted/60 p-3 font-mono text-xs">
                {errors.map(({ label, message }) => (
                  <p key={label} className="break-words">
                    <span className="text-muted-foreground">{label}:</span> {message}
                  </p>
                ))}
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      )}
    </div>
  );
};
