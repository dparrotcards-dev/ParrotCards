import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Headphones, Mic, RotateCcw, Square } from 'lucide-react';
import { SankalpLanguage, SankalpStep1Data, SankalpTextSegment } from '../../data/sankalpLocations';
import { getSankalpCopy } from '../../data/sankalpCopy';

export interface SankalpRecordingResult {
  blob: Blob;
  audioUrl: string;
  mimeType: string;
  durationSeconds: number;
}

interface SankalpMantraStepProps {
  lang: SankalpLanguage;
  step1Data: SankalpStep1Data;
  existingRecording: SankalpRecordingResult | null;
  onBack: () => void;
  onSubmitRecording: (recording: SankalpRecordingResult) => void;
}

const STATIC_WAVE_BARS = [
  16, 26, 20, 42, 68, 36, 54, 82, 44, 64, 30, 48, 22, 18, 12,
];

function buildRamRakshaResonanceParagraphs(fullName: string): SankalpTextSegment[][] {
  const name = fullName.trim() || '[Your Name]';

  return [
    [
      { text: 'I, ' },
      { text: name, highlight: true },
      { text: ', willingly join the Ram Raksha Resonance (RRR) from this moment, with full awareness and sincere intention.' },
    ],
    [
      { text: 'I offer this Sankalp in the spirit of my ancestors and bloodline, carrying forward their blessings and my own intention to participate in this collective journey.' },
    ],
    [
      { text: 'I call upon Bal Consciousness to resonate within me, guiding my thoughts, words, and actions towards courage, clarity, and compassion.' },
    ],
    [
      { text: 'With this Sankalp, I align myself with the collective intention of KP52.in and begin my journey of Ram Raksha Resonance.' },
    ],
    [
      { text: 'I make this declaration freely, with awareness of its meaning and commitment to its spirit.' },
    ],
  ];
}

function pickSupportedAudioMimeType(): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) || '';
}

