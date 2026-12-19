/** MediaRecorder helpers shared by the pose and target cameras. */

const CANDIDATE_TYPES = [
  "video/webm;codecs=vp9",
  "video/webm;codecs=vp8",
  "video/webm",
  "video/mp4", // Safari / iOS
];

export const pickRecorderMimeType = () =>
  CANDIDATE_TYPES.find((type) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(type)) || "";

/**
 * Start recording a stream. The bitrate is capped so a few minutes of video stays
 * under the 100 MB request limit of the Cloudflare tunnel in front of storage.
 */
export const startRecorder = (
  stream: MediaStream,
  videoBitsPerSecond: number,
  onStart: (timestamp: number) => void,
  onStop: (blob: Blob) => void,
) => {
  const mimeType = pickRecorderMimeType();
  const recorder = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), videoBitsPerSecond });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (event) => event.data.size > 0 && chunks.push(event.data);
  recorder.onstart = () => onStart(Date.now());
  recorder.onstop = () => onStop(new Blob(chunks, { type: recorder.mimeType || "video/webm" }));
  recorder.start(1000);
  return recorder;
};

export const stopStream = (stream: MediaStream | null | undefined) =>
  stream?.getTracks().forEach((track) => track.readyState === "live" && track.stop());
