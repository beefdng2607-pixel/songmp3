import type { AudioBitrate } from '../types/converter.ts';

const ALLOWED_YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
]);

const ALLOWED_THUMBNAIL_HOSTS = new Set([
  'i.ytimg.com',
  'i9.ytimg.com',
  'img.youtube.com',
  'yt3.ggpht.com',
]);

const VIDEO_ID_PATTERN = /^[a-zA-Z0-9_-]{11}$/;

export const VALID_BITRATES: readonly AudioBitrate[] = [128, 192, 320];

export function extractYouTubeVideoId(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return null;
  }

  let candidateUrl = trimmed;
  if (/^(www\.)?(youtube\.com|m\.youtube\.com|music\.youtube\.com|youtu\.be)\//i.test(candidateUrl)) {
    candidateUrl = `https://${candidateUrl}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidateUrl);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_YOUTUBE_HOSTS.has(host)) {
    return null;
  }

  let videoId: string | null = null;

  if (host === 'youtu.be') {
    const segments = parsed.pathname.split('/').filter(Boolean);
    videoId = segments[0] ?? null;
  } else {
    const pathname = parsed.pathname;
    if (pathname === '/watch' || pathname === '/watch/') {
      videoId = parsed.searchParams.get('v');
    } else {
      const match = /^\/(?:shorts|embed|live|v)\/([a-zA-Z0-9_-]{11})(?:\/|$)/.exec(pathname);
      videoId = match ? match[1] : null;
    }
  }

  if (!videoId || !VIDEO_ID_PATTERN.test(videoId)) {
    return null;
  }

  return videoId;
}

export function buildCanonicalYouTubeUrl(videoId: string): string {
  if (!VIDEO_ID_PATTERN.test(videoId)) {
    throw new Error('Mã video YouTube không hợp lệ.');
  }
  return `https://www.youtube.com/watch?v=${videoId}`;
}

export function parseBitrate(value: unknown): AudioBitrate {
  const numeric = typeof value === 'number' ? value : Number(value);
  if (numeric === 128 || numeric === 192 || numeric === 320) {
    return numeric;
  }
  return 192;
}

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds < 0) {
    return '--:--';
  }
  const totalSeconds = Math.floor(seconds);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${minutes}:${String(secs).padStart(2, '0')}`;
}

export function estimateMp3SizeMb(
  durationSeconds: number | null | undefined,
  bitrate: AudioBitrate
): string | null {
  if (durationSeconds === null || durationSeconds === undefined || !Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    return null;
  }
  const bytes = (durationSeconds * bitrate * 1000) / 8;
  const mb = bytes / (1024 * 1024);
  if (mb < 0.1) {
    return '< 0.1 MB';
  }
  return `~${mb.toFixed(1)} MB`;
}

export function sanitizeDownloadFilename(title: string, bitrate: AudioBitrate): string {
  const cleaned = title
    .replace(/[\r\n\t\0]/g, ' ')
    .replace(/[/\\:*?"<>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
    .trim();

  const baseName = cleaned || 'youtube-audio';
  return `${baseName} (${bitrate}kbps).mp3`;
}

export function isAllowedThumbnailUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' && ALLOWED_THUMBNAIL_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

export function getFallbackThumbnailUrl(videoId: string): string {
  if (!VIDEO_ID_PATTERN.test(videoId)) {
    return '';
  }
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

export function normalizeYouTubeCookie(raw: string | undefined): string | undefined {
  if (!raw) {
    return undefined;
  }

  const normalized = raw
    .trim()
    .replace(/^cookie:\s*/i, '')
    .replace(/\\r\\n/g, '\n')
    .replace(/\\n/g, '\n')
    .replace(/\\t/g, '\t');

  if (!normalized) {
    return undefined;
  }

  const netscapePattern =
    /(?:#HttpOnly_)?((?:[a-z0-9-]+\.)*youtube\.com)\s+(?:TRUE|FALSE)\s+\/\S*\s+(?:TRUE|FALSE)\s+\d+\s+([^\s]+)\s+([^\s#]+)/gi;

  const extracted = new Map<string, string>();
  let match: RegExpExecArray | null;
  while ((match = netscapePattern.exec(normalized)) !== null) {
    const name = match[2];
    const value = match[3];
    if (name && value) {
      extracted.set(name, value);
    }
  }

  if (extracted.size > 0) {
    return [...extracted.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
  }

  return normalized;
}
