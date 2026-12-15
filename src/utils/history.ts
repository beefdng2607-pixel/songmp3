import type { ConversionRecord } from '../types/converter.ts';

const STORAGE_KEY = 'songmp3_recent_conversions_v1';
const MAX_ITEMS = 10;

export function loadConversionHistory(): ConversionRecord[] {
  if (typeof window === 'undefined') {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(
      (item): item is ConversionRecord =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.videoId === 'string' &&
        typeof item.title === 'string' &&
        typeof item.url === 'string' &&
        (item.bitrate === 128 || item.bitrate === 192 || item.bitrate === 320)
    );
  } catch {
    return [];
  }
}

export function saveConversionHistory(records: ConversionRecord[]): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records.slice(0, MAX_ITEMS)));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function addConversionToHistory(
  existing: ConversionRecord[],
  next: ConversionRecord
): ConversionRecord[] {
  const deduped = existing.filter(
    (item) => !(item.videoId === next.videoId && item.bitrate === next.bitrate)
  );
  const updated = [next, ...deduped].slice(0, MAX_ITEMS);
  saveConversionHistory(updated);
  return updated;
}

export function removeConversionFromHistory(
  existing: ConversionRecord[],
  id: string
): ConversionRecord[] {
  const updated = existing.filter((item) => item.id !== id);
  saveConversionHistory(updated);
  return updated;
}

export function clearConversionHistory(): ConversionRecord[] {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  return [];
}
