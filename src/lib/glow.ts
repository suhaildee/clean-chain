/**
 * The glowing links: dark links that spark, light up and give off a soft light
 * (Dee, Dec 23 2026). Shared by the opening (openingScenes.ts) and by the
 * moments a link is earned (glowScenes.ts). Kept for those: no glow on
 * buttons, settings, stats or slips.
 */
import { circle, fill, group, layer, mapTrack, pill, still, stroke, track, trim, type Layer } from './lottie';

/** The glow needs the dark: the opening's background, in light and dark mode. */
export const GLOW_BG = '#111113';
/** An unlit link. The same colour as in the splash picture. */
export const UNLIT = '#36373D';
export const LIME = '#93DC1C';
const GLOW = '#63D312';
export const WHITE = '#FFFFFF';
const HOT = '#F0FFC8';

/** The splash picture is 600 px wide, shown 220 pt wide (app.json). */
export const SPLASH_SCALE = 220 / 600;
const K = SPLASH_SCALE;
/** The logo's links, measured from the middle of the splash picture. */
export const LIME_POSE = { x: 42.5 * K, y: -80.5 * K, w: 206.75 * K, r: -45 };
export const WHITE_POSE = { x: -56 * K, y: -33 * K, w: 168.3 * K, r: 40.5 };
const LINK_H = 112 * K;
const LINK_B = 28 * K;
/** Where the two links cross. */
export const JOINT = { x: -13 * K, y: -30 * K };

export type Fn = (t: number) => number;

export const clamp = (x: number) => Math.min(1, Math.max(0, x));
export const mix = (a: number, b: number, p: number) => a + (b - a) * p;
const easeInOut: Fn = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const easeOut: Fn = (x) => 1 - Math.pow(1 - x, 3);
export const easeIn: Fn = (x) => x * x * x;
export const glide: Fn = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
export const ramp = (t: number, from: number, ms: number, e: Fn = easeInOut) => e(clamp((t - from) / ms));
/** 1 at `at`, dying away over `ms`. */
export const flash = (t: number, at: number, ms: number) => (t < at ? 0 : 1 - ramp(t, at, ms, easeOut));

/** A steady pseudo-random number for sparks: the same every time. */
const rnd = (n: number) => {
  const v = Math.sin(n * 127.1 + 3.7) * 43758.5;
  return v - Math.floor(v);
};

export interface Link {
  name: string;
  w: number;
  /** Height and line width, if not the logo's. */
  h?: number;
  b?: number;
  color: string;
  x: Fn;
  y: Fn;
  r: Fn;
  /** How visible the link is, lit or not. */
  shown: Fn;
  /** When it's gone for good, if before the end. */
  until?: number;
  /** When light first touches it, and how far round it has run (0 to 1). */
  litAt: number;
  run: Fn;
  /** The end the light starts from. */
  from: 'left' | 'right';
  /** White heat, 0 to 1. */
  hot: Fn;
}

/**
 * The soft light around a lit link: many faint strokes, each wider than the
 * last, so close together that they read as a blur. In points beyond the
 * link's edge on screen, and percent.
 */
const HALO: [number, number][] = Array.from({ length: 14 }, (_, i) => {
  const p = (i + 1) / 14;
  return [46 * Math.pow(p, 1.7), 1.2 + 11.4 * Math.pow(1 - p, 1.6)];
});

/**
 * Draws links in three stacks: unlit links at the bottom, then all the light
 * around them, then the lit links, so light falls on the links that wait.
 * `soft` shrinks the light for small links.
 */
