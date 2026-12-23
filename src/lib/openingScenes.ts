/**
 * The two opening animations (Dee's pick, Dec 23 2026: "spark" and "close-up"
 * combined), written as Lottie documents the size of the screen.
 * - sparkOpen: every cold start. The unlit logo knocks together, sparks and lights up.
 * - sparkIntro: before onboarding. The camera dives in on the two unlit links;
 *   the spark lights a whole chain, and the camera follows the light to the logo.
 *
 * Both begin on exactly the native splash picture (assets/images/splash-icon.png).
 * Motion is written as plain functions of time in ms, then turned into the
 * fewest keyframes that follow them.
 */
import { circle, doc, fill, group, layer, mapTrack, pill, still, stroke, track, trim, type Layer } from './lottie';

export const OPENING_BG = '#111113';
/** An unlit link. The same colour as in the splash picture. */
const UNLIT = '#36373D';
const LIME = '#93DC1C';
const GLOW = '#63D312';
const WHITE = '#FFFFFF';
const HOT = '#F0FFC8';

/** The splash picture is 600 px wide, shown 220 pt wide (app.json). */
export const SPLASH_SCALE = 220 / 600;
const K = SPLASH_SCALE;
/** The logo's links, measured from the middle of the splash picture. */
const LIME_POSE = { x: 42.5 * K, y: -80.5 * K, w: 206.75 * K, r: -45 };
const WHITE_POSE = { x: -56 * K, y: -33 * K, w: 168.3 * K, r: 40.5 };
const LINK_H = 112 * K;
const LINK_B = 28 * K;
/** Where the two links cross. */
const JOINT = { x: -13 * K, y: -30 * K };

/** When things happen, in ms. The words and the fade in components/Opening.tsx follow these too. */
export const QUICK = { hit: 460, end: 1050 };
export const INTRO = { hit: 1000, pullBack: 2250, arrive: 3300, end: 5100 };

type Fn = (t: number) => number;

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const mix = (a: number, b: number, p: number) => a + (b - a) * p;
const easeInOut: Fn = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeOut: Fn = (x) => 1 - Math.pow(1 - x, 3);
const easeIn: Fn = (x) => x * x * x;
const glide: Fn = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
const ramp = (t: number, from: number, ms: number, e: Fn = easeInOut) => e(clamp((t - from) / ms));
/** 1 at `at`, dying away over `ms`. */
const flash = (t: number, at: number, ms: number) => (t < at ? 0 : 1 - ramp(t, at, ms, easeOut));

/** A steady pseudo-random number for sparks: the same every time. */
const rnd = (n: number) => {
  const v = Math.sin(n * 127.1 + 3.7) * 43758.5;
  return v - Math.floor(v);
};

interface Link {
  name: string;
  w: number;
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
 */
function drawLinks(links: Link[], sceneEnd: number, zoom: Fn, parent?: number): Layer[] {
  const unlit: Layer[] = [];
  const halos: Layer[] = [];
  const cores: Layer[] = [];
  for (const l of links) {
    const end = l.until ?? sceneEnd;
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
        pill(l.w - LINK_B, LINK_H - LINK_B, l.from === 'left' ? 'right' : 'left'),
        trim(
          track((t) => 50 - 50 * l.run(t), l.litAt, end, 0.3),
          track((t) => 50 + 50 * l.run(t), l.litAt, end, 0.3),
        ),
        ...strokes,
      ]);
    unlit.unshift(
      layer(`${l.name}-unlit`, [group([pill(l.w - LINK_B, LINK_H - LINK_B, 'left'), stroke(UNLIT, LINK_B)])], {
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
                mapTrack(thin, (n) => LINK_B + 2 * beyond * n),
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
            stroke('#FFFFFF', LINK_B * 0.3, { opacity: track((t) => 26 + 60 * l.hot(t), l.litAt, end, 1) }),
            stroke(HOT, LINK_B, { opacity: track((t) => 85 * l.hot(t), l.litAt, end, 1) }),
            stroke(l.color, LINK_B),
          ]),
        ],
        { ...lit, opacity: track((t) => 100 * l.shown(t), l.litAt, end, 0.5) },
      ),
    );
  }
  return [...cores, ...halos, ...unlit];
}

