import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  ChevronDown,
  Globe,
  Info,
  Map,
  MapPin,
  Mic,
  Play,
  User,
  UserRound,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { createOmAmbience, OmAmbienceController } from '../utils/omAmbience';
import {
  GENDER_OPTIONS,
  INDIAN_STATES_AND_UTS,
  SANKALP_COUNTRIES,
  SANKALP_LANG_STORAGE_KEY,
  SANKALP_STEP1_STORAGE_KEY,
  SankalpGender,
  SankalpLanguage,
  SankalpStep1Data,
} from '../data/sankalpLocations';
import { getSankalpCopy } from '../data/sankalpCopy';
import { SankalpMantraStep, SankalpRecordingResult } from '../components/sankalp/SankalpMantraStep';
import { SankalpPaymentStep } from '../components/sankalp/SankalpPaymentStep';
import { SankalpAuthModal } from '../components/sankalp/SankalpAuthModal';
import { useAuth } from '../context/AuthContext';
import {
  markSankalpLocallyCompleted,
  sankalpService,
  VerifySankalpPaymentResponse,
} from '../services/sankalpService';

interface SankalpPreLandingPageProps {
  onProceedToLanding: (savedData?: SankalpStep1Data) => void;
  unpaidStatusConfirmed?: boolean;
}

type SankalpStepNumber = 1 | 2 | 3;

const GENDERS: readonly SankalpGender[] = ['पुरुष', 'महिला', 'अन्य'];

const getGlassInputClass = (hasError?: boolean, extraPadding = 'px-3'): string =>
  `min-h-9 w-full rounded-lg border ${extraPadding} py-1.5 text-sm font-medium text-[#24130A] placeholder:font-medium placeholder:text-[#3A1E0E]/80 backdrop-blur-sm outline-none transition focus:bg-white/35 focus:ring-2 focus:ring-[#6B1A0D]/20 sm:min-h-10 sm:py-2 ${
    hasError
      ? 'border-[#B83222] bg-[#FDF4F2]/40'
      : 'border-white/75 bg-white/15 hover:bg-white/25 focus:border-[#7E2110]/70'
  }`;

const LotusEmblem: React.FC<{ className?: string }> = ({ className = 'h-4 w-6' }) => (
  <svg aria-hidden="true" viewBox="0 0 32 22" className={className} fill="none">
    <path
      d="M16 3C14 7.5 13.7 11.6 16 15.8C18.3 11.6 18 7.5 16 3Z"
      fill="#C9913B"
      fillOpacity="0.85"
      stroke="#8D5817"
      strokeWidth="0.9"
    />
    <path
      d="M16 15.8C12 14.5 9.6 11 8.8 7.5C11.7 8.4 13.8 11 16 15.8Z"
      fill="#D7A755"
      fillOpacity="0.8"
      stroke="#8D5817"
      strokeWidth="0.9"
    />
    <path
      d="M16 15.8C20 14.5 22.4 11 23.2 7.5C20.3 8.4 18.2 11 16 15.8Z"
      fill="#D7A755"
      fillOpacity="0.8"
      stroke="#8D5817"
      strokeWidth="0.9"
    />
    <path
      d="M16 16C11.3 16.3 7.7 14.9 5.5 12.7C8 12 11.8 13.1 16 16Z"
      fill="#E1B970"
      fillOpacity="0.75"
      stroke="#8D5817"
      strokeWidth="0.85"
    />
    <path
      d="M16 16C20.7 16.3 24.3 14.9 26.5 12.7C24 12 20.2 13.1 16 16Z"
      fill="#E1B970"
      fillOpacity="0.75"
      stroke="#8D5817"
      strokeWidth="0.85"
    />
  </svg>
);

const ScrollSwirl: React.FC<{ flip?: boolean; className?: string }> = ({
  flip = false,
  className = 'h-4 w-9',
}) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 44 16"
    fill="none"
    className={`text-[#C5984C] ${flip ? 'scale-x-[-1]' : ''} ${className}`}
  >
    <path
      d="M2 8C7 8 10 4 15 4C18 4 19.5 6.5 18 8.5C16.8 10.2 14.2 9.8 14.2 7.8C14.2 6.2 16 5.4 17.5 6.2M20 8H42"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
    />
    <circle cx="4" cy="8" r="1.3" fill="currentColor" />
  </svg>
);

const MandalaCornerWatermark: React.FC<{ side: 'left' | 'right' }> = ({ side }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 120 120"
    fill="none"
    className={`pointer-events-none absolute bottom-0 h-32 w-32 text-[#B78B45]/[0.11] sm:h-40 sm:w-40 ${
      side === 'left' ? 'left-0' : 'right-0 scale-x-[-1]'
    }`}
  >
    <circle cx="0" cy="120" r="95" stroke="currentColor" strokeWidth="1.2" />
    <circle cx="0" cy="120" r="72" stroke="currentColor" strokeWidth="1.1" strokeDasharray="3 3" />
    <circle cx="0" cy="120" r="48" stroke="currentColor" strokeWidth="1.2" />
    {Array.from({ length: 10 }, (_, idx) => {
      const deg = idx * 9;
      return (
        <ellipse
          key={deg}
          cx="0"
          cy="60"
          rx="10"
          ry="28"
          stroke="currentColor"
          strokeWidth="1"
          transform={`rotate(${deg} 0 120)`}
        />
      );
    })}
  </svg>
);