export function drawLinks(links: Link[], sceneEnd: number, zoom: Fn, parent?: number, soft = 1): Layer[] {
  const unlit: Layer[] = [];
  const halos: Layer[] = [];
  const cores: Layer[] = [];
  for (const l of links) {
    const end = l.until ?? sceneEnd;
    const h = l.h ?? LINK_H;
    const b = l.b ?? LINK_B;
    const place = (from: number) => ({
      parent,
      from: from * 0.06,
      to: end * 0.06,
      at: track((t) => [l.x(t), l.y(t), 0], from, end, 0.04),
      rotate: track(l.r, from, end, 0.05),
    });
    const lines = (strokes: ReturnType<typeof stroke>[]) =>
      group([
        // The light runs both ways round from where it starts, so the outline begins at the other end.
        pill(l.w - b, h - b, l.from === 'left' ? 'right' : 'left'),
        trim(
          track((t) => 50 - 50 * l.run(t), l.litAt, end, 0.3),
          track((t) => 50 + 50 * l.run(t), l.litAt, end, 0.3),
        ),
        ...strokes,
      ]);
    unlit.unshift(
      layer(`${l.name}-unlit`, [group([pill(l.w - b, h - b, 'left'), stroke(UNLIT, b)])], {
        ...place(0),
        opacity: track((t) => 100 * l.shown(t), 0, end, 0.5),
      }),
    );
    const lit = place(l.litAt);
    // The light stays as wide on screen however close the camera is.
    const thin = track((t) => 1 / zoom(t), l.litAt, end, 0.006);
    const white = l.color === WHITE;
    halos.unshift(
      layer(
        `${l.name}-light`,
        [
          lines(
            HALO.map(([beyond, o]) =>
              stroke(
                white ? '#E4FFC4' : GLOW,
                mapTrack(thin, (n) => b + 2 * beyond * soft * n),
                { opacity: still(white ? o * 0.8 : o) },
              ),
            ),
          ),
        ],
        // Brighter while it's hot.
        { ...lit, opacity: track((t) => l.shown(t) * (62 + 38 * Math.min(1, l.hot(t) * 1.4)), l.litAt, end, 0.8) },
      ),
    );
    cores.unshift(
      layer(
        l.name,
        [
          // Top first: a white-hot middle, the heat, then the link's own colour.
          lines([
            stroke('#FFFFFF', b * 0.3, { opacity: track((t) => 26 + 60 * l.hot(t), l.litAt, end, 1) }),
            stroke(HOT, b, { opacity: track((t) => 85 * l.hot(t), l.litAt, end, 1) }),
            stroke(l.color, b),
          ]),
        ],
        { ...lit, opacity: track((t) => 100 * l.shown(t), l.litAt, end, 0.5) },
      ),
    );
  }
  return [...cores, ...halos, ...unlit];
}

/** Sparks thrown out from a point, and the bright spot in the middle of them. */
export function sparks(
  name: string,
  at: number,
  x: number,
  y: number,
  o: { count: number; far: number; size: number; ms: number; core: number; seed: number; parent?: number },
): Layer[] {
  const layers: Layer[] = [];
  const end = at + o.ms;
  for (let i = 0; i < o.count; i++) {
    const angle = rnd(i + o.seed) * Math.PI * 2;
    const far = o.far * (0.27 + 0.73 * rnd(i + 50 + o.seed));
    const q: Fn = (t) => clamp((t - at) / o.ms);
    layers.push(
      layer(
        `${name}${i}`,
        [
          group([circle(o.size * 2), fill(HOT)]),
          group([circle(o.size * 3.6), fill('rgba(190,255,90,0.18)')]),
          group([circle(o.size * 6), fill('rgba(170,255,70,0.08)')]),
        ],
        {
          parent: o.parent,
          from: at * 0.06,
          to: end * 0.06,
          at: track(
            (t) => [x + Math.cos(angle) * far * easeOut(q(t)), y + Math.sin(angle) * far * easeOut(q(t)) + o.far * 0.3 * q(t) * q(t), 0],
            at,
            end,
            o.far * 0.012,
          ),
          scale: track((t) => [100 - 85 * q(t), 100 - 85 * q(t), 100], at, end, 2),
          opacity: track((t) => 100 * (1 - q(t) * q(t)), at, end, 2),
        },
      ),
    );
  }
  const spot = (d: number, color: string) => group([circle(d), fill(color)]);
  layers.push(
    layer(
      `${name}-spot`,
      [
        spot(o.core * 2, '#FFFFFF'),
        // Many faint discs, so the edge is soft.
        ...Array.from({ length: 12 }, (_, i) => spot(o.core * (2.3 + i * 0.45), 'rgba(215,255,140,0.09)')),
      ],
      {
        parent: o.parent,
        from: at * 0.06,
        to: (at + 420) * 0.06,
        at: still([x, y, 0]),
        scale: track((t) => [100 * flash(t, at, 420), 100 * flash(t, at, 420), 100], at, at + 420, 2),
        opacity: track((t) => 100 * flash(t, at, 420), at, at + 420, 2),
      },
    ),
  );
  return layers;
}
