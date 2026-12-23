import { describe, expect, it } from '@jest/globals';
import { encode } from 'jpeg-js';

import { base64ToBytes, countSteps, encodeGif, jpegFrame } from '../gif';
import { checkinGlow, firstLinkGlow, groupGlow, milestoneGlow, milestoneRows } from '../glowScenes';
import { rgba, track } from '../lottie';
import { INTRO, QUICK, sparkIntro, sparkOpen } from '../openingScenes';
import { chainBuilds, linkSnap, milestoneBurst } from '../scenes';
import type { Colors } from '@/theme';

// The colours the scenes use, as in src/theme.ts.
const light = {
  primary: '#18181B',
  accent: '#84CC16',
  chain: '#84CC16',
  chainPending: '#18181B',
  glow: 'rgba(132,204,22,0.3)',
  text: '#111827',
} as unknown as Colors;
const dark = {
  primary: '#A3E635',
  accent: '#D9F99D',
  chain: '#A3E635',
  chainPending: '#F4F4F5',
  glow: 'rgba(163,230,53,0.3)',
  text: '#F4F4F5',
} as unknown as Colors;

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function toBase64(bytes: ArrayLike<number>): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63];
    out += i + 1 < bytes.length ? B64[(n >> 6) & 63] : '=';
    out += i + 2 < bytes.length ? B64[n & 63] : '=';
  }
  return out;
}
const text = (bytes: ArrayLike<number>) => String.fromCharCode(...Array.from(bytes));
const hasText = (bytes: Uint8Array, t: string) => text(bytes).includes(t);

describe('lottie scenes', () => {
  for (const [name, c] of [
    ['light', light],
    ['dark', dark],
  ] as const) {
    it(`builds valid documents in ${name} mode`, () => {
      for (const d of [linkSnap(c), milestoneBurst(c), chainBuilds(c)]) {
        expect(d.fr).toBe(60);
        expect(d.op).toBeGreaterThan(60);
        expect(d.layers.length).toBeGreaterThan(2);
        d.layers.forEach((l, i) => {
          expect(l.ind).toBe(i + 1);
          expect(l.op).toBeLessThanOrEqual(d.op);
        });
        // Plain JSON, so the native player can read it.
        expect(JSON.parse(JSON.stringify(d))).toEqual(d);
      }
    });
  }

  it('builds the opening scenes for any screen, and keeps them small', () => {
    for (const [w, h] of [
      [375, 667],
      [440, 956],
    ]) {
      for (const [d, ms] of [
        [sparkOpen(w, h), QUICK.end],
        [sparkIntro(w, h), INTRO.end],
      ] as const) {
        expect([d.w, d.h]).toEqual([w, h]);
        // Still moving under the fade, so it never freezes first.
        expect(d.op).toBeGreaterThan((ms + 400) * 0.06);
        const json = JSON.stringify(d);
        expect(json).not.toMatch(/null|NaN/);
        expect(json.length).toBeLessThan(400_000);
        const ids = d.layers.map((l) => l.ind);
        expect(new Set(ids).size).toBe(ids.length);
        for (const l of d.layers) if ('parent' in l) expect(ids).toContain(l.parent);
      }
    }
  });

  it('builds the glow for any chain, and keeps it small', () => {
    const scenes = [checkinGlow(), firstLinkGlow()];
    for (const n of [2, 7, 30, 31, 32, 100, 365]) scenes.push(milestoneGlow(n, 393, 255));
    for (const n of [1, 2, 9, 30, 400]) scenes.push(groupGlow(n, 309));
    for (const d of scenes) {
      const json = JSON.stringify(d);
      expect(json).not.toMatch(/null|NaN/);
      // 365 links is the biggest, and plays once a year.
      expect(json.length).toBeLessThan(d === scenes[8] ? 1_000_000 : 500_000);
      const ids = d.layers.map((l) => l.ind);
      expect(new Set(ids).size).toBe(ids.length);
      for (const l of d.layers) if ('parent' in l) expect(ids).toContain(l.parent);
    }
  });

  it('fits every link of a milestone, in full rows where it can', () => {
    expect(milestoneRows(7, 345, 255)).toMatchObject({ cols: 7, rows: 1 });
    expect(milestoneRows(30, 345, 255)).toMatchObject({ cols: 10, rows: 3 });
    expect(milestoneRows(100, 345, 255)).toMatchObject({ cols: 20, rows: 5 });
    for (const n of [2, 45, 90, 365]) {
      const r = milestoneRows(n, 345, 255);
      expect(r.cols * r.rows).toBeGreaterThanOrEqual(n);
      expect(r.height).toBeLessThanOrEqual(255);
    }
  });

  it('keeps only the keyframes a motion needs', () => {
    expect(track(() => 5, 0, 1000, 0.1)).toEqual({ a: 0, k: 5 });
    const line = track((t) => t / 10, 0, 1000, 0.1);
    expect(line.a === 1 && line.k).toHaveLength(2);
    const bend = track((t) => Math.abs(t - 500), 0, 1000, 0.1);
    expect(bend.a === 1 && bend.k).toHaveLength(3);
  });

  it('reads hex and rgba colours', () => {
    expect(rgba('#FFFFFF')).toEqual([1, 1, 1, 1]);
    expect(rgba('rgba(132,204,22,0.3)')).toEqual([132 / 255, 204 / 255, 22 / 255, 0.3]);
    expect(rgba('#000')).toEqual([0, 0, 0, 1]);
  });
});

describe('gif', () => {
  it('decodes base64', () => {
    expect(Array.from(base64ToBytes(toBase64([1, 2, 3, 250, 251])))).toEqual([1, 2, 3, 250, 251]);
    expect(Array.from(base64ToBytes('data:image/jpeg;base64,' + toBase64([104, 105])))).toEqual([104, 105]);
  });

  it('turns captured JPEG frames into a looping GIF', () => {
    const w = 24;
    const h = 16;
    const frames = [0, 128, 255].map((g) => {
      const data = new Uint8Array(w * h * 4);
      for (let i = 0; i < w * h; i++) data.set([g, 200, 40, 255], i * 4);
      const jpg = toBase64(encode({ data, width: w, height: h }, 90).data);
      return jpegFrame(jpg, 70);
    });
    expect(frames[0].width).toBe(w);
    const gif = encodeGif(frames);
    expect(text(gif.subarray(0, 6))).toBe('GIF89a');
    expect(hasText(gif, 'NETSCAPE2.0')).toBe(true);
    expect(gif[gif.length - 1]).toBe(0x3b);
  });

  it('eases the count up and ends on the full value', () => {
    const s = countSteps(14);
    expect(s).toHaveLength(14);
    expect(s[13]).toBe(1);
    for (let i = 1; i < s.length; i++) expect(s[i]).toBeGreaterThan(s[i - 1]);
  });
});
