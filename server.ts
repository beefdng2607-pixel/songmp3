import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { Readable } from 'node:stream';
import type { ReadableStream as WebReadableStream } from 'node:stream/web';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { Ytdl, YtdlError, chooseFormat, Quality } from '@distube/ytdl-core';
import { ClientType, Innertube, Platform } from 'youtubei.js';
import {
  buildCanonicalYouTubeUrl,
  extractYouTubeVideoId,
  getFallbackThumbnailUrl,
  isAllowedThumbnailUrl,
  normalizeYouTubeCookie,
  parseBitrate,
  sanitizeDownloadFilename,
} from './src/utils/youtube.ts';
import type { VideoMetadata } from './src/types/converter.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST?.trim() || undefined;
const MAX_VIDEO_DURATION_SECONDS = 3600; // 60 minutes

let cachedFfmpegPath: string | null = null;

function resolveFfmpegPath(): string {
  if (cachedFfmpegPath) {
    return cachedFfmpegPath;
  }

  const envPath = process.env.FFMPEG_PATH?.trim();
  if (envPath && fs.existsSync(envPath)) {
    cachedFfmpegPath = envPath;
    return cachedFfmpegPath;
  }

  const exeName = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg';
  const pathDirs = (process.env.PATH ?? '').split(path.delimiter).filter(Boolean);
  for (const dir of pathDirs) {
    const candidate = path.join(dir, exeName);
    if (fs.existsSync(candidate)) {
      cachedFfmpegPath = candidate;
      return cachedFfmpegPath;
    }
  }

  if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA ?? '';
    const programFiles = process.env.ProgramFiles ?? 'C:\\Program Files';
    const directCandidates = [
      localAppData ? path.join(localAppData, 'Microsoft', 'WinGet', 'Links', exeName) : '',
      path.join('C:\\ffmpeg\\bin', exeName),
      path.join(programFiles, 'ffmpeg', 'bin', exeName),
    ].filter(Boolean);

    for (const candidate of directCandidates) {
      if (fs.existsSync(candidate)) {
        cachedFfmpegPath = candidate;
        return cachedFfmpegPath;
      }
    }

    if (localAppData) {
      const wingetPackagesDir = path.join(localAppData, 'Microsoft', 'WinGet', 'Packages');
      try {
        for (const pkg of fs.readdirSync(wingetPackagesDir)) {
          if (!pkg.toLowerCase().includes('ffmpeg')) continue;
          const pkgDir = path.join(wingetPackagesDir, pkg);
          if (!fs.statSync(pkgDir).isDirectory()) continue;
          for (const sub of fs.readdirSync(pkgDir)) {
            const candidate = path.join(pkgDir, sub, 'bin', exeName);
            if (fs.existsSync(candidate)) {
              cachedFfmpegPath = candidate;
              return cachedFfmpegPath;
            }
          }
        }
      } catch {
        // Ignore unreadable WinGet directory
      }
    }
  }

  return 'ffmpeg';
}

Platform.shim.eval = async (data, env) => {
  const properties: string[] = [];
  if (env.n) {
    properties.push(`n: exportedVars.nFunction(${JSON.stringify(env.n)})`);
  }
  if (env.sig) {
    properties.push(`sig: exportedVars.sigFunction(${JSON.stringify(env.sig)})`);
  }
  const code = `(function() { ${data.output}\nreturn { ${properties.join(', ')} }; })()`;
  return vm.runInNewContext(code, Object.create(null), { timeout: 1500 });
};

let kidsClientPromise: Promise<Innertube> | null = null;

function getKidsInnertubeClient(): Promise<Innertube> {
  if (!kidsClientPromise) {
    kidsClientPromise = Innertube.create({
      client_type: ClientType.KIDS,
      generate_session_locally: true,
    }).catch((err) => {
      kidsClientPromise = null;
      throw err;
    });
  }
  return kidsClientPromise;
}

function isAllowedMediaUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'googlevideo.com' ||
      host.endsWith('.googlevideo.com') ||
      host === 'youtube.com' ||
      host.endsWith('.youtube.com')
    );
  } catch {
    return false;
  }
}

