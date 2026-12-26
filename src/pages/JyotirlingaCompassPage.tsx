import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  Globe,
  LocateFixed,
  MapPin,
  Navigation,
  RefreshCw,
  ShieldAlert,
  Smartphone,
} from 'lucide-react';
import { getShrineRashi, JYOTIRLINGA_SHRINES, JyotirlingaShrine } from '../data/jyotirlingas';
import { useJyotirlingaCompass } from '../hooks/useJyotirlingaCompass';
import { SacredCompassDial } from '../components/SacredCompassDial';
import { DhamDishaSatelliteMap } from '../components/DhamDishaSatelliteMap';
import { dhamDishaService } from '../services/dhamDishaService';
import { ICard } from '../types';
import { useNavigate } from 'react-router-dom';
import {
  calculateBearingDegrees,
  calculateDistanceKm,
  formatDistanceLabel,
  getCardinalDirection,
  shortestAngleDelta,
} from '../utils/compassMath';

const ALIGNMENT_ENTER_DEGREES = 6;
const ALIGNMENT_EXIT_DEGREES = 13;
const VIBRATION_COOLDOWN_MS = 1400;

const hasWebVibrationSupport = (): boolean =>
  typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

const getAudioContextClass = (): (new () => AudioContext) | null => {
  if (typeof window === 'undefined') return null;
  const win = window as Window & { webkitAudioContext?: new () => AudioContext };
  return window.AudioContext || win.webkitAudioContext || null;
};

const unlockSacredAudioContext = (audioCtxRef: React.MutableRefObject<AudioContext | null>): void => {
  const Ctor = getAudioContextClass();
  if (!Ctor) return;
  try {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new Ctor();
    }
    if (audioCtxRef.current.state === 'suspended') {
      void audioCtxRef.current.resume().catch(() => {});
    }
  } catch {
    // Ignore audio restrictions safely
  }
};

