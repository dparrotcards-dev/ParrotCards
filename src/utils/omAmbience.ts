/**
 * Stutter-free background Om (ॐ) player using the optimized `/sankalp_om_chant.mp3` track.
 * Pre-fetches the entire clip into memory and plays via Web Audio AudioBufferSourceNode
 * (with Blob-backed HTMLAudioElement fallback), preventing live-network buffering stutters.
 */

const OM_AUDIO_SRC = '/sankalp_om_chant.mp3';
const DEFAULT_VOLUME = 0.78;

type AudioContextCtor = new () => AudioContext;

function resolveAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as Window & { webkitAudioContext?: AudioContextCtor };
  return window.AudioContext || win.webkitAudioContext || null;
}

export interface OmAmbienceController {
  /** Attempts to start/resume playback. Returns true if audio is actively playing. */
  start: () => Promise<boolean>;
  /** Immediately stops playback. */
  pause: () => void;
  /** Permanently releases audio buffers and contexts. */
  dispose: () => void;
  /** Whether playback is currently active. */
  isPlaying: () => boolean;
}

export function createOmAmbience(): OmAmbienceController {
  let ctx: AudioContext | null = null;
  let gainNode: GainNode | null = null;
  let sourceNode: AudioBufferSourceNode | null = null;
  let decodedBuffer: AudioBuffer | null = null;
  let rawBytesPromise: Promise<ArrayBuffer | null> | null = null;

  let fallbackAudio: HTMLAudioElement | null = null;
  let fallbackBlobUrl: string | null = null;

  let wantedPlaying = false;
  let disposed = false;
  let cancelToken = 0;
  let inFlightStart: Promise<boolean> | null = null;

  // Eagerly pre-fetch into memory so playback never waits on chunked HTTP streaming
  const prefetchBytes = (): Promise<ArrayBuffer | null> => {
    if (typeof window === 'undefined' || typeof fetch !== 'function') {
      return Promise.resolve(null);
    }
    if (!rawBytesPromise) {
      rawBytesPromise = fetch(OM_AUDIO_SRC, { cache: 'force-cache' })
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .catch(() => null);
    }
    return rawBytesPromise;
  };

  if (typeof window !== 'undefined') {
    void prefetchBytes();
  }

  const stopWebAudioSource = () => {
    if (sourceNode) {
      try {
        sourceNode.stop();
      } catch {
        // ignore already stopped
      }
      try {
        sourceNode.disconnect();
      } catch {
        // ignore
      }
      sourceNode = null;
    }
  };

  const stopFallbackAudio = () => {
    if (fallbackAudio) {
      fallbackAudio.muted = true;
      fallbackAudio.pause();
    }
  };

  const ensureWebAudioContext = (): AudioContext | null => {
    if (ctx && gainNode) return ctx;
    const Ctor = resolveAudioContextCtor();
    if (!Ctor) return null;
    try {
      ctx = new Ctor();
      gainNode = ctx.createGain();
      gainNode.gain.setValueAtTime(DEFAULT_VOLUME, ctx.currentTime);
      gainNode.connect(ctx.destination);
      return ctx;
    } catch {
      ctx = null;
      gainNode = null;
      return null;
    }
  };

  const startFallback = async (myToken: number): Promise<boolean> => {
    if (typeof Audio === 'undefined') return false;
    if (!fallbackAudio) {
      const bytes = await prefetchBytes();
      if (disposed || !wantedPlaying || myToken !== cancelToken) return false;

      if (bytes) {
        const blob = new Blob([bytes], { type: 'audio/mpeg' });
        fallbackBlobUrl = URL.createObjectURL(blob);
        fallbackAudio = new Audio(fallbackBlobUrl);
      } else {
        fallbackAudio = new Audio(OM_AUDIO_SRC);
      }
      fallbackAudio.loop = true;
      fallbackAudio.preload = 'auto';
      fallbackAudio.volume = DEFAULT_VOLUME;
    }

    fallbackAudio.muted = false;
    fallbackAudio.volume = DEFAULT_VOLUME;

    try {
      await fallbackAudio.play();
    } catch {
      return false;
    }

    if (disposed || !wantedPlaying || myToken !== cancelToken) {
      stopFallbackAudio();
      return false;
    }
    return !fallbackAudio.paused;
  };

  const runStart = async (myToken: number): Promise<boolean> => {
    const audioCtx = ensureWebAudioContext();
    if (audioCtx && gainNode) {
      try {
        if (audioCtx.state === 'suspended') {
          await Promise.race([
            audioCtx.resume(),
            new Promise<void>((resolve) => window.setTimeout(resolve, 140)),
          ]);
        }
      } catch {
        return false;
      }

      if (disposed || !wantedPlaying || myToken !== cancelToken) {
        return false;
      }

      if (audioCtx.state === 'running') {
        if (!decodedBuffer) {
          const bytes = await prefetchBytes();
          if (disposed || !wantedPlaying || myToken !== cancelToken) {
            return false;
          }
          if (bytes) {
            try {
              // Pass a slice copy because decodeAudioData detaches its input ArrayBuffer
              decodedBuffer = await audioCtx.decodeAudioData(bytes.slice(0));
            } catch {
              decodedBuffer = null;
            }
          }
        }

        if (disposed || !wantedPlaying || myToken !== cancelToken) {
          return false;
        }

        if (decodedBuffer) {
          if (!sourceNode) {
            const node = audioCtx.createBufferSource();
            node.buffer = decodedBuffer;
            node.loop = true;
            node.connect(gainNode);
            node.start(0);
            sourceNode = node;
          }
          gainNode.gain.setValueAtTime(DEFAULT_VOLUME, audioCtx.currentTime);
          return true;
        }

        return startFallback(myToken);
      }

      return false;
    }

    return startFallback(myToken);
  };

  const start = async (): Promise<boolean> => {
    if (disposed) return false;
    wantedPlaying = true;
    if (inFlightStart) {
      return inFlightStart;
    }
    const myToken = cancelToken;
    const promise = runStart(myToken).finally(() => {
      if (inFlightStart === promise) {
        inFlightStart = null;
      }
    });
    inFlightStart = promise;
    return promise;
  };

  const pause = () => {
    wantedPlaying = false;
    cancelToken++;
    inFlightStart = null;
    stopWebAudioSource();
    stopFallbackAudio();
    if (ctx && gainNode && ctx.state === 'running') {
      gainNode.gain.setValueAtTime(0, ctx.currentTime);
      void ctx.suspend().catch(() => {});
    }
  };

  const dispose = () => {
    disposed = true;
    wantedPlaying = false;
    cancelToken++;
    inFlightStart = null;
    stopWebAudioSource();
    stopFallbackAudio();
    if (fallbackAudio) {
      fallbackAudio.removeAttribute('src');
      fallbackAudio.load();
      fallbackAudio = null;
    }
    if (fallbackBlobUrl) {
      URL.revokeObjectURL(fallbackBlobUrl);
      fallbackBlobUrl = null;
    }
    if (ctx) {
      void ctx.close().catch(() => {});
      ctx = null;
    }
    gainNode = null;
    decodedBuffer = null;
  };

  const isPlaying = (): boolean => {
    if (disposed || !wantedPlaying) return false;
    if (sourceNode && ctx && ctx.state === 'running') return true;
    return Boolean(fallbackAudio && !fallbackAudio.paused && !fallbackAudio.muted);
  };

  return { start, pause, dispose, isPlaying };
}
