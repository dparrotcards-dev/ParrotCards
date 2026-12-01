import { api } from './api';
import { SANKALP_COMPLETED_STORAGE_KEY, SankalpStep1Data } from '../data/sankalpLocations';
import { SankalpRecordingResult } from '../components/sankalp/SankalpMantraStep';

export function isSankalpLocallyCompleted(): boolean {
  try {
    return (
      window.localStorage.getItem(SANKALP_COMPLETED_STORAGE_KEY) === '1' ||
      window.sessionStorage.getItem(SANKALP_COMPLETED_STORAGE_KEY) === '1'
    );
  } catch {
    return false;
  }
}

export function markSankalpLocallyCompleted(): void {
  try {
    window.localStorage.setItem(SANKALP_COMPLETED_STORAGE_KEY, '1');
  } catch {
    // Ignore storage failures
  }
  try {
    window.sessionStorage.setItem(SANKALP_COMPLETED_STORAGE_KEY, '1');
  } catch {
    // Ignore storage failures
  }
}

export function clearSankalpLocalStatus(): void {
  try {
    window.localStorage.removeItem(SANKALP_COMPLETED_STORAGE_KEY);
  } catch {
    // Ignore storage failures
  }
  try {
    window.sessionStorage.removeItem(SANKALP_COMPLETED_STORAGE_KEY);
  } catch {
    // Ignore storage failures
  }
}

export interface CreateSankalpOrderResponse {
  alreadyPaid?: boolean;
  sankalpId: string;
  orderId: string;
  razorpayOrderId: string;
  amount: number;
  amountRupees: number;
  currency: string;
  razorpayKeyId: string;
  paidAt?: string;
}

export interface VerifySankalpPaymentResponse {
  sankalpId: string;
  orderId: string;
  razorpayPaymentId: string;
  amountRupees: number;
  paidAt?: string;
}

export const sankalpService = {
  async createOrder(step1Data: SankalpStep1Data): Promise<CreateSankalpOrderResponse> {
    const res = await api.post('/sankalp/create-order', step1Data);
    return res.data.data;
  },

  async submitRecording(sankalpId: string, recording: SankalpRecordingResult): Promise<void> {
    const form = new FormData();
    form.append('sankalpId', sankalpId);
    form.append('durationSeconds', String(recording.durationSeconds));
    const ext = recording.mimeType.includes('mp4')
      ? 'm4a'
      : recording.mimeType.includes('ogg')
        ? 'ogg'
        : 'webm';
    form.append('audio', recording.blob, `sankalp_mantra.${ext}`);

    await api.post('/sankalp/recording', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  async getMyStatus(): Promise<{ hasPaid: boolean; paidAt?: string | null }> {
    const res = await api.get('/sankalp/status');
    return res.data.data;
  },

  async verifyPayment(payload: {
    sankalpId: string;
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }): Promise<VerifySankalpPaymentResponse> {
    const res = await api.post('/sankalp/verify', payload);
    return res.data.data;
  },
};
