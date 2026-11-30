import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Headphones,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  COMMON_GOTRAS,
  INDIAN_STATES_AND_UTS,
  resolveOptionLabel,
  SankalpLanguage,
  SankalpStep1Data,
} from '../../data/sankalpLocations';
import { getSankalpCopy } from '../../data/sankalpCopy';
import { AuthPage } from '../../pages/AuthPage';
import { SankalpRecordingResult } from './SankalpMantraStep';
import { paymentService } from '../../services/paymentService';
import { sankalpService, VerifySankalpPaymentResponse } from '../../services/sankalpService';

interface SankalpPaymentStepProps {
  lang: SankalpLanguage;
  step1Data: SankalpStep1Data;
  recording: SankalpRecordingResult | null;
  paidReceipt: VerifySankalpPaymentResponse | null;
  onBackToStep2: () => void;
  onPaymentSuccess: (receipt: VerifySankalpPaymentResponse) => void;
  onEnterWebsite: () => void;
}

function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = Math.floor(totalSeconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const SankalpPaymentStep: React.FC<SankalpPaymentStepProps> = ({
  lang,
  step1Data,
  recording,
  paidReceipt,
  onBackToStep2,
  onPaymentSuccess,
  onEnterWebsite,
}) => {
  const copy = getSankalpCopy(lang).payment;
  const { isAuthenticated, loading: authLoading } = useAuth();
  const [processing, setProcessing] = useState(false);
  const [submittingRecording, setSubmittingRecording] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [verifiedReceipt, setVerifiedReceipt] = useState<VerifySankalpPaymentResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const paymentHandledRef = useRef(false);

  const displayState = resolveOptionLabel(INDIAN_STATES_AND_UTS, step1Data.state, lang) || step1Data.state;
  const displayGotra =
    resolveOptionLabel(COMMON_GOTRAS, step1Data.gotra, lang) || copy.defaultGotra;

  const submitPaidRecording = async (receipt: VerifySankalpPaymentResponse) => {
    if (!recording) {
      setErrorMessage(copy.errSubmitMissingAudio);
      return;
    }

    setSubmittingRecording(true);
    setErrorMessage(null);
    try {
      await sankalpService.submitRecording(receipt.sankalpId, recording);
      onPaymentSuccess(receipt);
    } catch (submitErr) {
      setVerifiedReceipt(receipt);
      setErrorMessage(
        submitErr instanceof Error
          ? copy.errSubmitRecording(submitErr.message)
          : copy.errSubmitRecording(''),
      );
    } finally {
      setSubmittingRecording(false);
    }
  };

  const handlePayOneRupee = async () => {
    if (processing || submittingRecording) return;
    if (verifiedReceipt) {
      await submitPaidRecording(verifiedReceipt);
      return;
    }
    if (!recording) {
      setErrorMessage(copy.errMissingRecording);
      return;
    }
    setProcessing(true);
    setErrorMessage(null);
    paymentHandledRef.current = false;

    try {
      const [orderData, scriptLoaded] = await Promise.all([
        sankalpService.createOrder(step1Data),
        paymentService.loadRazorpayScript(),
      ]);

      if (!scriptLoaded || !window.Razorpay) {
        throw new Error(copy.errGatewayLoad);
      }

      const rzp = new window.Razorpay({
        key: orderData.razorpayKeyId,
        amount: orderData.amount,
        currency: orderData.currency,
        name: 'Parrot Cards',
        description: copy.razorpayDescription,
        order_id: orderData.razorpayOrderId,
        prefill: {
          name: step1Data.fullName,
        },
        theme: {
          color: '#6B1A0D',
        },
        handler: async (response) => {
          paymentHandledRef.current = true;
          try {
            const receipt = await sankalpService.verifyPayment({
              sankalpId: orderData.sankalpId,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
            setVerifiedReceipt(receipt);
            await submitPaidRecording(receipt);
          } catch (verifyErr) {
            setErrorMessage(
              verifyErr instanceof Error ? verifyErr.message : copy.errVerify,
            );
          } finally {
            setProcessing(false);
          }
        },
        modal: {
          ondismiss: () => {
            if (!paymentHandledRef.current) {
              setProcessing(false);
              setErrorMessage(copy.errDismissed);
            }
          },
        },
      });

      rzp.open();
    } catch (err) {
      setProcessing(false);
      setErrorMessage(err instanceof Error ? err.message : copy.errCreateOrder);
    }
  };

  const handlePaymentRequest = () => {
    if (authLoading) return;
    if (!isAuthenticated) {
      setShowLogin(true);
      return;
    }
    void handlePayOneRupee();
  };

  const handleAuthenticated = () => {
    setShowLogin(false);
    void handlePayOneRupee();
  };

  if (paidReceipt) {
    return (
      <div className="space-y-5 pt-2 text-center">
        <div className="mx-auto max-w-md rounded-2xl border border-[#DAB97D] bg-gradient-to-b from-[#FCF6E8] to-[#F4E6CC] p-5 shadow-sm">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-[#E2BF78] bg-gradient-to-b from-[#7E2110] to-[#521006] text-white shadow-md">
            <CheckCircle2 aria-hidden="true" className="h-6 w-6" />
          </div>
          <h2 className="font-devanagari-serif text-xl font-bold text-[#4D1409] sm:text-2xl">
            {copy.successTitle}
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-[#4F3624] sm:text-[13.5px]">
            {copy.successSummary(step1Data.fullName, step1Data.city, displayState)}
          </p>

          <div className="mt-4 space-y-1 rounded-xl border border-[#DFC493] bg-[#FFFDF8]/90 px-3.5 py-2.5 text-left text-[11.5px] text-[#493626]">
            <div className="flex justify-between gap-2">
              <span className="text-[#785E45]">{copy.receiptAmountLabel}</span>
              <span className="font-semibold text-[#6B1A0D]">
                {copy.receiptAmountValue(paidReceipt.amountRupees)}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#785E45]">{copy.receiptOrderLabel}</span>
              <span className="font-mono text-[11px]">{paidReceipt.orderId}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#785E45]">{copy.receiptPaymentLabel}</span>
              <span className="font-mono text-[11px]">{paidReceipt.razorpayPaymentId}</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onEnterWebsite}
          className="inline-flex min-h-11 min-w-[240px] items-center justify-center gap-2 rounded-full border border-[#DFB870]/80 bg-gradient-to-b from-[#7E2110] to-[#521006] px-10 py-2.5 text-[15px] font-semibold text-white shadow-[0_8px_20px_rgba(92,20,8,0.32)] transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6B1A0D]"
        >
          <span>{copy.enterWebsiteBtn}</span>
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Compact Devotee Summary Bar */}
      <div className="rounded-xl border border-white/75 bg-white/20 px-4 py-3 text-xs text-[#2B170B] backdrop-blur-sm sm:text-[13px]">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <span>
            <strong className="text-[#4D1409]">{copy.summaryName}</strong> {step1Data.fullName} ({step1Data.fatherName})
          </span>
          <span>
            <strong className="text-[#4D1409]">{copy.summaryGotra}</strong> {displayGotra}
          </span>
          <span>
            <strong className="text-[#4D1409]">{copy.summaryLocation}</strong> {step1Data.city}, {displayState}
          </span>
        </div>
      </div>

      {/* Audio Listen-Back Panel */}
      <div className="rounded-xl border border-white/75 bg-white/20 p-4 shadow-sm backdrop-blur-md">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[#54160A] sm:text-sm">
            <Headphones aria-hidden="true" className="h-4 w-4 text-[#6B1A0D]" />
            <span>
              {copy.listenHeading}{' '}
              {recording ? `(${formatDuration(recording.durationSeconds)})` : ''}
            </span>
          </div>
          <button
            type="button"
            onClick={onBackToStep2}
            className="inline-flex items-center gap-1 rounded-full border border-[#D4BA8B] bg-white/75 px-3 py-1 text-[11px] font-medium text-[#54160A] transition hover:bg-white"
          >
            <RotateCcw aria-hidden="true" className="h-3 w-3" />
            {copy.reRecord}
          </button>
        </div>

        {recording?.audioUrl ? (
          <audio controls src={recording.audioUrl} className="h-10 w-full" />
        ) : (
          <p className="text-xs text-[#5A4230]">{copy.noAudioAttached}</p>
        )}
      </div>

      {/* ₹1 Sacred Contribution Box */}
      <div className="rounded-2xl border border-white/75 bg-white/25 p-4 shadow-[0_8px_24px_rgba(140,100,45,0.12)] backdrop-blur-md sm:p-5">
        <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
          <div className="text-center sm:text-left">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#7A4910]">
              <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
              {copy.sacredEyebrow}
            </p>
            <h3 className="mt-1 font-devanagari-serif text-lg font-bold text-[#4D1409] sm:text-xl">
              {copy.offeringHeading}
            </h3>
            <p className="mt-0.5 flex items-center justify-center gap-1.5 text-xs font-medium text-[#3D2313] sm:justify-start">
              <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#6B1A0D]" />
              <span>{copy.offeringSecure}</span>
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-center justify-center rounded-xl border border-white/80 bg-white/35 px-5 py-2.5 text-center shadow-inner backdrop-blur-sm">
            <span className="text-[11px] font-medium text-[#7A5424]">{copy.amountLabel}</span>
            <span className="font-devanagari-serif text-3xl font-bold leading-tight text-[#6B1A0D]">
              ₹1
            </span>
          </div>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-lg border border-[#E0B7B0] bg-[#FDF2F0] px-3.5 py-2.5 text-center text-xs font-medium text-[#942C20]"
        >
          {errorMessage}
        </div>
      )}

      {verifiedReceipt && (
        <p role="status" className="text-center text-xs font-medium text-[#6B1A0D]">
          {copy.verifiedRetryNote}
        </p>
      )}

      {showLogin &&
        createPortal(
          <div className="fixed inset-0 z-[100] overflow-y-auto bg-black/60 p-4 backdrop-blur-sm">
            <section
              role="dialog"
              aria-modal="true"
              aria-label="Sign in or register before payment"
              className="relative mx-auto my-4 w-full max-w-lg rounded-3xl bg-[#FFFDF9] shadow-2xl"
            >
              <button
                type="button"
                onClick={() => setShowLogin(false)}
                aria-label="Close sign in"
                className="absolute right-3 top-3 z-10 rounded-full bg-[#F2ECE1] p-2 text-[#54160A] transition hover:bg-[#EAE2D5]"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
              <AuthPage onAuthenticated={handleAuthenticated} />
            </section>
          </div>,
          document.body,
        )}

      {/* Bottom Navigation & ₹1 Payment CTA */}
      <div className="flex flex-col-reverse items-center justify-between gap-3 pt-1 sm:flex-row">
        <button
          type="button"
          disabled={processing || submittingRecording || Boolean(verifiedReceipt)}
          onClick={onBackToStep2}
          className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-full border border-[#D4BA8B] bg-[#FFFDF8] px-7 py-2 text-sm font-medium text-[#4D2415] shadow-sm transition hover:bg-[#F5E8D0] disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6D3B] sm:w-auto"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          <span>{copy.prevBtn}</span>
        </button>

        <button
          type="button"
          disabled={processing || submittingRecording || authLoading}
          onClick={handlePaymentRequest}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2.5 rounded-full border border-[#DFB870]/80 bg-gradient-to-b from-[#7E2110] to-[#521006] px-10 py-2.5 text-[15px] font-semibold text-white shadow-[0_8px_20px_rgba(92,20,8,0.32)] transition hover:brightness-110 active:scale-[0.99] disabled:opacity-70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6B1A0D] sm:w-auto sm:min-w-[250px]"
        >
          {processing || submittingRecording ? (
            <>
              <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
              <span>{processing ? copy.openingPayment : copy.uploadingRecording}</span>
            </>
          ) : (
            <>
              <span>
                {authLoading
                  ? copy.checkingLogin
                  : verifiedReceipt
                    ? copy.ctaRetrySubmit
                    : isAuthenticated
                      ? copy.ctaPay
                      : copy.ctaLoginPay}
              </span>
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </>
          )}
        </button>
      </div>
    </div>
  );
};
