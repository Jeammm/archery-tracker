import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import { api, apiErrorMessage } from "@/services/api";
import { Round, Session } from "@/types/session";
import { isRoundSettled } from "@/utils/roundStatus";
import { Loader } from "@/components/ui/loader";
import { Button } from "@/components/ui/button";
import { ParticipantsList } from "@/components/participants/ParticipantsList";
import { SessionInitiateHeader } from "@/components/canvas/SessionInitiateHeader";
import { SessionInitiateVideoStream } from "@/components/canvas/SessionInitiateVideoStream";
import { RoundDetailsTable } from "@/components/rounds/RoundDetailsTable";
import { toast } from "@/hooks/use-toast";
import { RoundTutorialModal } from "./RoundTutorialModal";

const POLL_MS = 4000;

export const SessionInitiate = () => {
  const navigate = useNavigate();
  const { sessionId } = useParams();

  const [session, setSession] = useState<Session | null>(null);
  const [recording, setRecording] = useState(false);
  const [roundData, setRoundData] = useState<Round | null>(null);
  const [isCameraConnected, setIsCameraConnected] = useState(false);
  const [isTutorialOpen, setIsTutorialOpen] = useState(false);
  const [participantDevices, setParticipantDevices] = useState<{ users: Record<string, string> }>({ users: {} });
  const [targetUploadProgress, setTargetUploadProgress] = useState<Record<string, number>>({});
  const [poseUploadProgress, setPoseUploadProgress] = useState<Record<string, number>>({});

  const fetchSessionData = useCallback(async () => {
    if (!sessionId) return;
    try {
      const { data } = await api.get<Session>(`/sessions/${sessionId}`);
      setSession(data);
    } catch (error) {
      toast({ title: "Could not load session", description: apiErrorMessage(error), variant: "destructive" });
    }
  }, [sessionId]);

  useEffect(() => {
    fetchSessionData();
  }, [fetchSessionData]);

  // Keep round statuses fresh while anything is uploading or being analyzed.
  const hasPendingRounds = Boolean(session?.round_result.some((round) => !isRoundSettled(round)));
  useEffect(() => {
    if (!hasPendingRounds && !recording) return;
    const interval = setInterval(fetchSessionData, POLL_MS);
    return () => clearInterval(interval);
  }, [hasPendingRounds, recording, fetchSessionData]);

  // Pick up the round the server just created.
  useEffect(() => {
    if (roundData) fetchSessionData();
  }, [roundData, fetchSessionData]);

  const onClickEndSession = async (roundExist: boolean) => {
    try {
      await api.post(`/end-sessions/${sessionId}`);
      navigate(roundExist ? `/sessions/${sessionId}` : "/dashboard");
    } catch (error) {
      toast({ title: "Could not end session", description: apiErrorMessage(error), variant: "destructive" });
    }
  };

  if (!session) return <Loader />;

  if (session.session_status === "ENDED") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <CheckCircle2 size={40} className="text-success" />
        <h2 className="page-title">This session has ended</h2>
        <p className="text-muted-foreground">Start a new one, or review how this one went.</p>
        <div className="flex gap-2">
          <Button asChild><Link to="/trainingSession">New session</Link></Button>
          <Button asChild variant="outline"><Link to={`/sessions/${sessionId}`}>View results</Link></Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-6">
      <RoundTutorialModal isTutorialManualOpen={isTutorialOpen} setIsTutorialManualOpen={setIsTutorialOpen} />
      <SessionInitiateHeader
        session={session}
        hasRounds={session.round_result.length > 0 || recording}
        onClickEndSession={onClickEndSession}
        setIsTutorialManualOpen={setIsTutorialOpen}
      />

      <div className="grid flex-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <SessionInitiateVideoStream
            session={session}
            recording={recording}
            setRecording={setRecording}
            roundData={roundData}
            setRoundData={setRoundData}
            isCameraConnected={isCameraConnected}
            setIsCameraConnected={setIsCameraConnected}
            setParticipantDevices={setParticipantDevices}
            setTargetUploadProgress={setTargetUploadProgress}
            setPoseUploadProgress={setPoseUploadProgress}
            onRoundUploaded={fetchSessionData}
          />
          <ParticipantsList participantDevices={participantDevices} />
        </div>
        <RoundDetailsTable
          session={session}
          roundData={roundData}
          recording={recording}
          isCameraConnected={isCameraConnected}
          targetUploadProgress={targetUploadProgress}
          poseUploadProgress={poseUploadProgress}
          className="xl:max-h-[calc(100vh-10rem)]"
        />
      </div>
    </div>
  );
};
