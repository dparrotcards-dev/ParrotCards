import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CalendarDays, ChevronLeft, ChevronRight, LoaderCircle, Mic, RefreshCw } from 'lucide-react';
import { AdminSankalpRegistration, adminService } from '../../services/adminService';

const PAGE_SIZE = 20;

const formatDate = (value: string | null): string =>
  value ? new Date(value).toLocaleString() : 'Not available';

const formatDuration = (seconds: number | null): string => {
  if (seconds === null) return 'Duration unavailable';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
};

export const AdminSankalpPage: React.FC = () => {
  const [registrations, setRegistrations] = useState<AdminSankalpRegistration[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [retryCount, setRetryCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [loadingAudioId, setLoadingAudioId] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [audioUrls, setAudioUrls] = useState<Record<string, string>>({});
  const audioUrlsRef = useRef(new Map<string, string>());

  const loadRegistrations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await adminService.getSankalpRegistrations({ page, limit: PAGE_SIZE });
      setRegistrations(result.registrations);
      setTotal(result.pagination.total);
      setTotalPages(result.pagination.totalPages);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Failed to load Sankalp submissions.');
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void loadRegistrations();
  }, [loadRegistrations, retryCount]);

  useEffect(
    () => () => {
      audioUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      audioUrlsRef.current.clear();
    },
    [],
  );

  const loadAudio = async (registration: AdminSankalpRegistration) => {
    if (audioUrls[registration.id]) return;

    setLoadingAudioId(registration.id);
    setAudioError(null);
    try {
      const audioBlob = await adminService.getSankalpRecording(registration.id);
      const audioUrl = URL.createObjectURL(audioBlob);
      audioUrlsRef.current.set(registration.id, audioUrl);
      setAudioUrls((current) => ({ ...current, [registration.id]: audioUrl }));
    } catch (audioLoadError) {
      setAudioError(audioLoadError instanceof Error ? audioLoadError.message : 'Could not load this recording.');
    } finally {
      setLoadingAudioId(null);
    }
  };

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-[#d6b98f]/35 bg-[#fffaf3] p-5 shadow-[0_8px_24px_rgba(80,48,15,.07)] sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#f2e7d5] text-[#8b5a1b]">
              <Mic className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-serif text-xl font-bold text-[#3a2011]">Sankalp submissions</h2>
              <p className="mt-1 text-sm text-[#755d46]">
                Participant details and mantra recordings submitted after verified ₹1 contributions.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="rounded-full border border-[#dec9a7] bg-white px-3 py-1.5 text-xs font-semibold text-[#704413]">
              {total} {total === 1 ? 'submission' : 'submissions'}
            </span>
            <button
              type="button"
              onClick={() => setRetryCount((count) => count + 1)}
              disabled={loading}
              className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-[#cbb18d] px-3 text-xs font-bold text-[#704413] hover:bg-[#f7eddf] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>
      </section>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
          <button type="button" onClick={() => setRetryCount((count) => count + 1)} className="ml-auto font-bold underline">
            Retry
          </button>
        </div>
      )}

      {audioError && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{audioError}</span>
          <button type="button" onClick={() => setAudioError(null)} className="ml-auto font-bold" aria-label="Dismiss recording error">
            ×
          </button>
        </div>
      )}

      <section className="overflow-hidden rounded-2xl border border-[#d6b98f]/35 bg-[#fffaf3] shadow-[0_8px_24px_rgba(80,48,15,.07)]">
        {loading ? (
          <div className="flex items-center justify-center gap-2 px-5 py-14 text-sm text-[#806b54]">
            <LoaderCircle className="h-4 w-4 animate-spin" />
            Loading Sankalp submissions…
          </div>
        ) : registrations.length === 0 ? (
          <p className="px-5 py-14 text-center text-sm text-[#806b54]">
            No paid Sankalp recordings have been submitted yet.
          </p>
        ) : (
          <div className="divide-y divide-[#eee2d1]">
            {registrations.map((registration) => (
              <article key={registration.id} className="space-y-4 p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="break-words font-serif text-lg font-bold text-[#3a2819]">
                      {registration.fullName}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#806b54]">
                      Sankalp order: <span className="font-mono">{registration.orderId}</span>
                    </p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-green-200 bg-green-50 px-3 py-1 text-xs font-bold text-green-800">
                    ₹{(registration.amountPaise / 100).toFixed(2)} paid
                  </span>
                </div>

                <dl className="grid gap-x-6 gap-y-3 rounded-xl border border-[#eee2d1] bg-white/70 p-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[#806b54]">Father&apos;s name</dt>
                    <dd className="mt-0.5 break-words text-[#3a2819]">{registration.fatherName}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[#806b54]">Gender</dt>
                    <dd className="mt-0.5 text-[#3a2819]">{registration.gender}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[#806b54]">Gotra</dt>
                    <dd className="mt-0.5 break-words text-[#3a2819]">{registration.gotra || 'Not provided'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[#806b54]">Location</dt>
                    <dd className="mt-0.5 break-words text-[#3a2819]">
                      {[registration.city, registration.state, registration.country].filter(Boolean).join(', ')}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[#806b54]">Recording length</dt>
                    <dd className="mt-0.5 text-[#3a2819]">{formatDuration(registration.durationSeconds)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[#806b54]">Payment date</dt>
                    <dd className="mt-0.5 inline-flex items-center gap-1.5 text-[#3a2819]">
                      <CalendarDays className="h-3.5 w-3.5 shrink-0 text-[#9b6a2c]" />
                      {formatDate(registration.paidAt)}
                    </dd>
                  </div>
                </dl>

                {audioUrls[registration.id] ? (
                  <audio controls preload="metadata" src={audioUrls[registration.id]} className="h-10 w-full" />
                ) : (
                  <button
                    type="button"
                    onClick={() => void loadAudio(registration)}
                    disabled={loadingAudioId !== null}
                    className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#89571c] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#704413] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {loadingAudioId === registration.id ? (
                      <LoaderCircle className="h-4 w-4 animate-spin" />
                    ) : (
                      <Mic className="h-4 w-4" />
                    )}
                    {loadingAudioId === registration.id ? 'Loading recording…' : 'Load recording'}
                  </button>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      {totalPages > 1 && (
        <div className="flex items-center justify-between rounded-xl border border-[#d6b98f]/35 bg-[#fffaf3] px-4 py-3">
          <span className="text-xs text-[#806b54]">
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page <= 1 || loading}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#cbb18d] text-[#704413] disabled:opacity-40"
              aria-label="Previous page"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
              disabled={page >= totalPages || loading}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#cbb18d] text-[#704413] disabled:opacity-40"
              aria-label="Next page"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
