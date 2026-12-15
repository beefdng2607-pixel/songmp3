export type AudioBitrate = 128 | 192 | 320;

export interface VideoMetadata {
  videoId: string;
  canonicalUrl: string;
  title: string;
  author: string;
  thumbnailUrl: string;
  durationSeconds: number | null;
  source: 'ytdl' | 'oembed';
  streamReady: boolean;
}

export interface ConversionRecord {
  id: string;
  videoId: string;
  url: string;
  title: string;
  author: string;
  thumbnailUrl: string;
  bitrate: AudioBitrate;
  durationSeconds: number | null;
  convertedAt: string;
}

export type ConverterStatus =
  | 'idle'
  | 'fetching-info'
  | 'ready'
  | 'converting'
  | 'completed'
  | 'error';