/** Sparks thrown out from a point, and the bright spot in the middle of them. */
function sparks(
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

/** Every cold start, about a second. `end` is when the app starts to show; the scene runs on under the fade. */
export function sparkOpen(width: number, height: number) {
  const { hit } = QUICK;
  const end = QUICK.end + 500;
  const cx = width / 2;
  const cy = height / 2;
  // 0 joined, 1 apart, a little under 0 as they knock together.
  const apart: Fn = (t) =>
    t < 320 ? ramp(t, 90, 230) : t < hit ? 1 - 1.1 * ramp(t, 320, hit - 320, easeIn) : -0.1 * (1 - ramp(t, hit, 220, easeOut));
  const common = { shown: () => 1, litAt: hit, run: (t: number) => ramp(t, hit, 380, easeOut), hot: (t: number) => flash(t, hit, 700) };
  const links: Link[] = [
    {
      ...common,
      name: 'white',
      color: WHITE,
      w: WHITE_POSE.w,
      from: 'right',
      x: (t) => cx + WHITE_POSE.x - 15 * apart(t),
      y: (t) => cy + WHITE_POSE.y + 11 * apart(t),
      r: (t) => WHITE_POSE.r - 6 * apart(t),
    },
    {
      ...common,
      name: 'lime',
      color: LIME,
      w: LIME_POSE.w,
      from: 'left',
      x: (t) => cx + LIME_POSE.x + 15 * apart(t),
      y: (t) => cy + LIME_POSE.y - 15 * apart(t),
      r: (t) => LIME_POSE.r - 5 * apart(t),
    },
  ];
  return doc('spark-open', width, height, end * 0.06, [
    ...sparks('spark', hit, cx + JOINT.x, cy + JOINT.y, { count: 20, far: 100, size: 1.6, ms: 650, core: 7, seed: 0 }),
    ...drawLinks(links, end, () => 1),
  ]);
}

/** Before onboarding, about five seconds. */
export function sparkIntro(width: number, height: number) {
  const { hit, pullBack, arrive } = INTRO;
  const end = INTRO.end + 500;
  /** How many links the chain has before the logo's own two. */
  const N = 8;
  /** From one link to the next. The zigzag repeats the logo, so either end can pass for it. */
  const step = 36.1;
  const start = -N * step;

  // The camera: dives in on the first two links, rides with the light, then pulls back to the last two.
  const dive: Fn = (t) => ramp(t, 120, 620);
  const back: Fn = (t) => ramp(t, pullBack, 1150);
  const light: Fn = (t) => mix(start + JOINT.x, 66, ramp(t, hit + 60, arrive - hit - 60, glide));
  const shake: Fn = (t) => (t > hit ? Math.exp(-(t - hit) / 110) * 1.6 : 0);
  const zoom: Fn = (t) => mix(mix(1, 4.9, dive(t)), 1, back(t));
  const camX: Fn = (t) => {
    const near = mix(start, start + JOINT.x, dive(t));
    return mix(mix(near, light(t) + 2, ramp(t, hit + 60, 500)), 0, back(t)) + shake(t) * Math.sin(t / 17);
  };
  const camY: Fn = (t) => mix(-20 * dive(t), 0, back(t)) + shake(t) * Math.cos(t / 13);
  const turn: Fn = (t) => -14 * dive(t) * (1 - back(t));

  const apart: Fn = (t) =>
    t < 700 ? ramp(t, 200, 500) : t < hit ? 1 - 1.07 * ramp(t, 700, hit - 700, easeIn) : -0.07 * (1 - ramp(t, hit, 300, easeOut));
  const leaves: Fn = (t) => 1 - ramp(t, arrive + 50, 420);
  const waits: Fn = (t) => ramp(t, 250, 400);
  const landing: Fn = (t) => 0.8 * flash(t, arrive, 900);

  const links: Link[] = [];
  // White-shaped links sit under lime-shaped ones, as in the logo.
  for (const under of [true, false]) {
    for (let j = -N; j <= 1; j++) {
      if ((j % 2 === 0) !== under) continue;
      const pose = under ? WHITE_POSE : LIME_POSE;
      const x = pose.x + (under ? j : j - 1) * step;
      const inLogo = j >= 0;
      const first = j === -N;
      const reach: Fn = (t) => (t < hit ? 0 : clamp((light(t) - (x - 24)) / 48));
      // The first moment the light touches it.
      let litAt = hit;
      while (!first && litAt < arrive && reach(litAt) <= 0) litAt += 10;
      const cooling: Fn = (t) => (reach(t) < 1 ? 1 : 1 - clamp((light(t) - x - 24) / 70));
      links.push({
        name: `link${j + N}`,
        w: pose.w,
        color: j === 0 ? WHITE : LIME,
        litAt,
        until: inLogo ? undefined : arrive + 480,
        from: first ? 'right' : 'left',
        x: (t) => (first ? x - 34 * apart(t) : x),
        y: (t) => (first ? pose.y + 15 * apart(t) : pose.y),
        r: (t) => (first ? pose.r - 16 * apart(t) : pose.r),
        // The first two are the splash logo; the rest appear as the camera dives in.
        shown: (t) => (j <= -N + 1 ? 1 : waits(t)) * (inLogo ? 1 : leaves(t)),
        run: first ? (t) => ramp(t, hit, 420, easeOut) : reach,
        hot: first ? (t) => 0.6 * flash(t, hit, 900) : (t) => Math.max(0.45 * cooling(t) * (1 - ramp(t, arrive, 300)), landing(t)),
      });
    }
  }

  const CAMERA = 1000;
  return doc('spark-intro', width, height, end * 0.06, [
    ...sparks('land', arrive, width / 2 + JOINT.x, height / 2 + JOINT.y, { count: 20, far: 120, size: 1.7, ms: 900, core: 7, seed: 90 }),
    ...sparks('hit', hit, start + JOINT.x, JOINT.y, { count: 26, far: 46, size: 0.75, ms: 1000, core: 5, seed: 0, parent: CAMERA }),
    ...drawLinks(links, end, zoom, CAMERA),
    layer('camera', [], {
      ind: CAMERA,
      at: still([width / 2, height / 2, 0]),
      anchor: track((t) => [camX(t), camY(t), 0], 0, end, 0.05),
      scale: track((t) => [100 * zoom(t), 100 * zoom(t), 100], 0, end, 0.3),
      rotate: track(turn, 0, end, 0.03),
      opacity: still(0),
    }),
  ]);
}
