/**
 * Zero-delay looping background Om (ॐ) player using `/sankalp_om_chant.mp3` (169 KB).
 * Uses native HTMLAudioElement streaming with eager preload so playback starts immediately
 * on allowed browsers and unlocks synchronously on the very first tap across Chrome, Edge & Safari.
 */

const OM_AUDIO_SRC = '/sankalp_om_chant.mp3';
const DEFAULT_VOLUME = 0.78;

export interface OmAmbienceController {
  /** Synchronously invokes audio.play() inside current callstack; resolves true if actively playing. */
  start: () => Promise<boolean>;
  /** Immediately mutes and pauses playback without destroying the cached media element. */
  pause: () => void;
  /** Permanently stops playback and releases the audio element. */
  dispose: () => void;
  /** Whether playback is currently active. */
  isPlaying: () => boolean;
}

export function createOmAmbience(): OmAmbienceController {
  let audio: HTMLAudioElement | null = null;
  let wantedPlaying = false;
  let disposed = false;
  let cancelToken = 0;
  let inFlightStart: Promise<boolean> | null = null;

  const ensureAudio = (): HTMLAudioElement | null => {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!audio) {
      const preloaded = document.getElementById('sankalp-bg-om') as HTMLAudioElement | null;
      audio = preloaded || new Audio(OM_AUDIO_SRC);
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = DEFAULT_VOLUME;
      audio.setAttribute('playsinline', '');
      if (!preloaded) {
        audio.load();
      }
    }
    return audio;
  };

  if (typeof window !== 'undefined') {
    ensureAudio();
  }

  const start = async (): Promise<boolean> => {
    if (disposed) return false;
    wantedPlaying = true;

    const el = ensureAudio();
    if (!el) return false;

    if (!el.paused && !el.muted) {
      return true;
    }

    if (inFlightStart) {
      return inFlightStart;
    }

    const myToken = cancelToken;
    el.muted = false;
    el.volume = DEFAULT_VOLUME;

    let playPromise: Promise<void>;
    try {
      // Called synchronously within caller/gesture stack for Chrome, Edge & iOS Safari compliance
      playPromise = el.play();
    } catch {
      return false;
    }

    const tracked = Promise.resolve(playPromise)
      .then(() => {
        if (disposed || !wantedPlaying || myToken !== cancelToken) {
          el.pause();
          return false;
        }
        return !el.paused && !el.muted;
      })
      .catch(() => false)
      .finally(() => {
        if (inFlightStart === tracked) {
          inFlightStart = null;
        }
      });

    inFlightStart = tracked;
    return tracked;
  };

  const pause = () => {
    wantedPlaying = false;
    cancelToken++;
    inFlightStart = null;
    if (!audio) return;
    audio.muted = true;
    audio.pause();
  };

  const dispose = () => {
    disposed = true;
    wantedPlaying = false;
    cancelToken++;
    inFlightStart = null;
    if (audio) {
      audio.muted = true;
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      audio = null;
    }
  };

  const isPlaying = (): boolean =>
    !disposed && wantedPlaying && Boolean(audio && !audio.paused && !audio.muted);

  return { start, pause, dispose, isPlaying };
}
