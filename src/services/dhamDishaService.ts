import { api } from './api';

export interface DhamDishaSummary {
  counts: Record<string, number>;
  totalAlignments: number;
  todayListeningSeconds: number;
  dateKey: string;
}

export const dhamDishaService = {
  async getSummary(): Promise<DhamDishaSummary> {
    const res = await api.get<{ success: boolean; data: DhamDishaSummary }>('/dham-disha/summary');
    return res.data.data;
  },

  async recordAlignment(payload: {
    entityId: string;
    entityType?: 'dham' | 'card';
    durationSeconds?: number;
    bearingDegrees?: number;
    latitude?: number;
    longitude?: number;
  }): Promise<{ entityId: string; count: number }> {
    const res = await api.post<{ success: boolean; data: { entityId: string; count: number } }>(
      '/dham-disha/alignments',
      payload,
    );
    return res.data.data;
  },

  async recordListening(payload: {
    recordingId?: string;
    playedSeconds: number;
  }): Promise<{ dateKey: string; recordingId: string; playedSeconds: number; minutesCredited: number }> {
    const res = await api.post<{
      success: boolean;
      data: { dateKey: string; recordingId: string; playedSeconds: number; minutesCredited: number };
    }>('/dham-disha/listening', payload);
    return res.data.data;
  },
};