function createYtdlClient(): Ytdl {
  const rawCookie = normalizeYouTubeCookie(process.env.YOUTUBE_COOKIE);
  if (rawCookie) {
    try {
      return new Ytdl({ cookie: rawCookie, timeoutMs: 25000 });
    } catch (err) {
      console.warn(
        '[ytdl] Ignoring invalid YOUTUBE_COOKIE:',
        err instanceof Error ? err.message : err
      );
    }
  }
  return new Ytdl({ timeoutMs: 25000 });
}

interface OEmbedResponse {
  title?: string;
  author_name?: string;
  thumbnail_url?: string;
}

async function fetchOEmbedMetadata(canonicalUrl: string, videoId: string): Promise<VideoMetadata> {
  const oembedUrl = new URL('https://www.youtube.com/oembed');
  oembedUrl.searchParams.set('url', canonicalUrl);
  oembedUrl.searchParams.set('format', 'json');

  const response = await fetch(oembedUrl.toString(), {
    signal: AbortSignal.timeout(10000),
    headers: {
      'Accept': 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(
      response.status === 404 || response.status === 401 || response.status === 403
        ? 'VIDEO_UNAVAILABLE'
        : 'OEMBED_FAILED'
    );
  }

  const data = (await response.json()) as OEmbedResponse;
  const rawThumb = typeof data.thumbnail_url === 'string' ? data.thumbnail_url : '';
  const thumbnailUrl = isAllowedThumbnailUrl(rawThumb)
    ? rawThumb
    : getFallbackThumbnailUrl(videoId);

  return {
    videoId,
    canonicalUrl,
    title: typeof data.title === 'string' && data.title.trim() ? data.title.trim() : `Video ${videoId}`,
    author:
      typeof data.author_name === 'string' && data.author_name.trim()
        ? data.author_name.trim()
        : 'YouTube',
    thumbnailUrl,
    durationSeconds: null,
    source: 'oembed',
    streamReady: false,
  };
}

function isBotCheckError(err: unknown): boolean {
  if (err instanceof YtdlError) {
    if (err.code === 'BOT_CHECK' || err.code === 'AUTH_FAILED') {
      return true;
    }
  }
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    msg.includes('bot') ||
    msg.includes('sign in') ||
    msg.includes('login_required') ||
    msg.includes('bot_check')
  );
}

async function resolveViaInnertubeKids(canonicalUrl: string, videoId: string): Promise<VideoMetadata> {
  const yt = await getKidsInnertubeClient();
  const info = await yt.getBasicInfo(videoId);
  if (info.playability_status?.status !== 'OK') {
    throw new Error('KIDS_UNAVAILABLE');
  }
  const audioFormats = (info.streaming_data?.adaptive_formats ?? []).filter((f) =>
    f.mime_type?.startsWith('audio/')
  );
  if (audioFormats.length === 0) {
    throw new Error('KIDS_NO_AUDIO');
  }
  const rawDuration = Number(info.basic_info?.duration);
  const durationSeconds = Number.isFinite(rawDuration) && rawDuration > 0 ? rawDuration : null;
  const thumbs = info.basic_info?.thumbnail ?? [];
  const bestThumb = thumbs[0]?.url ?? '';
  const thumbnailUrl = isAllowedThumbnailUrl(bestThumb)
    ? bestThumb
    : getFallbackThumbnailUrl(videoId);

  return {
    videoId,
    canonicalUrl,
    title: info.basic_info?.title?.trim() || `Video ${videoId}`,
    author: info.basic_info?.author?.trim() || 'YouTube',
    thumbnailUrl,
    durationSeconds,
    source: 'ytdl',
    streamReady: true,
  };
}

async function resolveVideoMetadata(canonicalUrl: string, videoId: string): Promise<VideoMetadata> {
  const hasCookie = Boolean(process.env.YOUTUBE_COOKIE?.trim());
  if (!hasCookie) {
    try {
      return await resolveViaInnertubeKids(canonicalUrl, videoId);
    } catch {
      // Fall through to ytdl / oEmbed
    }
  }

  const ytdl = createYtdlClient();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);

  const oembedPromise = fetchOEmbedMetadata(canonicalUrl, videoId).catch((oembedErr) => ({
    __oembedError: oembedErr,
  }));
  const ytdlPromise = ytdl
    .getInfo(canonicalUrl, { signal: controller.signal })
    .then((info): VideoMetadata => {
      const details = info.videoDetails;
      const rawDuration = Number(details?.lengthSeconds);
      const durationSeconds = Number.isFinite(rawDuration) && rawDuration > 0 ? rawDuration : null;

      const thumbnails = Array.isArray(details?.thumbnails) ? details.thumbnails : [];
      const bestThumb = thumbnails[thumbnails.length - 1]?.url ?? '';
      const thumbnailUrl = isAllowedThumbnailUrl(bestThumb)
        ? bestThumb
        : getFallbackThumbnailUrl(videoId);

      const hasAudioFormat = Array.isArray(info.formats) && info.formats.some((f) => f.hasAudio);

      return {
        videoId,
        canonicalUrl,
        title: details?.title?.trim() || `Video ${videoId}`,
        author: details?.author?.name?.trim() || 'YouTube',
        thumbnailUrl,
        durationSeconds,
        source: 'ytdl',
        streamReady: hasAudioFormat,
      };
    })
    .finally(() => clearTimeout(timer));

  try {
    return await ytdlPromise;
  } catch (err) {
    if (hasCookie) {
      try {
        return await resolveViaInnertubeKids(canonicalUrl, videoId);
      } catch {
        // Fall through to oEmbed
      }
    }
    const oembedResult = await oembedPromise;
    if (!('__oembedError' in oembedResult)) {
      return oembedResult;
    }
    if (isBotCheckError(err)) {
      throw oembedResult.__oembedError;
    }
    throw err;
  }
}

