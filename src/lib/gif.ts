/**
 * Animated share cards (Dee, Dec 20 2026): frames of the card, captured on the
 * phone, made into a looping GIF with gifenc. Nothing leaves the phone.
 */
import { File, Paths } from 'expo-file-system';
import { GIFEncoder, applyPalette, quantize } from 'gifenc';
import { decode } from 'jpeg-js';

export interface Frame {
  /** RGBA pixels, width x height x 4. */
  rgba: Uint8Array;
  width: number;
  height: number;
  /** How long the frame shows, in ms. */
  ms: number;
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const LOOKUP = new Uint8Array(128);
for (let i = 0; i < B64.length; i++) LOOKUP[B64.charCodeAt(i)] = i;

export function base64ToBytes(b64: string): Uint8Array {
  const s = b64.replace(/^data:[^,]*,/, '').replace(/[^A-Za-z0-9+/]/g, '');
  const out = new Uint8Array(Math.floor((s.length * 3) / 4));
  let o = 0;
  for (let i = 0; i < s.length; i += 4) {
    const a = LOOKUP[s.charCodeAt(i)];
    const b = LOOKUP[s.charCodeAt(i + 1)];
    const c = i + 2 < s.length ? LOOKUP[s.charCodeAt(i + 2)] : 0;
    const d = i + 3 < s.length ? LOOKUP[s.charCodeAt(i + 3)] : 0;
    const n = (a << 18) | (b << 12) | (c << 6) | d;
    out[o++] = (n >> 16) & 255;
    if (i + 2 < s.length) out[o++] = (n >> 8) & 255;
    if (i + 3 < s.length) out[o++] = n & 255;
  }
  return out.subarray(0, o);
}

/** A JPEG (as base64, from react-native-view-shot) to RGBA pixels. */
export function jpegFrame(b64: string, ms: number): Frame {
  const img = decode(base64ToBytes(b64), { useTArray: true, formatAsRGBA: true });
  return { rgba: img.data, width: img.width, height: img.height, ms };
}

/**
 * Encode frames as a looping GIF. One palette, taken from the last frame (the
 * finished card has every colour the others use), keeps colours steady.
 */
export function encodeGif(frames: Frame[]): Uint8Array {
  if (!frames.length) throw new Error('No frames');
  const last = frames[frames.length - 1];
  const palette = quantize(last.rgba, 256);
  const gif = GIFEncoder();
  for (const f of frames) {
    gif.writeFrame(applyPalette(f.rgba, palette), f.width, f.height, { palette, delay: f.ms, repeat: 0 });
  }
  gif.finish();
  return gif.bytes();
}

/** Encode and write to the cache folder. Returns the file:// URI. */
export async function saveGif(frames: Frame[]): Promise<string> {
  const file = new File(Paths.cache, `clean-chain-${Date.now()}.gif`);
  await file.write(encodeGif(frames));
  return file.uri;
}

/** Ease-out steps from 0 to 1 for the count-up frames. */
export function countSteps(n: number): number[] {
  return Array.from({ length: n }, (_, i) => 1 - Math.pow(1 - (i + 1) / n, 3));
}
