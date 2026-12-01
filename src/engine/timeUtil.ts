import { Timerange } from './types';

export const SEC = 1_000_000;

/**
 * Port of pycapcut.time_util.tim()
 * Converts time string (e.g. "1.5s", "1h3m12s", "-0.5s") or number to microseconds.
 */
export function tim(inp: string | number): number {
  if (typeof inp === 'number') {
    return Math.round(inp);
  }
  let s = inp.trim().toLowerCase();
  if (!s) return 0;

  let sign = 1;
  if (s.startsWith('-')) {
    sign = -1;
    s = s.slice(1);
  }

  // If pure numeric string, treat as microseconds
  if (/^\d+(\.\d+)?$/.test(s)) {
    return Math.round(parseFloat(s)) * sign;
  }

  let lastIndex = 0;
  let totalTime = 0;
  const units: [string, number][] = [
    ['h', 3600 * SEC],
    ['m', 60 * SEC],
    ['s', SEC],
  ];

  for (const [unit, factor] of units) {
    const idx = s.indexOf(unit, lastIndex);
    if (idx === -1) continue;
    const num = parseFloat(s.slice(lastIndex, idx));
    if (!Number.isNaN(num)) {
      totalTime += num * factor;
    }
    lastIndex = idx + 1;
  }

  return Math.round(totalTime) * sign;
}

export function trange(start: string | number, duration: string | number): Timerange {
  return {
    start: tim(start),
    duration: Math.max(0, tim(duration)),
  };
}

export function trangeSeconds(
  startSec: number,
  opts: { end?: number; duration?: number },
): Timerange {
  const endSec = opts.duration !== undefined ? startSec + opts.duration : (opts.end ?? startSec);
  const startUs = Math.round(startSec * SEC);
  const endUs = Math.round(endSec * SEC);
  return {
    start: startUs,
    duration: Math.max(0, endUs - startUs),
  };
}

export function timerangeEnd(tr: Timerange): number {
  return tr.start + tr.duration;
}

export function timerangesOverlap(a: Timerange, b: Timerange): boolean {
  return !(timerangeEnd(a) <= b.start || timerangeEnd(b) <= a.start);
}

/**
 * Port of pycapcut.time_util.srt_tstamp()
 * Parses "HH:MM:SS,mmm" into microseconds.
 */
export function srtTstamp(ts: string): number {
  const cleaned = ts.trim().replace('.', ',');
  const [hms, msStr = '0'] = cleaned.split(',');
  const [h = '0', m = '0', s = '0'] = hms.split(':');
  return (
    parseInt(h, 10) * 3600 * SEC +
    parseInt(m, 10) * 60 * SEC +
    parseInt(s, 10) * SEC +
    parseInt(msStr.padEnd(3, '0').slice(0, 3), 10) * 1000
  );
}

export interface ParsedSrtEntry {
  index: number;
  start: number; // microseconds
  duration: number; // microseconds
  text: string;
}

export function parseSrt(srtContent: string, timeOffsetUs = 0): ParsedSrtEntry[] {
  const blocks = srtContent
    .replace(/\r\n/g, '\n')
    .trim()
    .split(/\n{2,}/);

  const entries: ParsedSrtEntry[] = [];
  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    if (lines.length < 3) continue;

    const index = parseInt(lines[0], 10) || entries.length + 1;
    const timeLine = lines[1];
    const match = timeLine.match(/(\d{1,2}:\d{2}:\d{2}[,.]\d{1,3})\s*-->\s*(\d{1,2}:\d{2}:\d{2}[,.]\d{1,3})/);
    if (!match) continue;

    const startUs = Math.max(0, srtTstamp(match[1]) + timeOffsetUs);
    const endUs = Math.max(startUs + 100_000, srtTstamp(match[2]) + timeOffsetUs);
    const text = lines.slice(2).join('\n');

    entries.push({
      index,
      start: startUs,
      duration: endUs - startUs,
      text,
    });
  }

  return entries;
}

export function formatTimecode(us: number, fps = 30): string {
  const clamped = Math.max(0, us);
  const totalSec = clamped / SEC;
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const frames = Math.floor(((clamped % SEC) / SEC) * fps);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}:${String(frames).padStart(2, '0')}`;
}

export function formatSeconds(us: number): string {
  return `${(us / SEC).toFixed(2)}s`;
}

export function rgbTupleToHex(rgb: [number, number, number]): string {
  const toHex = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v * 255)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(rgb[0])}${toHex(rgb[1])}${toHex(rgb[2])}`;
}

export function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length < 6) return [1, 1, 1];
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return [Number(r.toFixed(3)), Number(g.toFixed(3)), Number(b.toFixed(3))];
}