const TempleLotusOmCrest: React.FC<{ logoRef: React.Ref<HTMLImageElement> }> = ({ logoRef }) => (
  <div className="pointer-events-none relative z-30 flex items-center justify-center">
    {/* Radiant sunburst beams emanating directly from behind the Om logo */}
    <div
      aria-hidden="true"
      className="absolute h-44 w-44 rounded-full opacity-75 blur-[2px] sm:h-52 sm:w-52"
      style={{
        background:
          'repeating-conic-gradient(from 0deg, rgba(255,244,194,0.42) 0deg 6deg, rgba(255,220,130,0) 6deg 18deg)',
        maskImage: 'radial-gradient(circle, rgba(0,0,0,1) 18%, rgba(0,0,0,0) 70%)',
        WebkitMaskImage: 'radial-gradient(circle, rgba(0,0,0,1) 18%, rgba(0,0,0,0) 70%)',
      }}
    />
    <div
      aria-hidden="true"
      className="absolute h-28 w-28 rounded-full bg-[#FFF0A8]/85 blur-xl sm:h-32 sm:w-32"
    />
    <img
      ref={logoRef}
      src="/parrot-cards-om-logo.png"
      alt=""
      aria-hidden="true"
      className="relative h-[70px] w-[70px] rounded-full object-contain drop-shadow-[0_4px_18px_rgba(255,224,130,0.85)] sm:h-[82px] sm:w-[82px]"
    />
  </div>
);

const SANKALP_BACKGROUND_SIZE = { width: 1365, height: 768 };
const SANKALP_SUN_CENTER = { x: 686, y: 137 };

const ARCH_CLIP_POLYGON =
  'polygon(0% 100%, 0.4% 84%, 1.2% 72%, 2.5% 63%, 4% 60%, 11.7% 60%, 17% 55%, 22.5% 42%, 26.5% 32%, 30.3% 31%, 35% 30%, 39.3% 16%, 44.5% 4%, 50% 1.5%, 55.5% 4%, 60.7% 16%, 65% 30%, 69.7% 31%, 73.5% 32%, 77.5% 42%, 83% 55%, 88.3% 60%, 96% 60%, 97.5% 63%, 98.8% 72%, 99.6% 84%, 100% 100%)';

const TempleArchTopCap: React.FC = () => (
  <div className="pointer-events-none relative h-11 w-full sm:h-[58px]">
    {/* True frosted crystal glass layer inside scalloped arch silhouette */}
    <div
      aria-hidden="true"
      className="h-full w-full bg-[linear-gradient(180deg,rgba(255,252,244,0.44)_0%,rgba(255,248,236,0.34)_100%)] backdrop-blur-[14px] backdrop-saturate-125"
      style={{ clipPath: ARCH_CLIP_POLYGON }}
    />
    {/* Crisp crystal outer rim stroke with subtle gold inner highlight */}
    <svg
      aria-hidden="true"
      viewBox="0 0 700 68"
      preserveAspectRatio="none"
      className="absolute inset-0 h-full w-full"
    >
      <path
        d="M1 68 L1 62 Q1 41 22 41 L82 41 Q125 41 158 29 Q182 19 212 21 Q245 23 275 11 Q312 1 350 1 Q388 1 425 11 Q455 23 488 21 Q518 19 542 29 Q575 41 618 41 L678 41 Q699 41 699 62 L699 68"
        fill="none"
        stroke="rgba(255,255,255,0.78)"
        strokeWidth="2.4"
      />
      <path
        d="M10 68 L10 62 Q10 49 24 49 L86 49 Q127 49 160 36 Q184 26 214 29 Q247 31 278 18 Q313 9 350 9 Q387 9 422 18 Q453 31 486 29 Q516 26 540 36 Q573 49 614 49 L676 49 Q690 49 690 62 L690 68"
        fill="none"
        stroke="rgba(255,255,255,0.52)"
        strokeWidth="1.1"
      />
    </svg>
  </div>
);

const SectionHeaderLine: React.FC<{
  icon: React.ReactNode;
  title: string;
}> = ({ icon, title }) => (
  <div className="mb-3.5 flex items-center justify-center gap-3">
    <span aria-hidden="true" className="h-px flex-1 max-w-[140px] bg-gradient-to-r from-transparent to-[#D5B57B]" />
    <h2 className="flex items-center gap-2 font-devanagari-serif text-[16px] font-bold text-[#4D1409] sm:text-[18px]">
      {icon}
      <span>{title}</span>
    </h2>
    <span aria-hidden="true" className="h-px flex-1 max-w-[140px] bg-gradient-to-l from-transparent to-[#D5B57B]" />
  </div>
);

