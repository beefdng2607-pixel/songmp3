import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractYouTubeVideoId,
  buildCanonicalYouTubeUrl,
  parseBitrate,
  formatDuration,
  estimateMp3SizeMb,
  sanitizeDownloadFilename,
  isAllowedThumbnailUrl,
  normalizeYouTubeCookie,
} from './youtube.ts';

test('extractYouTubeVideoId parses standard watch, youtu.be, shorts, embed, and music links', () => {
  assert.equal(
    extractYouTubeVideoId('https://www.youtube.com/watch?v=jNQXAC9IVRw'),
    'jNQXAC9IVRw'
  );
  assert.equal(
    extractYouTubeVideoId('https://youtu.be/jNQXAC9IVRw?si=abc123'),
    'jNQXAC9IVRw'
  );
  assert.equal(
    extractYouTubeVideoId('https://www.youtube.com/shorts/dQw4w9WgXcQ'),
    'dQw4w9WgXcQ'
  );
  assert.equal(
    extractYouTubeVideoId('https://music.youtube.com/watch?v=dQw4w9WgXcQ&list=RD123'),
    'dQw4w9WgXcQ'
  );
  assert.equal(
    extractYouTubeVideoId('youtube.com/embed/jNQXAC9IVRw'),
    'jNQXAC9IVRw'
  );
});

test('extractYouTubeVideoId rejects non-YouTube URLs, loopback/SSRF targets, and malformed IDs', () => {
  assert.equal(extractYouTubeVideoId(''), null);
  assert.equal(extractYouTubeVideoId('https://example.com/watch?v=jNQXAC9IVRw'), null);
  assert.equal(extractYouTubeVideoId('http://127.0.0.1:3000/watch?v=jNQXAC9IVRw'), null);
  assert.equal(extractYouTubeVideoId('http://169.254.169.254/latest/meta-data'), null);
  assert.equal(extractYouTubeVideoId('javascript:alert(1)'), null);
  assert.equal(extractYouTubeVideoId('https://www.youtube.com/watch?v=short'), null);
});

test('buildCanonicalYouTubeUrl builds safe URL or throws on invalid ID', () => {
  assert.equal(
    buildCanonicalYouTubeUrl('jNQXAC9IVRw'),
    'https://www.youtube.com/watch?v=jNQXAC9IVRw'
  );
  assert.throws(() => buildCanonicalYouTubeUrl('bad-id'));
});

test('parseBitrate accepts only 128, 192, 320 and falls back to 192', () => {
  assert.equal(parseBitrate(128), 128);
  assert.equal(parseBitrate('320'), 320);
  assert.equal(parseBitrate('999'), 192);
  assert.equal(parseBitrate(undefined), 192);
});

test('formatDuration renders mm:ss and hh:mm:ss cleanly', () => {
  assert.equal(formatDuration(19), '0:19');
  assert.equal(formatDuration(125), '2:05');
  assert.equal(formatDuration(3665), '1:01:05');
  assert.equal(formatDuration(null), '--:--');
});

test('estimateMp3SizeMb computes expected file size estimates', () => {
  assert.equal(estimateMp3SizeMb(60, 128), '~0.9 MB');
  assert.equal(estimateMp3SizeMb(240, 320), '~9.2 MB');
  assert.equal(estimateMp3SizeMb(null, 192), null);
});

test('sanitizeDownloadFilename strips unsafe path and header characters', () => {
  assert.equal(
    sanitizeDownloadFilename('Nhạc Chill / Thư Giãn: "Mưa"\r\n', 320),
    'Nhạc Chill Thư Giãn Mưa (320kbps).mp3'
  );
  assert.equal(sanitizeDownloadFilename('///:::**', 128), 'youtube-audio (128kbps).mp3');
});

test('isAllowedThumbnailUrl permits only HTTPS YouTube image hosts', () => {
  assert.equal(isAllowedThumbnailUrl('https://i.ytimg.com/vi/jNQXAC9IVRw/hqdefault.jpg'), true);
  assert.equal(isAllowedThumbnailUrl('http://i.ytimg.com/vi/jNQXAC9IVRw/hqdefault.jpg'), false);
  assert.equal(isAllowedThumbnailUrl('https://evil.example.com/a.jpg'), false);
});

test('normalizeYouTubeCookie parses Netscape multiline, single-line flattened, and header strings', () => {
  const multiline =
    '# Netscape HTTP Cookie File\n.youtube.com\tTRUE\t/\tTRUE\t1831364113\tSAPISID\ttest_sapisid\n.youtube.com\tTRUE\t/\tFALSE\t0\tYSC\ttest_ysc';
  assert.equal(normalizeYouTubeCookie(multiline), 'SAPISID=test_sapisid; YSC=test_ysc');

  const flattened =
    '# Netscape HTTP Cookie File .youtube.com TRUE / TRUE 1831364113 SAPISID test_sapisid .youtube.com TRUE / FALSE 0 YSC test_ysc';
  assert.equal(normalizeYouTubeCookie(flattened), 'SAPISID=test_sapisid; YSC=test_ysc');

  assert.equal(
    normalizeYouTubeCookie('cookie: SAPISID=abc; YSC=def'),
    'SAPISID=abc; YSC=def'
  );
});