function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = Math.floor(totalSeconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const SankalpMantraStep: React.FC<SankalpMantraStepProps> = ({
  lang,
  step1Data,
  existingRecording,
  onBack,
  onSubmitRecording,
}) => {
  const copy = getSankalpCopy(lang).mantra;

  const paragraphs = useMemo(
    () => buildRamRakshaResonanceParagraphs(step1Data.fullName),
    [step1Data.fullName],
  );

  const [status, setStatus] = useState<'idle' | 'recording' | 'recorded'>(() =>
    existingRecording ? 'recorded' : 'idle',
  );
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(
    existingRecording?.durationSeconds ?? 0,
  );
  const [recordedAudio, setRecordedAudio] = useState<SankalpRecordingResult | null>(
    existingRecording,
  );
  const [micError, setMicError] = useState<string | null>(null);
  const [waveLevels, setWaveLevels] = useState<number[]>(STATIC_WAVE_BARS);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef<number>(0);
  const timerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number>(0);

  const cleanupCaptureResources = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      cleanupCaptureResources();
    };
  }, [cleanupCaptureResources]);

  const startRecording = async () => {
    setMicError(null);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function' ||
      typeof MediaRecorder === 'undefined'
    ) {
      setMicError(copy.micUnsupported);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const mimeType = pickSupportedAudioMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const finalSeconds = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
        const finalType = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: finalType });
        const url = URL.createObjectURL(blob);

        if (recordedAudio?.audioUrl && recordedAudio.audioUrl !== existingRecording?.audioUrl) {
          URL.revokeObjectURL(recordedAudio.audioUrl);
        }

        const nextResult: SankalpRecordingResult = {
          blob,
          audioUrl: url,
          mimeType: finalType,
          durationSeconds: finalSeconds,
        };
        setRecordedAudio(nextResult);
        setElapsedSeconds(finalSeconds);
        setStatus('recorded');
        setWaveLevels(STATIC_WAVE_BARS);
        cleanupCaptureResources();
      };

      recorder.start(250);
      startedAtRef.current = Date.now();
      setElapsedSeconds(0);
      setStatus('recording');

      timerRef.current = window.setInterval(() => {
        setElapsedSeconds(Math.floor((Date.now() - startedAtRef.current) / 1000));
      }, 250);

      // Drive symmetric waveform visualizer softly from live microphone amplitude
      const AudioCtx =
        window.AudioContext ||
        (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        try {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          source.connect(analyser);
          const bins = new Uint8Array(analyser.frequencyBinCount);

          const sampleLoop = () => {
            analyser.getByteFrequencyData(bins);
            const nextBars = STATIC_WAVE_BARS.map((base, idx) => {
              const raw = bins[(idx * 2) % bins.length] ?? 0;
              const boost = Math.round((raw / 255) * 76);
              return Math.min(100, Math.max(12, Math.round(base * 0.28 + boost)));
            });
            setWaveLevels(nextBars);
            rafRef.current = window.requestAnimationFrame(sampleLoop);
          };
          rafRef.current = window.requestAnimationFrame(sampleLoop);
        } catch {
          // Safe fallback: waveform stays subtle if AudioContext is restricted
        }
      }
    } catch {
      cleanupCaptureResources();
      setMicError(copy.micDenied);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      cleanupCaptureResources();
      setStatus(recordedAudio ? 'recorded' : 'idle');
    }
  };

  const handleResetRecording = () => {
    if (recordedAudio?.audioUrl && recordedAudio.audioUrl !== existingRecording?.audioUrl) {
      URL.revokeObjectURL(recordedAudio.audioUrl);
    }
    setRecordedAudio(null);
    setElapsedSeconds(0);
    setMicError(null);
    setStatus('idle');
  };

  const handlePrimaryAction = () => {
    if (status === 'idle') {
      void startRecording();
      return;
    }
    if (status === 'recording') {
      stopRecording();
      return;
    }
    if (status === 'recorded' && recordedAudio) {
      onSubmitRecording(recordedAudio);
    }
  };

  const reversedBars = useMemo(() => [...waveLevels].reverse(), [waveLevels]);

  return (
    <div className="sankalp-mantra-step space-y-4 sm:space-y-5">
      {/* Sub-section Lotus & Title Banner */}
      <div className="text-center">
        <div className="mb-1 flex justify-center" aria-hidden="true">
          <svg viewBox="0 0 36 22" className="h-5 w-8 text-[#9E783B]" fill="none">
            <path
              d="M18 3C16.2 7.2 15.8 11.4 18 15.6C20.2 11.4 19.8 7.2 18 3Z"
              stroke="currentColor"
              strokeWidth="1.2"
              fill="#D4B782"
              fillOpacity="0.25"
            />
            <path
              d="M18 15.6C14 14.5 11.5 11 10.6 7.5C13.6 8.3 15.8 11 18 15.6Z"
              stroke="currentColor"
              strokeWidth="1.2"
              fill="#D4B782"
              fillOpacity="0.2"
            />
            <path
              d="M18 15.6C22 14.5 24.5 11 25.4 7.5C22.4 8.3 20.2 11 18 15.6Z"
              stroke="currentColor"
              strokeWidth="1.2"
              fill="#D4B782"
              fillOpacity="0.2"
            />
            <path
              d="M18 15.8C13.2 16.2 9.4 14.8 7 12.6C9.6 11.9 13.5 13 18 15.8Z"
              stroke="currentColor"
              strokeWidth="1.1"
            />
            <path
              d="M18 15.8C22.8 16.2 26.6 14.8 29 12.6C26.4 11.9 22.5 13 18 15.8Z"
              stroke="currentColor"
              strokeWidth="1.1"
            />
          </svg>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <span aria-hidden="true" className="h-px flex-1 max-w-[90px] bg-gradient-to-r from-transparent to-[#C9B387]" />
          <h2 className="font-devanagari-serif text-base font-bold text-[#2D2216] sm:text-lg">
            {copy.sectionHeading}
          </h2>
          <span aria-hidden="true" className="h-px flex-1 max-w-[90px] bg-gradient-to-l from-transparent to-[#C9B387]" />
        </div>

      </div>

      {/* Scrollable Mantra Box */}
      <div
        tabIndex={0}
        aria-label={copy.mantraBoxAria}
        className="sankalp-mantra-scroll max-h-[205px] overflow-y-auto rounded-xl border border-white/75 bg-white/25 p-3.5 text-[13.5px] leading-[1.85] text-[#1F1008] shadow-[inset_0_1px_6px_rgba(74,40,18,0.08)] backdrop-blur-md sm:max-h-[160px] sm:p-5 sm:text-[14.5px]"
      >
        <div className="space-y-2.5">
          {paragraphs.map((segments, pIdx) => (
            <p key={pIdx} className={pIdx === 0 ? 'font-bold text-[#3D1209]' : ''}>
              {segments.map((seg, sIdx) =>
                seg.highlight ? (
                  <span
                    key={sIdx}
                    className="rounded bg-[#F7EADA] px-1 py-0.5 font-semibold text-[#6B1A0D]"
                  >
                    {seg.text}
                  </span>
                ) : (
                  <React.Fragment key={sIdx}>{seg.text}</React.Fragment>
                ),
              )}
            </p>
          ))}
        </div>
      </div>

      {/* Recording guidance */}
      <div className="sankalp-guidance-strip grid grid-cols-1 gap-2 rounded-lg border border-white/75 bg-white/20 px-3 py-2.5 text-[11.5px] font-medium text-[#2A150B] backdrop-blur-sm sm:grid-cols-2 sm:items-center sm:text-center sm:text-xs">
        <div className="flex items-center gap-2 sm:justify-center">
          <Headphones aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#8A5A24]" />
          <span>{copy.tip1}</span>
        </div>
        <div className="flex items-center gap-2 sm:justify-center">
          <Mic aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#8A5A24]" />
          <span>{copy.tip2}</span>
        </div>
      </div>

      {/* Interactive Recording Console / Playback Preview */}
      <div className="flex flex-col items-center pt-1">
        {status !== 'recorded' ? (
          <>
            <div className="flex items-center justify-center gap-3 sm:gap-5">
              {/* Left Waveform Bars */}
              <div aria-hidden="true" className="flex h-11 items-center gap-[3px]">
                {reversedBars.map((heightPct, idx) => (
                  <span
                    key={`l-${idx}`}
                    className={`w-[2.5px] rounded-full transition-all duration-100 ${
                      status === 'recording' ? 'bg-[#7A1E0E]' : 'bg-[#A67C46]/70'
                    }`}
                    style={{ height: `${Math.max(18, heightPct * 0.42)}px` }}
                  />
                ))}
              </div>

              {/* Circular Mic / Stop Button */}
              <button
                type="button"
                onClick={status === 'recording' ? stopRecording : () => void startRecording()}
                aria-label={status === 'recording' ? copy.stopBtnAria : copy.startBtnAria}
                className={`sankalp-recording-button relative flex h-16 w-16 items-center justify-center rounded-full border-4 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6B1A0D] ${
                  status === 'recording'
                    ? 'border-[#F4C4B4] bg-[#B82914] text-white shadow-[0_0_0_6px_rgba(184,41,20,0.16)] hover:bg-[#96200F]'
                    : 'border-[#E6CFA2] bg-gradient-to-b from-[#7E2110] to-[#521006] text-white shadow-[0_6px_18px_rgba(92,20,8,0.3)] hover:brightness-110'
                }`}
              >
                {status === 'recording' ? (
                  <Square aria-hidden="true" className="h-6 w-6 fill-current" />
                ) : (
                  <Mic aria-hidden="true" className="h-7 w-7" />
                )}
              </button>

              {/* Right Waveform Bars */}
              <div aria-hidden="true" className="flex h-11 items-center gap-[3px]">
                {waveLevels.map((heightPct, idx) => (
                  <span
                    key={`r-${idx}`}
                    className={`w-[2.5px] rounded-full transition-all duration-100 ${
                      status === 'recording' ? 'bg-[#7A1E0E]' : 'bg-[#A67C46]/70'
                    }`}
                    style={{ height: `${Math.max(18, heightPct * 0.42)}px` }}
                  />
                ))}
              </div>
            </div>

            {status === 'recording' ? (
              <div className="mt-2.5 flex items-center gap-2 text-xs font-semibold text-[#96200F] sm:text-sm">
                <span aria-hidden="true" className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#B82914]" />
                <span>{copy.recordingActive(formatDuration(elapsedSeconds))}</span>
              </div>
            ) : (
              <p className="sankalp-recording-prompt mt-2 text-xs font-semibold text-[#6B1A0D] sm:text-sm">
                {copy.startLabel}
              </p>
            )}
          </>
        ) : (
          <div className="w-full max-w-md rounded-xl border border-white/75 bg-white/25 p-3.5 shadow-sm backdrop-blur-md">
            <div className="mb-2 flex items-center justify-between gap-2 text-xs font-semibold text-[#4D1409] sm:text-sm">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 aria-hidden="true" className="h-4 w-4 text-[#6B1A0D]" />
                {copy.recordingReady(formatDuration(recordedAudio?.durationSeconds ?? elapsedSeconds))}
              </span>
              <button
                type="button"
                onClick={handleResetRecording}
                className="inline-flex items-center gap-1 rounded-full border border-white/80 bg-white/70 px-2.5 py-1 text-[11px] font-medium text-[#4D1409] transition hover:bg-white/90"
              >
                <RotateCcw aria-hidden="true" className="h-3 w-3" />
                {copy.reRecord}
              </button>
            </div>
            {recordedAudio?.audioUrl && (
              <audio controls src={recordedAudio.audioUrl} className="h-9 w-full" />
            )}
          </div>
        )}

        {micError && (
          <p role="alert" className="mt-2.5 max-w-md text-center text-xs text-[#A33728]">
            {micError}
          </p>
        )}
      </div>

      {/* Bottom Action Row */}
      <div className="sankalp-mantra-actions flex flex-col-reverse items-center justify-between gap-3 pt-1 sm:flex-row">
        <button
          type="button"
          onClick={() => {
            if (status === 'recording') stopRecording();
            onBack();
          }}
          className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-full border border-[#D4BA8B] bg-[#FFFDF8] px-7 py-2 text-sm font-medium text-[#4D2415] shadow-sm transition hover:bg-[#F5E8D0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6D3B] sm:w-auto"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          <span>{copy.prevBtn}</span>
        </button>

        <button
          type="button"
          onClick={handlePrimaryAction}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2.5 rounded-full border border-[#DFB870]/80 bg-gradient-to-b from-[#7E2110] to-[#521006] px-9 py-2.5 text-[15px] font-semibold text-white shadow-[0_8px_20px_rgba(92,20,8,0.32)] transition hover:brightness-110 active:scale-[0.99] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6B1A0D] sm:w-auto sm:min-w-[235px]"
        >
          <span>
            {status === 'recording'
              ? copy.ctaStop
              : status === 'recorded'
                ? copy.ctaSubmit
                : copy.ctaStart}
          </span>
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
