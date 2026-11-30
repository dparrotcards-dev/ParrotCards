import { Mp3Encoder } from '@breezystack/lamejs';

export const MAX_SOURCE_AUDIO_BYTES = 100 * 1024 * 1024; // 100 MB max source input
export const MAX_COMPRESSED_AUDIO_BYTES = 4_000_000; // Strict <= 4 MB final upload ceiling

const SAFE_TARGET_BYTES = 3_800_000; // 5% headroom for frame/padding overhead
const MP3_FRAME_SAMPLES = 1152;
const CHUNK_FRAMES = 160;

interface CompressionTier {
  kbps: number;
  sampleRate: 32000 | 22050 | 16000;
}

const COMPRESSION_TIERS: readonly CompressionTier[] = [
  { kbps: 128, sampleRate: 32000 },
  { kbps: 96, sampleRate: 32000 },
  { kbps: 80, sampleRate: 32000 },
  { kbps: 64, sampleRate: 32000 },
  { kbps: 56, sampleRate: 32000 },
  { kbps: 48, sampleRate: 32000 },
  { kbps: 40, sampleRate: 22050 },
  { kbps: 32, sampleRate: 22050 },
  { kbps: 24, sampleRate: 22050 },
  { kbps: 16, sampleRate: 16000 },
  { kbps: 8, sampleRate: 16000 },
];

export interface CompressedAudioResult {
  file: File;
  originalSize: number;
  compressedSize: number;
  bitrateKbps: number;
}

function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

function floatToInt16Chunk(samples: Float32Array, start: number, end: number): Int16Array {
  const len = end - start;
  const out = new Int16Array(len);
  for (let i = 0; i < len; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[start + i]));
    out[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  return out;
}

function selectStartingTierIndex(durationSeconds: number, originalSize: number): number {
  const safeDuration = Math.max(1, durationSeconds);
  // Keep file under SAFE_TARGET_BYTES, and noticeably compress smaller inputs (<= 65% up to 96kbps)
  const capForQuality = originalSize <= 8 * 1024 * 1024 ? 96 : 128;
  const maxKbpsForTarget = Math.min(
    capForQuality,
    Math.floor((SAFE_TARGET_BYTES * 8) / (safeDuration * 1000)),
  );
  const idx = COMPRESSION_TIERS.findIndex((tier) => tier.kbps <= maxKbpsForTarget);
  return idx === -1 ? COMPRESSION_TIERS.length - 1 : idx;
}

async function resampleToMonoPcm(
  decoded: AudioBuffer,
  targetSampleRate: number,
): Promise<Float32Array> {
  const frameCount = Math.max(1, Math.ceil(decoded.duration * targetSampleRate));
  const offline = new OfflineAudioContext(1, frameCount, targetSampleRate);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start(0);
  const rendered = await offline.startRendering();
  return rendered.getChannelData(0);
}

async function encodeMonoMp3(
  pcm: Float32Array,
  sampleRate: number,
  kbps: number,
  onProgress?: (pct: number) => void,
): Promise<Blob> {
  const encoder = new Mp3Encoder(1, sampleRate, kbps);
  const mp3Parts: BlobPart[] = [];
  const blockSize = MP3_FRAME_SAMPLES * CHUNK_FRAMES;

  for (let offset = 0; offset < pcm.length; offset += blockSize) {
    const end = Math.min(pcm.length, offset + blockSize);
    const chunk = floatToInt16Chunk(pcm, offset, end);
    const encoded = encoder.encodeBuffer(chunk);
    if (encoded.length > 0) {
      mp3Parts.push(Uint8Array.from(encoded));
    }
    onProgress?.(Math.min(95, Math.round((end / pcm.length) * 90) + 5));
    await yieldToMainThread();
  }

  const tail = encoder.flush();
  if (tail.length > 0) {
    mp3Parts.push(Uint8Array.from(tail));
  }
  onProgress?.(100);

  return new Blob(mp3Parts, { type: 'audio/mpeg' });
}

/**
 * Compresses any browser-decodable audio File (up to 100 MB) into an MP3 file
 * guaranteed to be at most 4 MB before upload.
 */
export async function compressAudioToUnder4Mb(
  sourceFile: File,
  onProgress?: (pct: number) => void,
): Promise<CompressedAudioResult> {
  if (sourceFile.size > MAX_SOURCE_AUDIO_BYTES) {
    throw new Error('Audio files must be 100 MB or smaller.');
  }

  const AudioCtx =
    window.AudioContext ||
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    throw new Error('This browser does not support in-browser audio compression.');
  }

  onProgress?.(2);
  const rawBuffer = await sourceFile.arrayBuffer();
  const decodeCtx = new AudioCtx();
  let decoded: AudioBuffer;
  try {
    decoded = await decodeCtx.decodeAudioData(rawBuffer);
  } finally {
    await decodeCtx.close().catch(() => {});
  }

  let tierIdx = selectStartingTierIndex(decoded.duration, sourceFile.size);
  let lastSampleRate = -1;
  let cachedPcm: Float32Array | null = null;
  let finalBlob: Blob | null = null;
  let usedBitrate = COMPRESSION_TIERS[tierIdx].kbps;

  while (tierIdx < COMPRESSION_TIERS.length) {
    const tier = COMPRESSION_TIERS[tierIdx];
    usedBitrate = tier.kbps;

    if (!cachedPcm || lastSampleRate !== tier.sampleRate) {
      onProgress?.(5);
      cachedPcm = await resampleToMonoPcm(decoded, tier.sampleRate);
      lastSampleRate = tier.sampleRate;
    }

    const blob = await encodeMonoMp3(cachedPcm, tier.sampleRate, tier.kbps, onProgress);
    finalBlob = blob;

    if (blob.size <= MAX_COMPRESSED_AUDIO_BYTES) {
      break;
    }
    tierIdx += 1;
  }

  if (!finalBlob || finalBlob.size > MAX_COMPRESSED_AUDIO_BYTES) {
    throw new Error('Could not compress this audio below 4 MB. Please try a shorter recording.');
  }

  const baseName = sourceFile.name.replace(/\.[^.]+$/, '') || 'daily-recording';
  const compressedFile = new File([finalBlob], `${baseName}.mp3`, { type: 'audio/mpeg' });

  return {
    file: compressedFile,
    originalSize: sourceFile.size,
    compressedSize: compressedFile.size,
    bitrateKbps: usedBitrate,
  };
}
