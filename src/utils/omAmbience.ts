/**
 * Instant, stutter-free background Om (ॐ) player using `/sankalp_om_chant.mp3`.
 * Eagerly fetches and decodes the clip into an AudioBuffer at page load so first-enter
 * gestures and mobile mute/unmute taps start playback synchronously in one tap.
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
  /** Immediately stops active playback without placing AudioContext in suspended limbo. */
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
  let decodePromise: Promise<AudioBuffer | null> | null = null;

  let fallbackAudio: HTMLAudioElement | null = null;
  let fallbackBlobUrl: string | null = null;

  let wantedPlaying = false;
  let disposed = false;
  let cancelToken = 0;
  let inFlightStart: Promise<boolean> | null = null;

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

  // Eagerly fetch + decode into RAM before any user tap so mobile unlock starts synchronously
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

  const prefetchDecodedBuffer = (audioCtx: AudioContext): Promise<AudioBuffer | null> => {
    if (decodedBuffer) return Promise.resolve(decodedBuffer);
    if (!decodePromise) {
      decodePromise = prefetchBytes()
        .then(async (bytes) => {
          if (!bytes || disposed) return null;
          try {
            const buf = await audioCtx.decodeAudioData(bytes.slice(0));
            decodedBuffer = buf;
            return buf;
          } catch {
            return null;
          }
        })
        .finally(() => {
          decodePromise = null;
        });
    }
    return decodePromise;
  };

  if (typeof window !== 'undefined') {
    const eagerCtx = ensureWebAudioContext();
    if (eagerCtx) {
      void prefetchDecodedBuffer(eagerCtx);
    } else {
      void prefetchBytes();
    }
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

  const attachAndStartBufferSource = (audioCtx: AudioContext, buf: AudioBuffer) => {
    if (!gainNode || sourceNode) return;
    const node = audioCtx.createBufferSource();
    node.buffer = buf;
    node.loop = true;
    node.connect(gainNode);
    node.start(0);
    sourceNode = node;
    gainNode.gain.setValueAtTime(DEFAULT_VOLUME, audioCtx.currentTime);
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
      // Trigger resume synchronously inside the user gesture callstack (critical for iOS Safari)
      const resumePromise = audioCtx.state === 'suspended' ? audioCtx.resume().catch(() => {}) : null;

      // If context is already running and buffer is decoded, start instantaneously with zero await
      if (audioCtx.state === 'running' && decodedBuffer) {
        attachAndStartBufferSource(audioCtx, decodedBuffer);
        return true;
      }

      if (resumePromise) {
        await Promise.race([
          resumePromise,
          new Promise<void>((resolve) => window.setTimeout(resolve, 140)),
        ]);
      }

      if (disposed || !wantedPlaying || myToken !== cancelToken) {
        return false;
      }

      if (audioCtx.state === 'running') {
        const buf = await prefetchDecodedBuffer(audioCtx);
        if (disposed || !wantedPlaying || myToken !== cancelToken) {
          return false;
        }
        if (buf) {
          attachAndStartBufferSource(audioCtx, buf);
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
    if (isPlaying()) return true;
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
    // Keep AudioContext running (just mute gain & stop source) so one-tap mobile unmute works instantly
    if (ctx && gainNode) {
      gainNode.gain.setValueAtTime(0, ctx.currentTime);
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