const playAlignmentChime = (audioCtxRef: React.MutableRefObject<AudioContext | null>): void => {
  const Ctor = getAudioContextClass();
  if (!Ctor) return;
  try {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new Ctor();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    if (ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const tones = [
      { freq: 587.33, peak: 0.08, duration: 0.34 },
      { freq: 880, peak: 0.045, duration: 0.28 },
    ];
    for (const tone of tones) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(tone.freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(tone.peak, now + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + tone.duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + tone.duration + 0.02);
    }
  } catch {
    // Safe no-op when audio playback is blocked
  }
};

export const JyotirlingaCompassPage: React.FC = () => {
  const navigate = useNavigate();
  const [selectedId, setSelectedId] = useState<string>(JYOTIRLINGA_SHRINES[0].id);
  const [displayMode, setDisplayMode] = useState<'compass' | 'satellite'>('compass');
  const [satelliteViewMode, setSatelliteViewMode] = useState<'dham' | 'sky'>('dham');
  const [alignmentCounts, setAlignmentCounts] = useState<Record<string, number>>({});
  const [userCards, setUserCards] = useState<ICard[]>([]);
  const [isExactAligned, setIsExactAligned] = useState(false);
  const [vibrateBlockedByGesture, setVibrateBlockedByGesture] = useState(false);
  const hasAlignedThisPassRef = useRef(false);
  const lastVibratedAtRef = useRef(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const supportsVibration = hasWebVibrationSupport();
  const {
    locationStatus,
    locationError,
    coordinates,
    requestLocation,
    sensorStatus,
    sensorMessage,
    deviceHeading,
    liveHeadingRef,
    subscribeHeading,
    isUncalibrated,
    requestCompassPermission,
  } = useJyotirlingaCompass();

  const selectedShrine: JyotirlingaShrine = useMemo(
    () => JYOTIRLINGA_SHRINES.find((item) => item.id === selectedId) || JYOTIRLINGA_SHRINES[0],
    [selectedId],
  );

  const metricsByShrineId = useMemo(() => {
    const map = new Map<
      string,
      {
        distanceKm: number;
        bearingDegrees: number;
        cardinal: { short: string; full: string };
      }
    >();
    if (!coordinates) return map;

    for (const shrine of JYOTIRLINGA_SHRINES) {
      const distanceKm = calculateDistanceKm(
        coordinates.latitude,
        coordinates.longitude,
        shrine.latitude,
        shrine.longitude,
      );
      const bearingDegrees = calculateBearingDegrees(
        coordinates.latitude,
        coordinates.longitude,
        shrine.latitude,
        shrine.longitude,
      );
      map.set(shrine.id, {
        distanceKm,
        bearingDegrees,
        cardinal: getCardinalDirection(bearingDegrees),
      });
    }
    return map;
  }, [coordinates]);

  const activeMetrics = metricsByShrineId.get(selectedShrine.id) || null;
  const isLiveCompassActive = sensorStatus === 'active' && deviceHeading !== null;

  const triggerAlignmentCue = React.useCallback(() => {
    const now = Date.now();
    if (now - lastVibratedAtRef.current < VIBRATION_COOLDOWN_MS) return;

    if (hasWebVibrationSupport()) {
      try {
        const pulsed = navigator.vibrate([100, 50, 140]);
        if (pulsed === false) {
          setVibrateBlockedByGesture(true);
          return;
        }
        setVibrateBlockedByGesture(false);
        lastVibratedAtRef.current = now;
      } catch {
        // Safe no-op on browsers restricting Vibration API
      }
      return;
    }

    lastVibratedAtRef.current = now;
    playAlignmentChime(audioCtxRef);
  }, []);

  const evaluateHeadingAlignment = React.useCallback(
    (heading: number | null) => {
      if (sensorStatus !== 'active' || !activeMetrics || heading === null) {
        if (hasAlignedThisPassRef.current) {
          hasAlignedThisPassRef.current = false;
          setIsExactAligned(false);
        }
        return;
      }

      const absDelta = Math.abs(shortestAngleDelta(heading, activeMetrics.bearingDegrees));
      if (!hasAlignedThisPassRef.current && absDelta <= ALIGNMENT_ENTER_DEGREES) {
        hasAlignedThisPassRef.current = true;
        setIsExactAligned(true);
        triggerAlignmentCue();
      } else if (hasAlignedThisPassRef.current && absDelta >= ALIGNMENT_EXIT_DEGREES) {
        hasAlignedThisPassRef.current = false;
        setIsExactAligned(false);
      }
    },
    [activeMetrics, sensorStatus, triggerAlignmentCue],
  );

  useEffect(() => {
    hasAlignedThisPassRef.current = false;
    setIsExactAligned(false);
  }, [selectedShrine.id]);

  // Load Dhām Disha alignment counts and user's real PyJHora cards from cache
  useEffect(() => {
    let active = true;
    dhamDishaService
      .getSummary()
      .then((summary) => {
        if (active && summary?.counts) {
          setAlignmentCounts(summary.counts);
        }
      })
      .catch(() => {
        // Non-blocking in open test mode
      });

    try {
      const rawCards = window.localStorage.getItem('pc_cards');
      if (rawCards) {
        const parsed = JSON.parse(rawCards);
        if (Array.isArray(parsed)) {
          setUserCards(parsed);
        }
      }
    } catch {
      // ignore malformed storage
    }

    return () => {
      active = false;
    };
  }, []);

  // Record each alignment event to existing MongoDB backend
  useEffect(() => {
    if (!isExactAligned) return;
    dhamDishaService
      .recordAlignment({
        entityId: selectedShrine.id,
        entityType: 'dham',
        bearingDegrees: activeMetrics?.bearingDegrees,
        latitude: coordinates?.latitude,
        longitude: coordinates?.longitude,
      })
      .then((res) => {
        if (res?.entityId) {
          setAlignmentCounts((prev) => ({ ...prev, [res.entityId]: res.count }));
        }
      })
      .catch(() => {
        // Non-blocking
      });
  }, [isExactAligned, selectedShrine.id, activeMetrics?.bearingDegrees, coordinates?.latitude, coordinates?.longitude]);

  // Prime AudioContext / Chromium Vibration UserActivation cleanly on any screen tap
  useEffect(() => {
    const onUserInteraction = () => {
      unlockSacredAudioContext(audioCtxRef);
      if (vibrateBlockedByGesture && hasWebVibrationSupport()) {
        try {
          const ok = navigator.vibrate(hasAlignedThisPassRef.current ? [100, 50, 140] : 1);
          if (ok !== false) {
            setVibrateBlockedByGesture(false);
            if (hasAlignedThisPassRef.current) {
              lastVibratedAtRef.current = Date.now();
            }
          }
        } catch {
          // ignore
        }
      }
    };

    window.addEventListener('pointerdown', onUserInteraction, { capture: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', onUserInteraction, { capture: true });
    };
  }, [vibrateBlockedByGesture]);

  // High-frequency alignment tracking (~60Hz) across mobile, tablet, and sensor-equipped laptops
  useEffect(() => {
    evaluateHeadingAlignment(liveHeadingRef.current ?? deviceHeading);
    return subscribeHeading((heading) => {
      evaluateHeadingAlignment(heading);
    });
  }, [deviceHeading, evaluateHeadingAlignment, liveHeadingRef, subscribeHeading]);

  useEffect(() => {
    return () => {
      try {
        if (hasWebVibrationSupport()) {
          navigator.vibrate(0);
        }
      } catch {
        // ignore
      }
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  const turnGuidance = useMemo(() => {
    if (!isLiveCompassActive || !activeMetrics || deviceHeading === null) {
      return { aligned: false, label: null as string | null };
    }
    const delta = shortestAngleDelta(deviceHeading, activeMetrics.bearingDegrees);
    const absDelta = Math.abs(delta);
    if (isExactAligned || absDelta <= ALIGNMENT_ENTER_DEGREES) {
      return { aligned: true, label: 'Directly ahead' };
    }
    const degreesRounded = Math.round(absDelta);
    return {
      aligned: false,
      label: delta > 0 ? `Turn ${degreesRounded}° right` : `Turn ${degreesRounded}° left`,
    };
  }, [activeMetrics, deviceHeading, isExactAligned, isLiveCompassActive]);

  return (
    <div className="relative z-[1] flex min-h-0 flex-1 flex-col justify-start overflow-visible px-3 pt-4 pb-2 sm:px-6 lg:block lg:px-8 lg:pb-10 lg:pt-10">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-2 sm:gap-4 lg:block lg:space-y-9">
        {/* Header */}
        <header className="shrink-0 text-center">
          <h1 className="font-cormorant text-[22px] font-bold leading-tight text-[#2A1D14] sm:text-4xl lg:text-5xl">
            Find Your Sacred Direction
          </h1>

          <div className="mt-2.5 flex items-center justify-center">
            <div className="inline-flex rounded-full border border-[#DFCEAF] bg-[#FAF4EA] p-0.5 text-[11px] font-semibold shadow-sm sm:text-xs">
              <button
                type="button"
                onClick={() => setDisplayMode('compass')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition ${
                  displayMode === 'compass'
                    ? 'bg-gradient-to-r from-[#8C6D3B] to-[#6B4F22] text-white shadow-sm'
                    : 'text-[#6B4F22] hover:bg-[#EFE4D3]/60'
                }`}
              >
                <Compass className="h-3.5 w-3.5" />
                <span>Compass Dial</span>
              </button>
              <button
                type="button"
                onClick={() => setDisplayMode('satellite')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition ${
                  displayMode === 'satellite'
                    ? 'bg-gradient-to-r from-[#8C6D3B] to-[#6B4F22] text-white shadow-sm'
                    : 'text-[#6B4F22] hover:bg-[#EFE4D3]/60'
                }`}
              >
                <Globe className="h-3.5 w-3.5" />
                <span>Satellite Globe</span>
              </button>
            </div>
          </div>
        </header>

        {/* Primary Interactive Compass Card */}
        <section
          aria-label="Jyotirlinga directional compass"
          className="overflow-hidden rounded-[20px] border border-[#DFCEAF] bg-[#FFFDF9]/95 p-3 shadow-[0_14px_40px_rgba(54,39,22,0.08)] sm:rounded-[24px] sm:p-6 lg:p-8"
        >
          {/* Top Bar: Location / Shrine Selector + GPS Trigger (always visible at top without scrolling) */}
          <div className="mb-2.5 flex flex-col gap-2 border-b border-[#EFE4D1] pb-2.5 sm:mb-4 sm:flex-row sm:items-center sm:justify-between sm:pb-4 lg:mb-6">
            <div className="flex min-w-0 items-center justify-between gap-2 sm:block">
              <div className="min-w-0">
                <h2 className="mt-1 truncate font-cormorant text-xl font-bold text-[#2A1D14] sm:text-3xl">
                  {selectedShrine.name}
                </h2>
              </div>

              <button
                type="button"
                onClick={requestLocation}
                className="inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-full border border-[#BFA472] bg-[#FAF4EA] px-3 font-cinzel text-[9.5px] font-bold uppercase tracking-wider text-[#6B4F22] transition hover:bg-[#EFE4D3] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6D3B] sm:hidden"
              >
                <RefreshCw
                  aria-hidden="true"
                  className={`h-3 w-3 ${locationStatus === 'requesting' ? 'animate-spin' : ''}`}
                />
                {coordinates ? 'GPS On' : 'Use GPS'}
              </button>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <div className="min-w-0 flex-1 sm:w-64 sm:flex-none">
                <label htmlFor="jyotirlinga-selector" className="sr-only">
                  Select Shrine Location
                </label>
                <select
                  id="jyotirlinga-selector"
                  value={selectedId}
                  onChange={(event) => setSelectedId(event.target.value)}
                  className="min-h-9 w-full rounded-xl border border-[#DFCEAF] bg-[#FAF7F2] px-3 py-1.5 text-xs font-medium text-[#2A1D14] outline-none transition focus:border-[#9A783D] focus:ring-2 focus:ring-[#9A783D]/20 sm:min-h-10 sm:text-sm"
                >
                  <optgroup label="12 Jyotirlingas (Rashi)">
                    {JYOTIRLINGA_SHRINES.filter((s) => s.category !== 'tirth').map((shrine) => {
                      const rashi = getShrineRashi(shrine);
                      return (
                        <option key={shrine.id} value={shrine.id}>
                          {shrine.order}. {shrine.name}
                          {rashi ? ` · ${rashi.name}` : ''} ({shrine.state})
                        </option>
                      );
                    })}
                  </optgroup>
                  <optgroup label="Other Sacred Tirths">
                    {JYOTIRLINGA_SHRINES.filter((s) => s.category === 'tirth').map((shrine) => (
                      <option key={shrine.id} value={shrine.id}>
                        {shrine.name} ({shrine.state})
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>

              <button
                type="button"
                onClick={requestLocation}
                className="hidden min-h-10 shrink-0 items-center gap-1.5 rounded-full border border-[#BFA472] bg-[#FAF4EA] px-4 font-cinzel text-[10.5px] font-bold uppercase tracking-wider text-[#6B4F22] transition hover:bg-[#EFE4D3] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6D3B] sm:inline-flex"
              >
                <RefreshCw
                  aria-hidden="true"
                  className={`h-3.5 w-3.5 ${locationStatus === 'requesting' ? 'animate-spin' : ''}`}
                />
                {coordinates ? 'Refresh GPS' : 'Use My Location'}
              </button>
            </div>
          </div>

          {displayMode === 'satellite' ? (
            <div className="space-y-3">
              <DhamDishaSatelliteMap
                userCoords={coordinates}
                selectedShrine={selectedShrine}
                deviceHeading={deviceHeading}
                isExactAligned={turnGuidance.aligned}
                viewMode={satelliteViewMode}
                onViewModeChange={setSatelliteViewMode}
                cards={userCards}
                onCardClick={() => navigate('/deck')}
              />
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B5D4D]">
                <span>
                  {selectedShrine.city}, {selectedShrine.state}
                  {getShrineRashi(selectedShrine)
                    ? ` · ${getShrineRashi(selectedShrine)!.name} Rashi`
                    : ''}
                </span>
                {(alignmentCounts[selectedShrine.id] || 0) > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#C99436]/50 bg-[#FBF1DA] px-2.5 py-0.5 font-semibold text-[#6B4F22]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Aligned {alignmentCounts[selectedShrine.id]}×
                  </span>
                )}
              </div>
            </div>
          ) : (
          <div className="grid items-center gap-3 sm:gap-5 lg:grid-cols-[360px_minmax(0,1fr)] lg:gap-10">
            {/* Left: Circular Compass Dial & Sensor Trigger */}
            <div className="flex flex-col items-center">
              <SacredCompassDial
                shrineName={selectedShrine.name}
                trueBearing={activeMetrics?.bearingDegrees ?? null}
                liveHeadingRef={liveHeadingRef}
                isLiveCompassActive={isLiveCompassActive}
                isAligned={turnGuidance.aligned}
              />

              {isLiveCompassActive && deviceHeading !== null && (
                <p className="mt-1 font-cinzel text-[10.5px] font-semibold tracking-wider tabular-nums text-[#7C5F2C] sm:mt-2 sm:text-[11px]">
                  Facing {Math.round(deviceHeading)}° {getCardinalDirection(deviceHeading).short}
                </p>
              )}

              {sensorStatus === 'permission-required' && (
                <button
                  type="button"
                  onClick={() => {
                    unlockSacredAudioContext(audioCtxRef);
                    void requestCompassPermission();
                  }}
                  className="mt-2 inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#A57E38] to-[#8D692A] px-4 font-cinzel text-[10.5px] font-bold uppercase tracking-[0.11em] text-white shadow-[0_4px_14px_rgba(141,105,42,0.24)] transition hover:brightness-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6D3B] sm:mt-4 sm:min-h-10 sm:px-5 sm:text-[11px]"
                >
                  <Smartphone aria-hidden="true" className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  Enable Live Compass
                </button>
              )}

              {isLiveCompassActive && vibrateBlockedByGesture && (
                <p className="mt-1.5 max-w-xs text-center text-[10.5px] leading-snug text-[#7D6542] sm:mt-2.5 sm:text-[11px]">
                  Tap once anywhere on screen to enable alignment vibration.
                </p>
              )}

              {isLiveCompassActive && !supportsVibration && (
                <p className="hidden max-w-xs text-center text-[11px] leading-snug text-[#7D6542] lg:mt-2.5 lg:block">
                  iPhone Safari does not allow websites to vibrate — golden lock + subtle chime will cue you on alignment.
                </p>
              )}

              {isUncalibrated && isLiveCompassActive && (
                <p className="mt-1.5 max-w-xs text-center text-[10.5px] text-[#7D6542] sm:mt-3 sm:text-xs">
                  Move phone gently in a figure-8 to calibrate compass.
                </p>
              )}
            </div>

            {/* Right: Shrine Details, Direction & Distance (no coordinates) */}
            <div className="min-w-0 space-y-2.5 sm:space-y-4 lg:space-y-5">
              <p className="hidden items-center gap-1.5 text-sm text-[#6B5D4D] lg:flex">
                <MapPin aria-hidden="true" className="h-4 w-4 shrink-0 text-[#9A783D]" />
                <span>
                  {selectedShrine.city}, {selectedShrine.state}
                </span>
              </p>

              <p className="hidden text-sm leading-relaxed text-[#5E5245] lg:block">
                {selectedShrine.sacredNote}
              </p>

              {/* Telemetry Metrics (Direction & Distance) */}
              <div className="grid grid-cols-2 gap-2 sm:gap-3">
                <div
                  className={`rounded-xl border p-2.5 transition-colors duration-300 sm:rounded-2xl sm:p-4 ${
                    turnGuidance.aligned && isLiveCompassActive && activeMetrics
                      ? 'border-[#C99436] bg-gradient-to-br from-[#FFFDF7] to-[#FAF0DA] shadow-[0_6px_20px_rgba(184,137,55,0.16)]'
                      : 'border-[#E8DEC9] bg-[#FAF5EB]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <p className="flex items-center gap-1 font-cinzel text-[9px] font-bold uppercase tracking-[0.12em] text-[#8C6D3B] sm:gap-1.5 sm:text-[10px] sm:tracking-[0.15em]">
                      <Navigation aria-hidden="true" className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                      <span>Direction</span>
                    </p>
                    {turnGuidance.aligned && isLiveCompassActive && activeMetrics && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-[#8C6D3B] px-1.5 py-0.5 font-cinzel text-[8px] font-bold uppercase tracking-wider text-white sm:px-2 sm:text-[9px]">
                        <CheckCircle2 aria-hidden="true" className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                        Locked
                      </span>
                    )}
                  </div>
                  {activeMetrics ? (
                    <>
                      <p className="mt-1 font-cormorant text-xl font-bold tabular-nums text-[#2A1D14] sm:mt-1.5 sm:text-3xl">
                        {Math.round(activeMetrics.bearingDegrees)}° {activeMetrics.cardinal.short}
                      </p>
                      <p className="truncate text-[10.5px] text-[#6B5D4D] sm:mt-0.5 sm:text-xs">
                        {turnGuidance.label || activeMetrics.cardinal.full}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="mt-1 font-cormorant text-lg font-bold text-[#6E6152] sm:mt-1.5 sm:text-2xl">—°</p>
                      <p className="truncate text-[10.5px] text-[#7D6E5D] sm:mt-0.5 sm:text-xs">
                        Allow GPS location
                      </p>
                    </>
                  )}
                </div>

                <div className="rounded-xl border border-[#E8DEC9] bg-[#FAF5EB] p-2.5 sm:rounded-2xl sm:p-4">
                  <p className="flex items-center gap-1 font-cinzel text-[9px] font-bold uppercase tracking-[0.12em] text-[#8C6D3B] sm:gap-1.5 sm:text-[10px] sm:tracking-[0.15em]">
                    <LocateFixed aria-hidden="true" className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                    <span>Distance</span>
                  </p>
                  {activeMetrics ? (
                    <>
                      <p className="mt-1 font-cormorant text-xl font-bold tabular-nums text-[#2A1D14] sm:mt-1.5 sm:text-3xl">
                        {formatDistanceLabel(activeMetrics.distanceKm)}
                      </p>
                      <p className="truncate text-[10.5px] text-[#6B5D4D] sm:mt-0.5 sm:text-xs">
                        {selectedShrine.city}, {selectedShrine.state}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="mt-1 font-cormorant text-lg font-bold text-[#6E6152] sm:mt-1.5 sm:text-2xl">— km</p>
                      <p className="truncate text-[10.5px] text-[#7D6E5D] sm:mt-0.5 sm:text-xs">
                        {selectedShrine.city}, {selectedShrine.state}
                      </p>
                    </>
                  )}
                </div>
              </div>

              {turnGuidance.aligned && isLiveCompassActive && activeMetrics && (
                <div
                  role="status"
                  aria-live="polite"
                  className="hidden items-center gap-2.5 rounded-2xl border border-[#C99436]/55 bg-[#FBF1DA] px-4 py-2.5 text-xs font-medium text-[#5F4112] lg:flex"
                >
                  <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0 text-[#9A7026]" />
                  <span>
                    Exact direction matched — {selectedShrine.name} is straight ahead ({Math.round(activeMetrics.bearingDegrees)}° {activeMetrics.cardinal.short}).
                  </span>
                </div>
              )}

              {(locationError || sensorMessage) && (
                <div className="space-y-1.5">
                  {locationError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl border border-[#E5C9A8] bg-[#FDF6EA] px-3 py-1.5 text-[11px] leading-snug text-[#6E4720] sm:py-2 sm:text-xs"
                    >
                      <ShieldAlert aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9A6828] sm:h-4 sm:w-4" />
                      <span>{locationError}</span>
                    </div>
                  )}

                  {sensorMessage && (
                    <p className="hidden text-xs leading-relaxed text-[#6D5F4E] lg:block">{sensorMessage}</p>
                  )}
                </div>
              )}
            </div>
          </div>
          )}
        </section>

        <p className="mx-auto hidden max-w-2xl text-center text-xs leading-relaxed text-[#7E7264] lg:block">
          Displays verified geographical straight-line distance and true-north bearing using your device GPS and compass sensors when supported.
        </p>
      </div>
    </div>
  );
};