const GenderIcon: React.FC = () => (
  <svg aria-hidden="true" viewBox="0 0 18 18" className="h-3.5 w-3.5 text-[#8A541C]" fill="none">
    <circle cx="7.5" cy="10.5" r="3.6" stroke="currentColor" strokeWidth="1.4" />
    <path d="M10.2 7.8L14.5 3.5M11.5 3.5H14.5V6.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

interface FormErrors {
  fullName?: string;
  fatherName?: string;
  country?: string;
  state?: string;
  city?: string;
}

function loadSavedStep1(): SankalpStep1Data {
  try {
    const raw = window.sessionStorage.getItem(SANKALP_STEP1_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SankalpStep1Data>;
      return {
        fullName: parsed.fullName ?? '',
        fatherName: parsed.fatherName ?? '',
        gender: parsed.gender && GENDERS.includes(parsed.gender) ? parsed.gender : 'पुरुष',
        gotra: parsed.gotra ?? '',
        country: parsed.country || 'भारत',
        state: parsed.state ?? '',
        city: parsed.city ?? '',
      };
    }
  } catch {
    // Ignore malformed sessionStorage safely
  }

  return {
    fullName: '',
    fatherName: '',
    gender: 'पुरुष',
    gotra: '',
    country: 'भारत',
    state: '',
    city: '',
  };
}

function loadSavedLanguage(): SankalpLanguage {
  try {
    const saved = window.sessionStorage.getItem(SANKALP_LANG_STORAGE_KEY);
    if (saved === 'hi' || saved === 'en') return saved;
  } catch {
    // ignore
  }
  return 'en';
}

export const SankalpPreLandingPage: React.FC<SankalpPreLandingPageProps> = ({
  onProceedToLanding,
  unpaidStatusConfirmed = false,
}) => {
  const [lang, setLang] = useState<SankalpLanguage>(() => loadSavedLanguage());
  const [currentStep, setCurrentStep] = useState<SankalpStepNumber>(1);
  const [detailStepIndex, setDetailStepIndex] = useState<number>(0);
  const [formData, setFormData] = useState<SankalpStep1Data>(() => loadSavedStep1());
  const [savedRecording, setSavedRecording] = useState<SankalpRecordingResult | null>(null);
  const [paidReceipt, setPaidReceipt] = useState<VerifySankalpPaymentResponse | null>(null);
  const [errors, setErrors] = useState<FormErrors>({});
  const detailStepBoxRef = useRef<HTMLDivElement>(null);
  const registrationCardRef = useRef<HTMLElement>(null);
  const omCrestLogoRef = useRef<HTMLImageElement>(null);
  const backgroundImageRef = useRef<HTMLDivElement>(null);

  const { isAuthenticated, user, logout } = useAuth();
  const [quickLoginOpen, setQuickLoginOpen] = useState(false);
  const [checkingQuickLogin, setCheckingQuickLogin] = useState(false);
  const [quickLoginUnpaid, setQuickLoginUnpaid] = useState(false);
  const [omSoundEnabled, setOmSoundEnabled] = useState(true);
  const [omActuallyPlaying, setOmActuallyPlaying] = useState(false);
  const omAmbienceRef = useRef<OmAmbienceController | null>(null);

  useLayoutEffect(() => {
    const card = registrationCardRef.current;
    const logo = omCrestLogoRef.current;
    const background = backgroundImageRef.current;
    if (!card || !logo || !background) return;

    let appliedTop = 0;
    let appliedLeft = 0;
    let frame = 0;
    const alignLogoWithSun = () => {
      const bounds = background.getBoundingClientRect();
      const scale = Math.max(
        bounds.width / SANKALP_BACKGROUND_SIZE.width,
        bounds.height / SANKALP_BACKGROUND_SIZE.height,
      );
      const sunCenterX =
        bounds.left + bounds.width / 2 +
        (SANKALP_SUN_CENTER.x - SANKALP_BACKGROUND_SIZE.width / 2) * scale;
      const sunCenterY =
        bounds.top + bounds.height / 2 +
        (SANKALP_SUN_CENTER.y - SANKALP_BACKGROUND_SIZE.height / 2) * scale;
      const logoBounds = logo.getBoundingClientRect();
      const logoCenterX = logoBounds.left + logoBounds.width / 2;
      const logoCenterY = logoBounds.top + logoBounds.height / 2;
      appliedLeft += sunCenterX - logoCenterX;
      appliedTop += sunCenterY - logoCenterY;
      card.style.left = `${appliedLeft}px`;
      card.style.top = `${appliedTop}px`;
    };
    const scheduleAlignment = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(alignLogoWithSun);
    };

    const resizeObserver = new ResizeObserver(scheduleAlignment);
    resizeObserver.observe(card);
    resizeObserver.observe(background);
    window.addEventListener('resize', scheduleAlignment);
    alignLogoWithSun();

    return () => {
      window.cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      window.removeEventListener('resize', scheduleAlignment);
      card.style.left = '';
      card.style.top = '';
    };
  }, []);

  useEffect(() => {
    const controller = createOmAmbience();
    omAmbienceRef.current = controller;
    if (controller.isPlaying()) {
      setOmActuallyPlaying(true);
    }
    return () => {
      controller.dispose();
      omAmbienceRef.current = null;
    };
  }, []);

  useEffect(() => {
    const controller = omAmbienceRef.current;
    if (!controller) return;

    if (!omSoundEnabled) {
      controller.pause();
      setOmActuallyPlaying(false);
      return;
    }

    let cancelled = false;
    let gestureCleanup: (() => void) | null = null;

    const detachGestureUnlock = () => {
      if (gestureCleanup) {
        gestureCleanup();
        gestureCleanup = null;
      }
    };

    const tryStart = async () => {
      const started = await controller.start();
      if (!cancelled) {
        setOmActuallyPlaying(started);
      }
      if (started) {
        detachGestureUnlock();
      }
      return started;
    };

    const unlockOnGesture = (event: Event) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest?.('[data-om-toggle="true"]')) {
        return;
      }
      void tryStart();
    };

    // Attach synchronously right on mount so even an immediate first touch/tap unlocks in 0ms
    const events: Array<keyof WindowEventMap> = [
      'pointerdown',
      'pointerup',
      'touchstart',
      'touchend',
      'click',
      'keydown',
    ];
    events.forEach((evt) => window.addEventListener(evt, unlockOnGesture, { passive: true }));
    gestureCleanup = () => {
      events.forEach((evt) => window.removeEventListener(evt, unlockOnGesture));
    };

    void tryStart();

    return () => {
      cancelled = true;
      detachGestureUnlock();
    };
  }, [omSoundEnabled]);

  const toggleOmSound = () => {
    const controller = omAmbienceRef.current;
    if (omSoundEnabled) {
      setOmSoundEnabled(false);
      controller?.pause();
      setOmActuallyPlaying(false);
      return;
    }
    setOmSoundEnabled(true);
    void controller?.start().then((started) => {
      if (started) {
        setOmActuallyPlaying(true);
      }
    });
  };

  const copy = getSankalpCopy(lang);
  const steps = useMemo(
    () => [
      { num: 1 as const, label: copy.stepLabels[0] },
      { num: 2 as const, label: copy.stepLabels[1] },
      { num: 3 as const, label: copy.stepLabels[2] },
    ],
    [copy],
  );

  useEffect(() => {
    document.title = copy.pageTitle;
    try {
      window.sessionStorage.setItem(SANKALP_LANG_STORAGE_KEY, lang);
    } catch {
      // ignore
    }
  }, [copy.pageTitle, lang]);

  useEffect(() => {
    return () => {
      if (savedRecording?.audioUrl) {
        URL.revokeObjectURL(savedRecording.audioUrl);
      }
    };
  }, [savedRecording]);

  const updateField = <K extends keyof SankalpStep1Data>(field: K, value: SankalpStep1Data[K]) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
      ...(field === 'country' && value !== prev.country ? { state: '' } : {}),
    }));
    if (field in errors) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const TOTAL_DETAIL_STEPS = 6;

  const focusActiveDetailInput = () => {
    window.requestAnimationFrame(() => {
      const target = detailStepBoxRef.current?.querySelector<HTMLElement>(
        'input:not([type="radio"]), select',
      );
      target?.focus();
    });
  };

  const goToDetailStep = (nextIndex: number) => {
    setDetailStepIndex(Math.max(0, Math.min(TOTAL_DETAIL_STEPS - 1, nextIndex)));
    focusActiveDetailInput();
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const nextErrors: FormErrors = {};

    if (detailStepIndex === 0 && !formData.fullName.trim()) {
      nextErrors.fullName = copy.errors.fullName;
    } else if (detailStepIndex === 1 && !formData.fatherName.trim()) {
      nextErrors.fatherName = copy.errors.fatherName;
    } else if (detailStepIndex === 3 && !formData.country.trim()) {
      nextErrors.country = copy.errors.country;
    } else if (detailStepIndex === 4 && !formData.state.trim()) {
      nextErrors.state = formData.country === 'भारत' ? copy.errors.stateSelect : copy.errors.stateInput;
    } else if (detailStepIndex === 5 && !formData.city.trim()) {
      nextErrors.city = copy.errors.city;
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    if (detailStepIndex < TOTAL_DETAIL_STEPS - 1) {
      goToDetailStep(detailStepIndex + 1);
      return;
    }

    const cleaned: SankalpStep1Data = {
      fullName: formData.fullName.trim(),
      fatherName: formData.fatherName.trim(),
      gender: formData.gender,
      gotra: '',
      country: formData.country.trim(),
      state: formData.state.trim(),
      city: formData.city.trim(),
    };

    try {
      window.sessionStorage.setItem(SANKALP_STEP1_STORAGE_KEY, JSON.stringify(cleaned));
    } catch {
      // Ignore storage failures in private browsing
    }

    setFormData(cleaned);
    setCurrentStep(2);
  };

  const handleSkipToLanding = () => {
    markSankalpLocallyCompleted();
    onProceedToLanding();
  };

  const handleRecordingSubmitted = (recording: SankalpRecordingResult) => {
    setSavedRecording(recording);
    setCurrentStep(3);
  };

  const handleFinishToLanding = () => {
    markSankalpLocallyCompleted();
    onProceedToLanding(formData);
  };

  const handleQuickLoginAuthenticated = async () => {
    setQuickLoginOpen(false);
    setCheckingQuickLogin(true);
    setQuickLoginUnpaid(false);
    try {
      const status = await sankalpService.getMyStatus();
      if (status?.hasPaid) {
        markSankalpLocallyCompleted();
        onProceedToLanding(formData);
        return;
      }
      setQuickLoginUnpaid(true);
    } catch {
      setQuickLoginUnpaid(true);
    } finally {
      setCheckingQuickLogin(false);
    }
  };

  const resolvedUnpaidNotice =
    isAuthenticated && (quickLoginUnpaid || unpaidStatusConfirmed)
      ? user?.email
        ? copy.unpaidAccountNoteForEmail(user.email)
        : copy.unpaidAccountNote
      : null;

  const isIndia = formData.country === 'भारत';

  return (
    <div className="sankalp-registration-page relative flex min-h-[100dvh] w-full flex-col items-center justify-start overflow-x-hidden bg-[#E6D4B8] px-3 pb-8 pt-[106px] font-devanagari text-[#3A2416] sm:justify-center sm:px-6 sm:pb-10 sm:pt-12">
      {/* Temple sunrise backdrop (identical desktop artwork across all viewports) */}
      <div
        ref={backgroundImageRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[url('/sankalp_mandir_sunrise_bg.jpg')] bg-cover bg-center bg-no-repeat"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#FFF9EC]/5 via-transparent to-[#2D180A]/18"
      />

      {/* Top Bar: fixed top glass navbar on mobile; split corner pills on sm+ */}
      <header className="fixed inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-40 flex items-center justify-between gap-2 rounded-full border border-white/75 bg-white/30 px-2.5 py-1.5 shadow-[0_8px_24px_rgba(72,42,14,0.16)] backdrop-blur-md sm:pointer-events-none sm:inset-x-0 sm:top-5 sm:rounded-none sm:border-0 sm:bg-transparent sm:px-6 sm:py-0 sm:shadow-none sm:backdrop-blur-none">
        {/* Left: Website Logo + kp52 Brand */}
        <div className="inline-flex items-center gap-2 pl-0.5 sm:pointer-events-auto sm:rounded-full sm:border sm:border-white/75 sm:bg-white/30 sm:px-3.5 sm:py-1.5 sm:shadow-[0_6px_18px_rgba(72,42,14,0.16)] sm:backdrop-blur-md">
          <img
            src="/parrot-cards-om-logo.png"
            alt="kp52 logo"
            className="h-7 w-7 shrink-0 rounded-full object-contain ring-1 ring-[#D4A75A]/60"
          />
          <span className="font-cinzel text-[15px] font-bold uppercase leading-none tracking-[0.09em] text-[#4D1409]">
            kp52
          </span>
        </div>

        {/* Right: Om Sound Toggle + English / हिन्दी Switcher */}
        <div className="flex items-center gap-1.5 sm:pointer-events-auto sm:gap-2.5">
          <button
            type="button"
            data-om-toggle="true"
            onClick={toggleOmSound}
            aria-pressed={omSoundEnabled}
            aria-label={omSoundEnabled ? copy.omSoundAriaOn : copy.omSoundAriaOff}
            className="relative inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/70 bg-white/25 text-xs font-semibold text-[#4D1409] shadow-sm transition hover:bg-white/45 sm:h-auto sm:w-auto sm:gap-1.5 sm:border-white/75 sm:px-3 sm:py-1.5 sm:shadow-[0_6px_18px_rgba(72,42,14,0.16)] sm:backdrop-blur-md"
          >
            {omSoundEnabled ? (
              <>
                <Volume2 aria-hidden="true" className="h-4 w-4 text-[#7E2110] sm:h-3.5 sm:w-3.5" />
                <span className="hidden sm:inline">{copy.omSoundOn}</span>
                {omActuallyPlaying && (
                  <span
                    aria-hidden="true"
                    className="absolute right-1.5 top-1.5 h-1.5 w-1.5 animate-pulse rounded-full bg-[#7E2110] sm:static"
                  />
                )}
              </>
            ) : (
              <>
                <VolumeX aria-hidden="true" className="h-4 w-4 text-[#5A3A24] sm:h-3.5 sm:w-3.5" />
                <span className="hidden text-[#5A3A24] sm:inline">{copy.omSoundOff}</span>
              </>
            )}
          </button>

          <div
            role="group"
            aria-label="Page language"
            className="inline-flex rounded-full border border-white/70 bg-white/25 p-0.5 text-[11px] font-semibold shadow-sm sm:border-white/75 sm:text-xs sm:shadow-[0_6px_18px_rgba(72,42,14,0.16)] sm:backdrop-blur-md"
          >
            <button
              type="button"
              aria-pressed={lang === 'en'}
              onClick={() => setLang('en')}
              className={`rounded-full px-3 py-1 transition sm:px-3.5 ${
                lang === 'en'
                  ? 'bg-gradient-to-b from-[#7E2110] to-[#521006] text-white shadow-sm'
                  : 'text-[#5A3A24] hover:text-[#3A160B]'
              }`}
            >
              English
            </button>
            <button
              type="button"
              aria-pressed={lang === 'hi'}
              onClick={() => setLang('hi')}
              className={`rounded-full px-3 py-1 transition sm:px-3.5 ${
                lang === 'hi'
                  ? 'bg-gradient-to-b from-[#7E2110] to-[#521006] text-white shadow-sm'
                  : 'text-[#5A3A24] hover:text-[#3A160B]'
              }`}
            >
              हिन्दी
            </button>
          </div>

          <button
            type="button"
            onClick={handleSkipToLanding}
            className="hidden items-center gap-1.5 rounded-full border border-white/75 bg-white/35 px-3.5 py-1.5 text-xs font-semibold text-[#4D1409] shadow-[0_6px_18px_rgba(72,42,14,0.16)] backdrop-blur-md transition hover:bg-white/55 sm:inline-flex"
          >
            <span>{copy.skipBtn}</span>
            <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* Central Crystal Frosted-Glass Temple-Arch Card */}
      <main
        ref={registrationCardRef}
        className={`sankalp-registration-card relative z-10 mt-1 w-full max-w-[680px] sm:mt-8 ${
          currentStep === 2 ? 'sankalp-registration-card--mantra' : ''
        }`}
      >
        {/* Crown Lotus Om Seal */}
        <div className="-mb-7 flex justify-center sm:-mb-11">
          <TempleLotusOmCrest logoRef={omCrestLogoRef} />
        </div>

        {/* Ornate Temple Archway Top Edge */}
        <TempleArchTopCap />

        <section
          aria-labelledby="sankalp-heading"
          className="relative overflow-hidden rounded-b-[20px] border-x-[2px] border-b-[2px] border-white/75 bg-[linear-gradient(180deg,rgba(255,248,236,0.34)_0%,rgba(253,242,222,0.26)_55%,rgba(250,235,208,0.34)_100%)] px-4 pb-6 pt-1.5 shadow-[0_26px_70px_rgba(52,28,10,0.28),inset_0_0_24px_rgba(255,250,235,0.35)] backdrop-blur-[14px] backdrop-saturate-125 sm:px-10 sm:pb-8 sm:pt-2"
        >
          {/* Inner subtle crystal rim line */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-[9px] bottom-[9px] top-0 rounded-b-[14px] border-x border-b border-white/55"
          />

          <MandalaCornerWatermark side="left" />
          <MandalaCornerWatermark side="right" />

          {/* Header & Intro Subtitle */}
          <header className="relative z-10 text-center">
            <div className="flex items-center justify-center gap-2 sm:gap-2.5">
              <ScrollSwirl className="hidden h-4 w-8 shrink-0 sm:block" />
              <h1
                id="sankalp-heading"
                className="font-devanagari-serif text-[19.5px] font-bold leading-snug text-[#4D1409] drop-shadow-[0_1px_0_rgba(255,255,255,0.65)] sm:text-[27px]"
              >
                <span aria-hidden="true" className="mr-1.5 text-[#8B5D22]">॥</span>
                {currentStep === 1
                  ? copy.step1Title
                  : currentStep === 2
                    ? copy.step2Title
                    : copy.step3Title}
                <span aria-hidden="true" className="ml-1.5 text-[#8B5D22]">॥</span>
              </h1>
              <ScrollSwirl flip className="hidden h-4 w-9 sm:block" />
            </div>
            {currentStep === 3 && (
              <p className="mx-auto mt-1.5 max-w-lg text-[12.5px] font-medium leading-snug text-[#3A2112] drop-shadow-[0_1px_0_rgba(255,255,255,0.55)] sm:mt-2 sm:text-[15px] sm:leading-relaxed">
                {copy.step3SubtitleLine1}
              </p>
            )}

            {currentStep === 1 && !isAuthenticated && (
              <div className="mt-2.5 flex justify-center">
                <button
                  type="button"
                  disabled={checkingQuickLogin}
                  onClick={() => setQuickLoginOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/80 bg-white/35 px-3.5 py-1 text-[11.5px] font-semibold text-[#5C1709] shadow-sm backdrop-blur-sm transition hover:bg-white/55 disabled:opacity-60 sm:text-xs"
                >
                  <span>
                    {checkingQuickLogin ? copy.checkingPaidStatus : copy.returningUserLoginBtn}
                  </span>
                  <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            {resolvedUnpaidNotice && currentStep === 1 && (
              <div
                role="status"
                className="mx-auto mt-2.5 flex max-w-md flex-col items-center gap-1.5 rounded-xl border border-[#D4B06D]/75 bg-white/60 px-3.5 py-2 text-xs font-medium text-[#54160A] shadow-sm backdrop-blur-sm sm:flex-row sm:justify-between sm:text-left"
              >
                <span>{resolvedUnpaidNotice}</span>
                {isAuthenticated && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuickLoginUnpaid(false);
                      void logout().then(() => setQuickLoginOpen(true));
                    }}
                    className="shrink-0 rounded-full border border-[#6B1A0D]/30 bg-white/85 px-2.5 py-0.5 text-[11px] font-semibold text-[#5C1709] transition hover:bg-white"
                  >
                    {copy.switchAccountBtn}
                  </button>
                )}
              </div>
            )}
          </header>

          {/* 3-Step Icon Progress Stepper */}
          <nav
            aria-label={copy.stepsAriaLabel}
            className="relative z-10 mx-auto my-3.5 max-w-lg sm:my-6"
          >
            <ol className="relative grid grid-cols-3 items-start">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-[18%] right-[18%] top-[18px] h-[1.5px] bg-[#C8A367]/75 sm:top-[20px]"
              />
              {currentStep >= 2 && (
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute left-[18%] top-[18px] h-[1.5px] bg-[#6B1A0D] transition-all sm:top-[20px] ${
                    currentStep === 3 ? 'right-[18%]' : 'w-[32%]'
                  }`}
                />
              )}
              {steps.map((step) => {
                const isCompleted = step.num < currentStep;
                const isActive = step.num === currentStep;
                const StepIcon = step.num === 1 ? User : step.num === 2 ? Mic : Play;
                return (
                  <li key={step.num} className="relative z-10 flex flex-col items-center gap-1 text-center sm:gap-1.5">
                    <button
                      type="button"
                      disabled={!isCompleted}
                      onClick={() => {
                        if (isCompleted) setCurrentStep(step.num);
                      }}
                      aria-current={isActive ? 'step' : undefined}
                      className={`flex h-9 w-9 items-center justify-center rounded-full transition sm:h-10 sm:w-10 ${
                        isActive
                          ? 'border border-[#E3BE75] bg-gradient-to-b from-[#7E2110] to-[#4A0D04] text-white ring-4 ring-white/55 shadow-[0_6px_16px_rgba(92,20,8,0.35)]'
                          : isCompleted
                            ? 'border border-[#DFBA72] bg-[#6B1A0D] text-white shadow-sm'
                            : 'border border-white/80 bg-white/55 text-[#6D4115] backdrop-blur-sm'
                      } ${isCompleted ? 'cursor-pointer hover:brightness-110' : 'cursor-default'}`}
                    >
                      {isCompleted ? (
                        <Check aria-hidden="true" className="h-4 w-4 stroke-[2.6]" />
                      ) : (
                        <StepIcon
                          aria-hidden="true"
                          className={`h-4 w-4 ${step.num === 3 ? 'translate-x-[1px] fill-current' : ''}`}
                        />
                      )}
                    </button>
                    <span
                      className={`text-[11px] sm:text-[13.5px] ${
                        isActive
                          ? 'font-bold text-[#4D1409]'
                          : isCompleted
                            ? 'font-semibold text-[#6B1A0D]'
                            : 'font-semibold text-[#422817]'
                      }`}
                    >
                      {step.num}. {step.label}
                    </span>
                  </li>
                );
              })}
            </ol>
          </nav>

          {currentStep === 2 ? (
            <div className="relative z-10">
              <SankalpMantraStep
                lang={lang}
                step1Data={formData}
                existingRecording={savedRecording}
                onBack={() => setCurrentStep(1)}
                onSubmitRecording={handleRecordingSubmitted}
              />
            </div>
          ) : currentStep === 3 ? (
            <div className="relative z-10">
              <SankalpPaymentStep
                lang={lang}
                step1Data={formData}
                recording={savedRecording}
                paidReceipt={paidReceipt}
                onBackToStep2={() => setCurrentStep(2)}
                onPaymentSuccess={(receipt) => {
                  markSankalpLocallyCompleted();
                  setPaidReceipt(receipt);
                }}
                onEnterWebsite={handleFinishToLanding}
              />
            </div>
          ) : (
            /* Step 1 Form — One Question at a Time */
            <form onSubmit={handleSubmit} noValidate className="relative z-10 mx-auto max-w-md space-y-5 pt-1">
              {/* Section Heading + Sub-step Progress */}
              <div>
                <SectionHeaderLine
                  icon={
                    detailStepIndex < 3 ? (
                      <LotusEmblem className="h-4 w-6 shrink-0" />
                    ) : (
                      <MapPin aria-hidden="true" className="h-4 w-4 text-[#A06020]" strokeWidth={2} />
                    )
                  }
                  title={detailStepIndex < 3 ? copy.personalDetailsHeading : copy.residenceHeading}
                />

                <div className="mb-3 flex items-center justify-between text-[11.5px] font-semibold text-[#6D3B16]">
                  <span>{copy.questionProgress(detailStepIndex + 1, TOTAL_DETAIL_STEPS)}</span>
                  <div className="flex items-center gap-1" aria-hidden="true">
                    {Array.from({ length: TOTAL_DETAIL_STEPS }, (_, idx) => (
                      <span
                        key={idx}
                        className={`h-1.5 rounded-full transition-all ${
                          idx === detailStepIndex
                            ? 'w-5 bg-[#6B1A0D]'
                            : idx < detailStepIndex
                              ? 'w-2 bg-[#A06020]/75'
                              : 'w-2 bg-white/60'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Active Single Question Field */}
              <div ref={detailStepBoxRef} className="min-h-[88px]">
                {detailStepIndex === 0 && (
                  <div>
                    <label
                      htmlFor="sankalp-full-name"
                      className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-[#3D2012]"
                    >
                      <User aria-hidden="true" className="h-4 w-4 text-[#8A541C]" />
                      <span>
                        {copy.fullNameLabel} <span className="text-[#B83222]">*</span>
                      </span>
                    </label>
                    <input
                      id="sankalp-full-name"
                      type="text"
                      required
                      value={formData.fullName}
                      onChange={(e) => updateField('fullName', e.target.value)}
                      placeholder={copy.fullNamePlaceholder}
                      aria-invalid={Boolean(errors.fullName)}
                      className={`${getGlassInputClass(Boolean(errors.fullName), 'px-4')} min-h-11 text-[15px] sm:min-h-11`}
                    />
                    {errors.fullName && (
                      <p role="alert" className="mt-1.5 text-xs font-medium text-[#A33728]">
                        {errors.fullName}
                      </p>
                    )}
                  </div>
                )}

                {detailStepIndex === 1 && (
                  <div>
                    <label
                      htmlFor="sankalp-father-name"
                      className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-[#3D2012]"
                    >
                      <UserRound aria-hidden="true" className="h-4 w-4 text-[#8A541C]" />
                      <span>
                        {copy.fatherNameLabel} <span className="text-[#B83222]">*</span>
                      </span>
                    </label>
                    <input
                      id="sankalp-father-name"
                      type="text"
                      required
                      value={formData.fatherName}
                      onChange={(e) => updateField('fatherName', e.target.value)}
                      placeholder={copy.fatherNamePlaceholder}
                      aria-invalid={Boolean(errors.fatherName)}
                      className={`${getGlassInputClass(Boolean(errors.fatherName), 'px-4')} min-h-11 text-[15px] sm:min-h-11`}
                    />
                    {errors.fatherName && (
                      <p role="alert" className="mt-1.5 text-xs font-medium text-[#A33728]">
                        {errors.fatherName}
                      </p>
                    )}
                  </div>
                )}

                {detailStepIndex === 2 && (
                  <div>
                    <span className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-[#3D2012]">
                      <GenderIcon />
                      <span>
                        {copy.genderLabel} <span className="text-[#B83222]">*</span>
                      </span>
                    </span>
                    <div
                      role="radiogroup"
                      aria-label={copy.genderLabel}
                      className="grid grid-cols-3 gap-2.5 pt-0.5"
                    >
                      {GENDER_OPTIONS.map((option) => {
                        const checked = formData.gender === option.value;
                        return (
                          <label
                            key={option.value}
                            className={`flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm transition ${
                              checked
                                ? 'border-[#6B1A0D] bg-white/55 font-semibold text-[#4D1409] shadow-sm ring-1 ring-[#6B1A0D]/30'
                                : 'border-white/75 bg-white/20 font-medium text-[#382012] hover:bg-white/35'
                            }`}
                          >
                            <input
                              type="radio"
                              name="sankalp-gender"
                              value={option.value}
                              checked={checked}
                              onChange={() => updateField('gender', option.value)}
                              className="sr-only"
                            />
                            <span
                              aria-hidden="true"
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition ${
                                checked ? 'border-[#6B1A0D] bg-white/85' : 'border-[#7A5428] bg-white/30'
                              }`}
                            >
                              {checked && <span className="h-2 w-2 rounded-full bg-[#6B1A0D]" />}
                            </span>
                            <span>{option[lang]}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                {detailStepIndex === 3 && (
                  <div>
                    <label
                      htmlFor="sankalp-country"
                      className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-[#3D2012]"
                    >
                      <Globe aria-hidden="true" className="h-4 w-4 text-[#8A541C]" />
                      <span>
                        {copy.countryLabel} <span className="text-[#B83222]">*</span>
                      </span>
                    </label>
                    <div className="relative">
                      <select
                        id="sankalp-country"
                        value={formData.country}
                        onChange={(e) => updateField('country', e.target.value)}
                        className={`${getGlassInputClass(false, 'pl-4 pr-9')} min-h-11 appearance-none text-[15px] sm:min-h-11`}
                      >
                        {SANKALP_COUNTRIES.map((country) => (
                          <option key={country.value} value={country.value} className="bg-[#FFF8EC] text-[#24130A]">
                            {country[lang]}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        aria-hidden="true"
                        className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4D2A14]"
                      />
                    </div>
                  </div>
                )}

                {detailStepIndex === 4 && (
                  <div>
                    <label
                      htmlFor="sankalp-state"
                      className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-[#3D2012]"
                    >
                      <Map aria-hidden="true" className="h-4 w-4 text-[#8A541C]" />
                      <span>
                        {copy.stateLabel} <span className="text-[#B83222]">*</span>
                      </span>
                    </label>
                    {isIndia ? (
                      <div className="relative">
                        <select
                          id="sankalp-state"
                          value={formData.state}
                          onChange={(e) => updateField('state', e.target.value)}
                          aria-invalid={Boolean(errors.state)}
                          className={`${getGlassInputClass(Boolean(errors.state), 'pl-4 pr-9')} min-h-11 appearance-none text-[15px] sm:min-h-11 ${
                            formData.state ? 'text-[#24130A]' : 'text-[#3A1E0E]/85'
                          }`}
                        >
                          <option value="" className="bg-[#FFF8EC] text-[#3A1E0E]">
                            {copy.stateSelectPlaceholder}
                          </option>
                          {INDIAN_STATES_AND_UTS.map((st) => (
                            <option key={st.value} value={st.value} className="bg-[#FFF8EC] text-[#24130A]">
                              {st[lang]}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          aria-hidden="true"
                          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4D2A14]"
                        />
                      </div>
                    ) : (
                      <input
                        id="sankalp-state"
                        type="text"
                        value={formData.state}
                        onChange={(e) => updateField('state', e.target.value)}
                        placeholder={copy.stateInputPlaceholder}
                        aria-invalid={Boolean(errors.state)}
                        className={`${getGlassInputClass(Boolean(errors.state), 'px-4')} min-h-11 text-[15px] sm:min-h-11`}
                      />
                    )}
                    {errors.state && (
                      <p role="alert" className="mt-1.5 text-xs font-medium text-[#A33728]">
                        {errors.state}
                      </p>
                    )}
                  </div>
                )}

                {detailStepIndex === 5 && (
                  <div>
                    <label
                      htmlFor="sankalp-city"
                      className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-[#3D2012]"
                    >
                      <Building2 aria-hidden="true" className="h-4 w-4 text-[#8A541C]" />
                      <span>
                        {copy.cityLabel} <span className="text-[#B83222]">*</span>
                      </span>
                    </label>
                    <input
                      id="sankalp-city"
                      type="text"
                      required
                      value={formData.city}
                      onChange={(e) => updateField('city', e.target.value)}
                      placeholder={copy.cityPlaceholder}
                      aria-invalid={Boolean(errors.city)}
                      className={`${getGlassInputClass(Boolean(errors.city), 'px-4')} min-h-11 text-[15px] sm:min-h-11`}
                    />
                    {errors.city && (
                      <p role="alert" className="mt-1.5 text-xs font-medium text-[#A33728]">
                        {errors.city}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Navigation Buttons & Footnote */}
              <div className="pt-1 text-center">
                <div className="flex flex-wrap items-center justify-center gap-3">
                  {detailStepIndex > 0 ? (
                    <button
                      type="button"
                      onClick={() => goToDetailStep(detailStepIndex - 1)}
                      className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-white/80 bg-white/35 px-5 py-2 text-sm font-semibold text-[#4D1409] shadow-sm backdrop-blur-sm transition hover:bg-white/55 sm:min-h-11 sm:px-6"
                    >
                      <ArrowLeft aria-hidden="true" className="h-4 w-4" />
                      <span>{copy.backBtn}</span>
                    </button>
                  ) : (
                    <ScrollSwirl className="hidden h-4 w-9 sm:block" />
                  )}

                  <button
                    type="submit"
                    className="inline-flex min-h-10 min-w-[175px] items-center justify-center gap-2 rounded-full border border-[#DFB870]/85 bg-gradient-to-b from-[#7E2110] to-[#521006] px-8 py-2 text-[15px] font-semibold text-white shadow-[0_8px_22px_rgba(92,20,8,0.34)] transition hover:brightness-110 active:scale-[0.99] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6B1A0D] sm:min-h-11 sm:min-w-[210px] sm:py-2.5"
                  >
                    <span>
                      {detailStepIndex < TOTAL_DETAIL_STEPS - 1 ? copy.nextBtn : copy.proceedBtn}
                    </span>
                    <ArrowRight aria-hidden="true" className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={handleSkipToLanding}
                    className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-white/80 bg-white/35 px-5 py-2 text-sm font-semibold text-[#4D1409] shadow-sm backdrop-blur-sm transition hover:bg-white/55 sm:min-h-11 sm:px-6"
                  >
                    <span>{copy.skipBtn}</span>
                    <ArrowRight aria-hidden="true" className="h-4 w-4" />
                  </button>

                  {detailStepIndex === 0 && <ScrollSwirl flip className="hidden h-4 w-9 sm:block" />}
                </div>

                <p className="mx-auto mt-4 flex max-w-lg items-start justify-center gap-1.5 text-[11.5px] font-medium text-[#4A301B] sm:text-[13px]">
                  <Info aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8A541C]" />
                  <span className="text-center">{copy.footerNote}</span>
                </p>
              </div>
            </form>
          )}
        </section>
      </main>

      <SankalpAuthModal
        open={quickLoginOpen}
        onClose={() => setQuickLoginOpen(false)}
        onAuthenticated={() => void handleQuickLoginAuthenticated()}
        ariaLabel="Returning user sign in"
      />
    </div>
  );
};
