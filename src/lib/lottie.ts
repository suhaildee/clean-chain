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

/** Rounded, to keep documents small. */
const round = (n: number) => Math.round(n * 1000) / 1000;

/**
 * Turns a function of time (ms) into keyframes: it's read once a frame, then
 * every key that a straight line already covers to within `tolerance` is dropped.
 */
export function track(f: (ms: number) => number | Vec, fromMs: number, toMs: number, tolerance: number): Prop {
  const first = Math.round(fromMs * 0.06);
  const last = Math.max(first + 1, Math.round(toMs * 0.06));
  const values: Vec[] = [];
  for (let i = first; i <= last; i++) {
    const v = f(i / 0.06);
    values.push(Array.isArray(v) ? v : [v]);
  }
  const keep = new Set([0, values.length - 1]);
  const split = (a: number, b: number) => {
    let worst = tolerance;
    let at = -1;
    for (let i = a + 1; i < b; i++) {
      const p = (i - a) / (b - a);
      for (let d = 0; d < values[i].length; d++) {
        const off = Math.abs(values[i][d] - (values[a][d] + (values[b][d] - values[a][d]) * p));
        if (off > worst) {
          worst = off;
          at = i;
        }
      }
    }
    if (at < 0) return;
    keep.add(at);
    split(a, at);
    split(at, b);
  };
  split(0, values.length - 1);
  const single = values[0].length === 1;
  const value = (v: Vec) => (single ? round(v[0]) : v.map(round));
  const at = [...keep].sort((a, b) => a - b);
  // Nothing moves: one fixed value.
  if (at.length === 2 && values[0].every((v, d) => Math.abs(v - values[at[1]][d]) <= tolerance)) return still(value(values[at[1]]));
  return anim(at.map((i) => [first + i, value(values[i]), ease.linear]));
}

/** The same keyframes with every value passed through `f`, which must be a straight-line function. */
export function mapTrack(p: Prop, f: (n: number) => number): Prop {
  if (p.a === 0) return still(typeof p.k === 'number' ? round(f(p.k)) : p.k.map((n) => round(f(n))));
  return { a: 1, k: (p.k as { s: number[] }[]).map((key) => ({ ...key, s: key.s.map((n) => round(f(n))) })) };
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

/** A pill outline whose path starts at its left or right end. `w` and `h` are to the middle of the line. */
export function pill(w: number, h: number, start: 'left' | 'right'): Shape {
  const r = h / 2;
  const a = w / 2 - r;
  const k = r * 0.5523;
  const s = start === 'left' ? 1 : -1;
  const at = (list: Vec[]) => list.map(([x, y]) => [round(x * s), round(y * s)]);
  const v = at([
    [-a - r, 0],
    [-a, -r],
    [a, -r],
    [a + r, 0],
    [a, r],
    [-a, r],
  ]);
  const i = at([
    [0, k],
    [-k, 0],
    [0, 0],
    [0, -k],
    [k, 0],
    [0, 0],
  ]);
  const o = at([
    [0, -k],
    [0, 0],
    [k, 0],
    [0, k],
    [0, 0],
    [-k, 0],
  ]);
  return { ty: 'sh', d: 1, ks: { a: 0, k: { c: true, v, i, o } }, nm: 'pill' };
}

/** Draws only part of the path before it in the group, from `start` to `end` percent. */
export function trim(start: Prop, end: Prop): Shape {
  return { ty: 'tm', s: start, e: end, o: still(0), m: 1, nm: 'trim' };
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

export function group(items: Shape[], nm = 'group', o: { at?: Vec; rotate?: number } = {}): Shape {
  return {
    ty: 'gr',
    nm,
    it: [
      ...items,
      {
        ty: 'tr',
        p: still(o.at ?? [0, 0]),
        a: still([0, 0]),
        s: still([100, 100]),
        r: still(o.rotate ?? 0),
        o: still(100),
        sk: still(0),
        sa: still(0),
      },
    ],
  };
}

// Layers ----------------------------------------------------------------------

export interface LayerOpts {
  at?: Prop;
  scale?: Prop;
  rotate?: Prop;
  opacity?: Prop;
  /** The point that sits at `at`, and that it scales and turns around. */
  anchor?: Prop;
  /** Follow the layer with this `ind` (its place, size and turn, not its opacity). */
  parent?: number;
  /** A fixed number for this layer, so others can name it as their parent. */
  ind?: number;
  /** First and last frame the layer shows. */
  from?: number;
  to?: number;
}

export function layer(nm: string, shapes: Shape[], o: LayerOpts = {}) {
  return {
    ddd: 0,
    ty: 4,
    nm,
    ...(o.ind === undefined ? {} : { ind: o.ind }),
    ...(o.parent === undefined ? {} : { parent: o.parent }),
    sr: 1,
    ks: {
      o: o.opacity ?? still(100),
      r: o.rotate ?? still(0),
      p: o.at ?? still([0, 0, 0]),
      a: o.anchor ?? still([0, 0, 0]),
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
    layers: layers.map((l, i) => ({ ...l, ind: l.ind ?? i + 1, op: Math.min(l.op, frames) })),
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