function resolvePublicOrigin(req: Request): string | null {
  for (const rawEnvUrl of [process.env.APP_URL, process.env.RENDER_EXTERNAL_URL]) {
    const trimmed = rawEnvUrl?.trim();
    if (!trimmed || trimmed === 'MY_APP_URL') continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.origin;
      }
    } catch {
      // Ignore invalid env URL
    }
  }

  const host = req.get('host')?.trim();
  if (host && /^[a-zA-Z0-9.-]+(:\d{1,5})?$/.test(host)) {
    const protocol = req.protocol === 'https' ? 'https' : 'http';
    try {
      return new URL(`${protocol}://${host}`).origin;
    } catch {
      return null;
    }
  }

  return null;
}

function escapeHtmlAttribute(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.get('/robots.txt', (req: Request, res: Response) => {
    const origin = resolvePublicOrigin(req);
    const lines = ['User-agent: *', 'Allow: /', 'Disallow: /api/'];
    if (origin) {
      lines.push('', `Sitemap: ${origin}/sitemap.xml`);
    }
    res.type('text/plain; charset=utf-8').send(`${lines.join('\n')}\n`);
  });

  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const origin = resolvePublicOrigin(req);
    if (!origin) {
      res.status(404).type('text/plain').send('Public origin unavailable');
      return;
    }
    const escapedLoc = escapeHtmlAttribute(`${origin}/`);
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${escapedLoc}</loc>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>
`;
    res.type('application/xml; charset=utf-8').send(xml);
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/info', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    const videoId = extractYouTubeVideoId(rawUrl);

    if (!videoId) {
      res.status(400).json({
        code: 'INVALID_URL',
        error: 'Đường dẫn YouTube không hợp lệ. Vui lòng kiểm tra lại link (youtube.com hoặc youtu.be).',
      });
      return;
    }

    const canonicalUrl = buildCanonicalYouTubeUrl(videoId);

    try {
      const metadata = await resolveVideoMetadata(canonicalUrl, videoId);
      res.json(metadata);
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      if (message === 'VIDEO_UNAVAILABLE') {
        res.status(404).json({
          code: 'VIDEO_UNAVAILABLE',
          error: 'Không tìm thấy video này hoặc video đang ở chế độ riêng tư.',
        });
        return;
      }
      res.status(502).json({
        code: 'INFO_FAILED',
        error: 'Không thể lấy thông tin video từ YouTube lúc này. Vui lòng thử lại sau.',
      });
    }
  });

  app.get('/api/convert', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    const videoId = extractYouTubeVideoId(rawUrl);

    if (!videoId) {
      res.status(400).json({
        code: 'INVALID_URL',
        error: 'Đường dẫn YouTube không hợp lệ.',
      });
      return;
    }

    const bitrate = parseBitrate(req.query.bitrate);
    const canonicalUrl = buildCanonicalYouTubeUrl(videoId);
    const ytdl = createYtdlClient();

    const hasCookie = Boolean(process.env.YOUTUBE_COOKIE?.trim());

    let title = `Video ${videoId}`;
    let durationSeconds = 0;
    let audioStream: Readable | null = null;
    let ytdlError: unknown = null;

    const tryKidsAudio = async (): Promise<boolean> => {
      try {
        const yt = await getKidsInnertubeClient();
        const kidsInfo = await yt.getBasicInfo(videoId);
        if (kidsInfo.playability_status?.status !== 'OK') {
          return false;
        }
        durationSeconds = Number(kidsInfo.basic_info?.duration) || 0;
        if (durationSeconds > MAX_VIDEO_DURATION_SECONDS) {
          res.status(400).json({
            code: 'VIDEO_TOO_LONG',
            error: 'Video dài hơn 60 phút hiện chưa được hỗ trợ để đảm bảo tốc độ chuyển đổi ổn định.',
          });
          return true;
        }

        const audioFormats = (kidsInfo.streaming_data?.adaptive_formats ?? [])
          .filter((f) => f.mime_type?.startsWith('audio/'))
          .sort((a, b) => (b.bitrate ?? 0) - (a.bitrate ?? 0));

        const chosen = audioFormats[0];
        if (!chosen) return false;

        const mediaUrl = await chosen.decipher(yt.session.player);
        if (!isAllowedMediaUrl(mediaUrl)) return false;

        const upstream = await fetch(mediaUrl, { signal: AbortSignal.timeout(30000) });
        if (!upstream.ok || !upstream.body) return false;

        title = kidsInfo.basic_info?.title?.trim() || title;
        audioStream = Readable.fromWeb(upstream.body as unknown as WebReadableStream);
        return true;
      } catch (kidsErr) {
        console.warn('[innertube-kids]', kidsErr instanceof Error ? kidsErr.message : kidsErr);
        return false;
      }
    };

    if (!hasCookie) {
      const handled = await tryKidsAudio();
      if (res.headersSent) return;
      if (!handled) {
        // Proceed to ytdl attempt below
      }
    }

    if (!audioStream) {
      try {
        const info = await ytdl.getInfo(canonicalUrl);
        durationSeconds = Number(info.videoDetails?.lengthSeconds) || 0;

        if (durationSeconds > MAX_VIDEO_DURATION_SECONDS) {
          res.status(400).json({
            code: 'VIDEO_TOO_LONG',
            error: 'Video dài hơn 60 phút hiện chưa được hỗ trợ để đảm bảo tốc độ chuyển đổi ổn định.',
          });
          return;
        }

        const audioFormat = chooseFormat(info.formats, {
          filter: [{ hasAudio: true, hasVideo: false }, { hasAudio: true }],
          quality: Quality.HighestAudio,
        });

        title = info.videoDetails?.title?.trim() || title;
        audioStream = ytdl.download(info, { format: audioFormat });
      } catch (err) {
        ytdlError = err;
      }
    }

    if (!audioStream && hasCookie && isBotCheckError(ytdlError)) {
      await tryKidsAudio();
      if (res.headersSent) return;
    }

    if (!audioStream) {
      if (isBotCheckError(ytdlError)) {
        res.status(422).json({
          code: 'YOUTUBE_BOT_CHECK',
          error:
            'YouTube đang yêu cầu xác minh máy chủ đám mây cho video này. Hãy cấu hình biến môi trường YOUTUBE_COOKIE hoặc chạy ứng dụng ở mạng nội bộ để tải MP3 trực tiếp.',
        });
        return;
      }

      console.error('[convert]', ytdlError instanceof Error ? ytdlError.message : ytdlError);
      res.status(502).json({
        code: 'CONVERSION_FAILED',
        error: 'Không thể chuyển đổi video này sang MP3. Vui lòng kiểm tra lại link hoặc thử video khác.',
      });
      return;
    }

    const activeAudioStream = audioStream;

    try {
      const filename = sanitizeDownloadFilename(title, bitrate);
      const asciiFallback = filename.replace(/[^\x20-\x7E]/g, '_');

      const ffmpegBin = resolveFfmpegPath();
      const ffmpeg = spawn(
        ffmpegBin,
        [
          '-hide_banner',
          '-loglevel',
          'error',
          '-i',
          'pipe:0',
          '-vn',
          '-acodec',
          'libmp3lame',
          '-b:a',
          `${bitrate}k`,
          '-f',
          'mp3',
          'pipe:1',
        ],
        { shell: false }
      );

      let headersSent = false;
      let aborted = false;

      const cleanup = () => {
        if (aborted) return;
        aborted = true;
        activeAudioStream.destroy();
        if (!ffmpeg.killed) {
          ffmpeg.kill('SIGKILL');
        }
      };

      req.on('close', cleanup);

      ffmpeg.stderr.on('data', (chunk: Buffer) => {
        const text = chunk.toString().trim();
        if (text) {
          console.error('[ffmpeg]', text);
        }
      });

      activeAudioStream.on('error', (streamErr: Error) => {
        console.error('[ytdl-stream]', streamErr.message);
        cleanup();
        if (!headersSent && !res.headersSent) {
          res.status(502).json({
            code: 'STREAM_FAILED',
            error: 'Không thể tải luồng âm thanh từ YouTube. Vui lòng thử lại.',
          });
        } else if (!res.writableEnded) {
          res.end();
        }
      });

      ffmpeg.on('error', (spawnErr: Error) => {
        console.error('[ffmpeg-spawn]', spawnErr.message);
        cleanup();
        if (!headersSent && !res.headersSent) {
          res.status(500).json({
            code: 'CONVERSION_FAILED',
            error: 'Lỗi bộ xử lý âm thanh trên máy chủ.',
          });
        }
      });

      ffmpeg.stdout.once('data', (firstChunk: Buffer) => {
        if (aborted) return;
        headersSent = true;
        res.setHeader('Content-Type', 'audio/mpeg');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(filename)}`
        );
        res.setHeader('Cache-Control', 'no-store');
        res.write(firstChunk);
        ffmpeg.stdout.pipe(res);
      });

      ffmpeg.on('close', (code) => {
        if (aborted) return;
        if (code !== 0 && !headersSent && !res.headersSent) {
          res.status(500).json({
            code: 'CONVERSION_FAILED',
            error: 'Quá trình chuyển đổi sang MP3 bị gián đoạn.',
          });
        } else if (!res.writableEnded) {
          res.end();
        }
      });

      activeAudioStream.pipe(ffmpeg.stdin);
    } catch (err) {
      if (isBotCheckError(err)) {
        res.status(422).json({
          code: 'YOUTUBE_BOT_CHECK',
          error:
            'YouTube đang yêu cầu xác minh máy chủ đám mây cho video này. Hãy cấu hình biến môi trường YOUTUBE_COOKIE hoặc chạy ứng dụng ở mạng nội bộ để tải MP3 trực tiếp.',
        });
        return;
      }

      console.error('[convert]', err instanceof Error ? err.message : err);
      res.status(502).json({
        code: 'CONVERSION_FAILED',
        error: 'Không thể chuyển đổi video này sang MP3. Vui lòng kiểm tra lại link hoặc thử video khác.',
      });
    }
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexPath = path.join(distDir, 'index.html');
    const cachedTemplate = fs.existsSync(indexPath) ? fs.readFileSync(indexPath, 'utf8') : null;

    app.use(express.static(distDir, { index: false }));
    app.get('*', (req: Request, res: Response) => {
      if (!cachedTemplate) {
        res.status(404).send('Build assets not found. Run npm run build first.');
        return;
      }

      const origin = resolvePublicOrigin(req);
      const canonicalTags = origin
        ? `<link rel="canonical" href="${escapeHtmlAttribute(`${origin}/`)}" />\n    <meta property="og:url" content="${escapeHtmlAttribute(`${origin}/`)}" />`
        : '';
      const html = cachedTemplate.replace('<!--SEO_CANONICAL-->', canonicalTags);
      res.type('text/html; charset=utf-8').send(html);
    });
  }

  httpServer.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`Port ${PORT} is already in use. Stop the existing process or set PORT to another port.`);
      process.exit(1);
    }
    throw err;
  });

  const onListening = () => {
    const displayHost = HOST && HOST !== '0.0.0.0' && HOST !== '::' ? HOST : 'localhost';
    console.log(`SóngMP3 server running on http://${displayHost}:${PORT}`);
  };

  if (HOST) {
    httpServer.listen(PORT, HOST, onListening);
  } else {
    httpServer.listen(PORT, onListening);
  }
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
