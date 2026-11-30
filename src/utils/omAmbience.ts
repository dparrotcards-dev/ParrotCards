/**
 * Background Om (ॐ) audio player using the sacred chant track at `/sankalp_om_chant.mp3`.
 * Handles browser autoplay restrictions gracefully via gesture-unlock retries and provides
 * immediate, race-free pause/mute/dispose controls.
 */

const OM_AUDIO_SRC = '/sankalp_om_chant.mp3';
const DEFAULT_VOLUME = 0.78;

export interface OmAmbienceController {
  /** Attempts to start/resume playback. Returns true if audio is actively playing. */
  start: () => Promise<boolean>;
  /** Immediately mutes and pauses playback. */
  pause: () => void;
  /** Permanently pauses and releases the audio element. */
  dispose: () => void;
  /** Whether playback is currently active. */
  isPlaying: () => boolean;
}

export function createOmAmbience(): OmAmbienceController {
  let audio: HTMLAudioElement | null = null;
  let wantedPlaying = false;
  let disposed = false;
  let startToken = 0;

  const ensureAudio = (): HTMLAudioElement | null => {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!audio) {
      audio = new Audio(OM_AUDIO_SRC);
      audio.loop = true;
      audio.preload = 'metadata';
      audio.volume = DEFAULT_VOLUME;
      audio.setAttribute('playsinline', '');
    }
    return audio;
  };

  const start = async (): Promise<boolean> => {
    if (disposed) return false;
    wantedPlaying = true;
    const myToken = ++startToken;
    const el = ensureAudio();
    if (!el) return false;

    // Muted playback lets the browser establish an autoplay session; unmuting
    // immediately afterwards still preserves user gesture unlock on iOS/Safari.
    el.muted = true;
    el.volume = DEFAULT_VOLUME;

    try {
      await el.play();
    } catch {
      return false;
    }

    if (disposed || !wantedPlaying || myToken !== startToken) {
      el.pause();
      return false;
    }

    el.muted = false;
    return !el.paused;
  };

  const pause = () => {
    wantedPlaying = false;
    startToken++;
    if (!audio) return;
    audio.muted = true;
    audio.pause();
  };

  const dispose = () => {
    disposed = true;
    wantedPlaying = false;
    startToken++;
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
