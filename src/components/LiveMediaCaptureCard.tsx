import React, { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, Loader2, Upload, Video } from 'lucide-react';

interface LiveMediaCaptureCardProps {
  mode?: 'photo' | 'video';
  durationSeconds?: number;
  title: string;
  subtitle: string;
  guideOverlayText: string;
  captured: boolean;
  onCaptureComplete: (
    mediaDataUrl?: string,
    mimeType?: string,
    actualDurationSeconds?: number
  ) => void;
  aiAnalysisNote?: string;
  aiAnalyzing?: boolean;
  badgeColor?: 'amber' | 'rose' | 'indigo' | 'teal';
}

function formatSeconds(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function LiveMediaCaptureCard({
  mode = 'photo',
  durationSeconds = 5,
  title,
  subtitle,
  guideOverlayText,
  captured,
  onCaptureComplete,
  aiAnalysisNote,
  aiAnalyzing = false,
  badgeColor = 'amber',
}: LiveMediaCaptureCardProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordTimerRef = useRef<number | null>(null);
  const elapsedSecondsRef = useRef<number>(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [streamActive, setStreamActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [capturedPreview, setCapturedPreview] = useState<string | null>(null);
  const [capturedPreviewKind, setCapturedPreviewKind] = useState<'image' | 'video'>('image');

  useEffect(() => {
    let activeStream: MediaStream | null = null;
    const startCamera = async () => {
      setCameraError('');
      try {
        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
          const stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'environment' },
            audio: false,
          });
          activeStream = stream;
          streamRef.current = stream;
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
          }
          setStreamActive(true);
        } else {
          setCameraError('Camera unavailable in this browser — use Upload below.');
        }
      } catch {
        setCameraError('Camera permission blocked — allow camera or use Upload below.');
      }
    };

    startCamera();

    return () => {
      if (recordTimerRef.current !== null) {
        window.clearInterval(recordTimerRef.current);
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore stop errors on unmount
        }
      }
      if (activeStream) {
        activeStream.getTracks().forEach((t) => t.stop());
      }
      streamRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!captured) {
      setCapturedPreview(null);
    }
  }, [captured]);

  const captureVideoFrame = (): string | undefined => {
    const video = videoRef.current;
    if (!video || !streamActive || video.videoWidth === 0) {
      return undefined;
    }
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    setCapturedPreview(dataUrl);
    setCapturedPreviewKind('image');
    return dataUrl;
  };

  const startLiveVideoRecording = () => {
    const stream = streamRef.current;
    if (!stream || !streamActive || typeof MediaRecorder === 'undefined') {
      setCameraError('Live video recording unavailable without camera access — use Upload.');
      return;
    }

    const candidateTypes = [
      'video/webm;codecs=vp8',
      'video/webm',
      'video/mp4',
    ];
    const selectedType =
      candidateTypes.find((type) => MediaRecorder.isTypeSupported(type)) || '';
    const bitrate = durationSeconds >= 30 ? 280_000 : 550_000;

    try {
      const chunks: BlobPart[] = [];
      const recorder = selectedType
        ? new MediaRecorder(stream, {
            mimeType: selectedType,
            videoBitsPerSecond: bitrate,
          })
        : new MediaRecorder(stream, { videoBitsPerSecond: bitrate });

      mediaRecorderRef.current = recorder;
      setCapturedPreview(null);
      elapsedSecondsRef.current = 0;
      setRecordingSeconds(0);
      setIsRecording(true);

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunks.push(event.data);
        }
      };

      recorder.onstop = () => {
        if (recordTimerRef.current !== null) {
          window.clearInterval(recordTimerRef.current);
          recordTimerRef.current = null;
        }
        setIsRecording(false);
        const recordedDuration = Math.max(1, elapsedSecondsRef.current || durationSeconds);
        const rawMime = recorder.mimeType || selectedType || 'video/webm';
        const cleanMime = rawMime.split(';')[0].trim().toLowerCase();
        const blob = new Blob(chunks, { type: cleanMime });
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            setCapturedPreview(reader.result);
            setCapturedPreviewKind('video');
            onCaptureComplete(reader.result, cleanMime, recordedDuration);
          }
        };
        reader.readAsDataURL(blob);
      };

      recorder.start(500);

      recordTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((prev) => {
          const next = prev + 1;
          elapsedSecondsRef.current = next;
          if (next >= durationSeconds) {
            if (recordTimerRef.current !== null) {
              window.clearInterval(recordTimerRef.current);
              recordTimerRef.current = null;
            }
            if (recorder.state !== 'inactive') {
              recorder.stop();
            }
            return durationSeconds;
          }
          return next;
        });
      }, 1000);
    } catch {
      setIsRecording(false);
      setCameraError('Could not start video recorder — use Upload to analyse a clip.');
    }
  };

  const handleAction = () => {
    if (mode === 'video') {
      if (isRecording) {
        if (
          mediaRecorderRef.current &&
          mediaRecorderRef.current.state !== 'inactive'
        ) {
          mediaRecorderRef.current.stop();
        }
      } else {
        startLiveVideoRecording();
      }
    } else {
      const frame = captureVideoFrame();
      if (!frame) {
        setCameraError('Camera unavailable — tap Upload to scan a photo from your device.');
        return;
      }
      onCaptureComplete(frame, 'image/jpeg');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const rawMime = (file.type || (mode === 'video' ? 'video/mp4' : 'image/jpeg')).toLowerCase();
    const cleanMime = rawMime.split(';')[0].trim();
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCapturedPreview(reader.result);
        setCapturedPreviewKind(cleanMime.startsWith('video/') ? 'video' : 'image');
        onCaptureComplete(reader.result, cleanMime);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const borderTheme =
    badgeColor === 'rose'
      ? 'border-rose-200 bg-rose-50/50'
      : badgeColor === 'indigo'
        ? 'border-indigo-200 bg-indigo-50/50'
        : badgeColor === 'teal'
          ? 'border-teal-200 bg-teal-50/50'
          : 'border-amber-200 bg-amber-50/50';

  return (
    <div className={`rounded-2xl border p-3 space-y-2.5 ${borderTheme}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2">
          {mode === 'video' ? (
            <Video className="w-4 h-4 text-rose-600 mt-0.5 shrink-0" />
          ) : (
            <Camera className="w-4 h-4 text-amber-700 mt-0.5 shrink-0" />
          )}
          <div>
            <p className="text-xs font-bold text-slate-900">{title}</p>
            <p className="text-[11px] text-slate-600 leading-snug">{subtitle}</p>
          </div>
        </div>
        <span className="text-[10px] font-semibold text-slate-600 whitespace-nowrap shrink-0">
          {mode === 'video' ? `${durationSeconds}s Video AI` : 'Photo AI Scan'}
        </span>
      </div>

      {/* Viewfinder Frame */}
      <div className="relative w-full h-36 rounded-xl bg-slate-950 overflow-hidden flex items-center justify-center border border-slate-700">
        {capturedPreview ? (
          capturedPreviewKind === 'video' ? (
            <video
              src={capturedPreview}
              controls
              playsInline
              muted
              className="w-full h-full object-cover"
            />
          ) : (
            <img
              src={capturedPreview}
              alt={title}
              className="w-full h-full object-cover"
            />
          )
        ) : (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`w-full h-full object-cover ${streamActive && !cameraError ? 'opacity-90' : 'hidden'}`}
          />
        )}

        {cameraError && !capturedPreview && (
          <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex flex-col items-center justify-center p-3 text-center">
            <div className="w-32 h-12 border border-dashed border-emerald-400/80 rounded-lg flex items-center justify-center mb-1.5 px-2">
              <span className="text-[10px] font-mono text-emerald-300">{guideOverlayText}</span>
            </div>
            <p className="text-[11px] text-slate-300 max-w-[240px]">{cameraError}</p>
          </div>
        )}

        <div className="pointer-events-none absolute inset-2 border border-white/40 rounded-lg flex flex-col justify-between p-1.5">
          <div className="flex justify-between items-center">
            <span className="px-1.5 py-0.5 rounded bg-black/65 text-white text-[10px] font-mono">
              {guideOverlayText}
            </span>
            {isRecording && (
              <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold animate-pulse tabular-nums">
                REC {formatSeconds(recordingSeconds)} / {formatSeconds(durationSeconds)}
              </span>
            )}
          </div>
          {(aiAnalyzing || captured) && !isRecording && (
            <div className="self-center px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold flex items-center gap-1 shadow">
              {aiAnalyzing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> AI Analysing...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" /> AI Scanned
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {aiAnalysisNote && (
        <p className="text-[11px] font-medium text-slate-800 bg-white border border-slate-200 rounded-xl px-2.5 py-2 leading-snug">
          {aiAnalysisNote}
        </p>
      )}

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleAction}
          disabled={aiAnalyzing}
          className={`flex-1 min-h-[42px] py-2 px-3 rounded-xl font-bold text-xs text-white flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60 ${
            isRecording
              ? 'bg-rose-700 hover:bg-rose-800'
              : captured
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : mode === 'video'
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-slate-900 hover:bg-slate-800'
          }`}
        >
          {mode === 'video' ? (
            <>
              <Video className="w-4 h-4" />
              {isRecording
                ? `Stop (${recordingSeconds}/${durationSeconds}s)`
                : captured
                  ? `Re-Record ${durationSeconds}s Video`
                  : `Record ${durationSeconds}s Video`}
            </>
          ) : (
            <>
              <Camera className="w-4 h-4" />
              {captured ? 'Retake Photo' : 'Snap Photo'}
            </>
          )}
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept={mode === 'video' ? 'video/*,image/*' : 'image/*'}
          onChange={handleFileUpload}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={aiAnalyzing || isRecording}
          className="min-h-[42px] px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-100 flex items-center gap-1 shrink-0 transition-colors disabled:opacity-50"
          title={mode === 'video' ? 'Upload video or photo from device' : 'Upload photo from device'}
        >
          <Upload className="w-3.5 h-3.5" />
          Upload
        </button>
      </div>
    </div>
  );
}
