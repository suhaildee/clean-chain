/**
 * A tiny Lottie writer. Our animations are built in code instead of shipped as
 * designer JSON files, so they use the live theme colours (light and dark) and
 * stay small. Each builder returns a plain Lottie document that
 * lottie-react-native plays. Times are in frames at 60 fps.
 */

export type Vec = number[];
export type Rgba = [number, number, number, number];

/** A cubic-bezier ease between two keyframes: [x1, y1, x2, y2]. */
export type Ease = [number, number, number, number];

export const ease = {
  out: [0.16, 1, 0.3, 1] as Ease,
  inOut: [0.65, 0, 0.35, 1] as Ease,
  in: [0.5, 0, 0.75, 0] as Ease,
  linear: [0, 0, 1, 1] as Ease,
  /** Overshoots a little, then settles. */
  spring: [0.34, 1.56, 0.64, 1] as Ease,
  /** Gravity: slow at the top, faster on the way down. */
  fall: [0.4, 0, 0.9, 0.6] as Ease,
};

/** [frame, value, ease to the next key]. The last key's ease is ignored. */
export type Key = [number, number | Vec, Ease?];

export type Prop = { a: 0; k: number | Vec } | { a: 1; k: object[] };

export function still(v: number | Vec): Prop {
  return { a: 0, k: v };
}

export function anim(keys: Key[]): Prop {
  if (keys.length === 1) return still(keys[0][1]);
  return {
    a: 1,
    k: keys.map(([t, v, e = ease.inOut], i) => {
      const s = Array.isArray(v) ? v : [v];
      if (i === keys.length - 1) return { t, s };
      return { t, s, o: { x: [e[0]], y: [e[1]] }, i: { x: [e[2]], y: [e[3]] } };
    }),
  };
}

/** "#84CC16", "#FFF" or "rgba(132,204,22,0.3)" to Lottie's 0..1 colour. */
export function rgba(color: string): Rgba {
  const m = color.match(/rgba?\(([^)]+)\)/);
  if (m) {
    const [r, g, b, a = '1'] = m[1].split(',').map((x) => x.trim());
    return [Number(r) / 255, Number(g) / 255, Number(b) / 255, Number(a)];
  }
  let h = color.replace('#', '');
  if (h.length === 3) h = h.replace(/./g, (x) => x + x);
  const n = parseInt(h.slice(0, 6), 16);
  const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, a];
}

// Shapes ----------------------------------------------------------------------

type Shape = Record<string, unknown>;

export function rect(w: number, h: number, r: number, at: Vec = [0, 0]): Shape {
  return { ty: 'rc', d: 1, s: still([w, h]), p: still(at), r: still(r), nm: 'rect' };
}

export function circle(d: number | Prop, at: Vec = [0, 0]): Shape {
  const size = typeof d === 'number' ? still([d, d]) : d;
  return { ty: 'el', d: 1, s: size, p: still(at), nm: 'circle' };
}

export function stroke(color: string, width: number | Prop, opts: { dash?: [number, number]; opacity?: Prop } = {}): Shape {
  const c = rgba(color);
  const s: Shape = {
    ty: 'st',
    c: still([c[0], c[1], c[2], 1]),
    o: opts.opacity ?? still(c[3] * 100),
    w: typeof width === 'number' ? still(width) : width,
    lc: 2,
    lj: 2,
    ml: 4,
    nm: 'stroke',
  };
  if (opts.dash) {
    s.d = [
      { n: 'd', nm: 'dash', v: still(opts.dash[0]) },
      { n: 'g', nm: 'gap', v: still(opts.dash[1]) },
      { n: 'o', nm: 'offset', v: still(0) },
    ];
  }
  return s;
}

export function fill(color: string, opacity?: Prop): Shape {
  const c = rgba(color);
  return { ty: 'fl', c: still([c[0], c[1], c[2], 1]), o: opacity ?? still(c[3] * 100), r: 1, nm: 'fill' };
}

export function group(items: Shape[], nm = 'group'): Shape {
  return {
    ty: 'gr',
    nm,
    it: [
      ...items,
      { ty: 'tr', p: still([0, 0]), a: still([0, 0]), s: still([100, 100]), r: still(0), o: still(100), sk: still(0), sa: still(0) },
    ],
  };
}

// Layers ----------------------------------------------------------------------

export interface LayerOpts {
  at?: Prop;
  scale?: Prop;
  rotate?: Prop;
  opacity?: Prop;
  /** First and last frame the layer shows. */
  from?: number;
  to?: number;
}

export function layer(nm: string, shapes: Shape[], o: LayerOpts = {}) {
  return {
    ddd: 0,
    ty: 4,
    nm,
    sr: 1,
    ks: {
      o: o.opacity ?? still(100),
      r: o.rotate ?? still(0),
      p: o.at ?? still([0, 0, 0]),
      a: still([0, 0, 0]),
      s: o.scale ?? still([100, 100, 100]),
    },
    ao: 0,
    shapes,
    ip: o.from ?? 0,
    op: o.to ?? 9999,
    st: 0,
    bm: 0,
  };
}

export type Layer = ReturnType<typeof layer>;

/** Layers are listed top first, as in After Effects. */
export function doc(nm: string, w: number, h: number, frames: number, layers: Layer[]) {
  return {
    v: '5.7.4',
    fr: 60,
    ip: 0,
    op: frames,
    w,
    h,
    nm,
    ddd: 0,
    assets: [],
    layers: layers.map((l, i) => ({ ...l, ind: i + 1, op: Math.min(l.op, frames) })),
  };
}

export type LottieDoc = ReturnType<typeof doc>;

/** A small seeded random, so an animation looks the same every time. */
export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
