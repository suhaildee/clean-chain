/**
 * The glow when a link is earned (Dee, Dec 23 2026), in the look of the opening:
 * - checkinGlow: today's link knocks onto yesterday's, sparks and lights up.
 * - milestoneGlow: light runs along every link of the chain.
 * - groupGlow: everyone is in, so today's group link sparks and the whole chain lights.
 * - chainRun: a finished chain, on the screens about what comes next.
 * Each ends on a still, lit frame, which is also what Reduce Motion shows.
 */
import {
  clamp,
  drawLinks,
  easeIn,
  easeOut,
  flash,
  glide,
  JOINT,
  LIME,
  LIME_POSE,
  ramp,
  sparks,
  UNLIT,
  WHITE_POSE,
  type Fn,
  type Link,
} from './glow';
import { doc, fill, group, layer, pill, rect, still, stroke, track, type Layer } from './lottie';

const always: Fn = () => 1;

/** When the links meet, in ms. */
export const CHECKIN_HIT = 720;

/** 280 x 280. `first`: the chain's first link, with no yesterday to join. */
function checkinScene(first: boolean) {
  const S = 280;
  const ZOOM = 1.9;
  const CAMERA = 100;
  const hit = CHECKIN_HIT;
  const end = 2300;
  // 1 apart, 0 joined, a little under 0 as they knock together.
  const apart: Fn = (t) => (t < 420 ? 1 : t < hit ? 1 - 1.12 * ramp(t, 420, hit - 420, easeIn) : -0.12 * (1 - ramp(t, hit, 260, easeOut)));
  const today: Link = {
    name: 'today',
    color: LIME,
    w: LIME_POSE.w,
    x: (t) => (first ? 0 : LIME_POSE.x + 20 * apart(t)),
    y: (t) => (first ? 0 : LIME_POSE.y - 20 * apart(t)),
    r: (t) => LIME_POSE.r - (first ? 0 : 9 * apart(t)),
    shown: (t) => ramp(t, 60, 300),
    litAt: hit,
    run: (t) => ramp(t, hit, 520, easeOut),
    from: 'left',
    hot: (t) => flash(t, hit, 1000),
  };
  const yesterday: Link = {
    name: 'yesterday',
    color: LIME,
    w: WHITE_POSE.w,
    x: (t) => WHITE_POSE.x - 7 * apart(t),
    y: (t) => WHITE_POSE.y + 5 * apart(t),
    r: (t) => WHITE_POSE.r - 3 * apart(t),
    shown: (t) => ramp(t, 0, 260),
    litAt: 0,
    run: always,
    from: 'right',
    hot: (t) => 0.45 * flash(t, hit, 700),
  };
  // The lower left end of today's link, where the light goes in.
  const spark = first ? { x: -(LIME_POSE.w / 2 - 5) * Math.SQRT1_2, y: (LIME_POSE.w / 2 - 5) * Math.SQRT1_2 } : JOINT;
  const middle = first ? { x: 0, y: 0 } : { x: 1, y: -22 };
  return doc('checkin-glow', S, S, end * 0.06, [
    ...sparks('spark', hit, spark.x, spark.y, { count: 20, far: 62, size: 1.25, ms: 950, core: 5, seed: 11, parent: CAMERA }),
    ...drawLinks(first ? [today] : [yesterday, today], end, () => ZOOM, CAMERA, 0.9),
    layer('camera', [], {
      ind: CAMERA,
      at: still([S / 2, S / 2, 0]),
      anchor: still([middle.x, middle.y, 0]),
      scale: still([100 * ZOOM, 100 * ZOOM, 100]),
      opacity: still(0),
    }),
  ]);
}

export const checkinGlow = () => checkinScene(false);
export const firstLinkGlow = () => checkinScene(true);

/** From one link to the next in the logo's zigzag, and the room one row needs. */
const STEP = 36.1;
const ROW_W = 34;
const ROW_H = 72;

/** How many links in a row: as few as fit the height, so links stay big, but without leaving a stub of a last row. */
export function milestoneRows(n: number, width: number, maxHeight: number) {
  const layout = (cols: number) => {
    const scale = Math.min(1.1, width / (cols * STEP + ROW_W));
    const rows = Math.ceil(n / cols);
    return { cols, rows, scale, height: rows * ROW_H * scale };
  };
  let least = Math.min(n, 7);
  while (least < n && layout(least).height > maxHeight) least++;
  const lastRow = (cols: number) => (n % cols || cols) / cols;
  let best = least;
  for (let cols = least + 1; cols <= Math.min(n, least + 5); cols++) if (lastRow(cols) > lastRow(best)) best = cols;
  return layout(best);
}

/** When the light sets off, and how long it takes to reach the last link. The number counts up with it. */
export const MILESTONE_START = 450;
export const milestoneMs = (n: number) => Math.round(1300 + 260 * Math.log2(Math.max(1, n / 4)));
export const milestoneEase = glide;

/** The room around the chain for its light, in points. */
export const GLOW_PAD = 40;

/** The whole chain, `n` links, in a space `width` wide. Rows run left, then right, like one long chain. */
export function milestoneGlow(n: number, width: number, maxHeight: number) {
  const { cols, rows, scale, height } = milestoneRows(n, width - 2 * GLOW_PAD * 0.6, maxHeight);
  const W = width;
  const H = height + 2 * GLOW_PAD;
  const start = MILESTONE_START;
  const ms = milestoneMs(n);
  const arrive = start + ms;
  const end = arrive + 1500;
  /** How many links the light has reached. */
  const light: Fn = (t) => n * ramp(t, start, ms, glide);
  /** The moment it reaches link `i`. */
  const reached = (i: number) => {
    let lo = start;
    let hi = arrive;
    while (hi - lo > 4) {
      const m = (lo + hi) / 2;
      if (light(m) < i) lo = m;
      else hi = m;
    }
    return hi;
  };
  const poses = Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / cols);
    const inRow = Math.min(cols, n - row * cols);
    const back = row % 2 === 1;
    // A short last row sits in the middle.
    const x = (i % cols) - (inRow - 1) / 2;
    const under = i % 2 === 0;
    const pose = under ? WHITE_POSE : LIME_POSE;
    const side = back ? -1 : 1;
    return {
      under,
      back,
      w: pose.w,
      x: W / 2 + side * (x * STEP + (under ? 1 : -1) * 0.9) * scale,
      y: GLOW_PAD + (row + 0.5) * ROW_H * scale + (under ? 8 : -8) * scale,
      r: side * pose.r,
    };
  });
  const surge: Fn = (t) => 0.55 * flash(t, arrive, 900);
  const last = poses[n - 1];
  const burst = sparks('land', arrive, last.x, last.y, {
    count: 22,
    far: 40 + 60 * scale,
    size: 2,
    ms: 1050,
    core: 4 + 4 * scale,
    seed: 40,
  });

  // Up to about a month, every link is drawn like the logo's, with the light running round it.
  if (n <= 31) {
    const links: Link[] = poses.map((p, i) => {
      const at = reached(i);
      const by = Math.max(at + 160, reached(i + 1) + 60);
      return {
        name: `link${i}`,
        color: LIME,
        w: p.w * scale,
        h: 41 * scale,
        b: 10.2 * scale,
        x: () => p.x,
        y: () => p.y,
        r: () => p.r,
        shown: (t) => ramp(t, 0, 300),
        litAt: at,
        run: (t) => ramp(t, at, by - at, easeOut),
        from: p.back ? 'right' : 'left',
        hot: (t) => Math.max(0.7 * flash(t, at, 700), surge(t)),
      };
    });
    const under = links.filter((_, i) => poses[i].under);
    const over = links.filter((_, i) => !poses[i].under);
    return doc('milestone-glow', W, H, end * 0.06, [
      ...burst,
      ...drawLinks([...under, ...over], end, always, undefined, Math.max(0.5, scale * 0.75)),
    ]);
  }

  // Longer chains have small links: they light a few at a time, with one soft light along each row.
  const together = Math.max(1, Math.round(n / 80));
  const shape = (p: (typeof poses)[number], strokes: ReturnType<typeof stroke>[]) =>
    group([pill((p.w - 10.2) * scale, (41 - 10.2) * scale, 'left'), ...strokes], 'link', { at: [p.x, p.y], rotate: p.r });
  const cores: Layer[] = [];
  for (let i = 0; i < n; i += together) {
    const some = poses.slice(i, i + together);
    const at = reached(i);
    cores.push(
      layer(
        `links${i}`,
        // The last shape is the lowest, so over-links go first.
        [...some.filter((p) => !p.under), ...some.filter((p) => p.under)].map((p) =>
          shape(p, [
            stroke('#FFFFFF', 3 * scale, { opacity: track((t) => 26 + 60 * Math.max(flash(t, at, 600), surge(t)), at, end, 2) }),
            stroke(LIME, 10.2 * scale),
          ]),
        ),
        { from: at * 0.06, opacity: track((t) => 100 * ramp(t, at, 120, easeOut), at, end, 1) },
      ),
    );
  }
  const halos: Layer[] = [];
  for (let row = 0; row < rows; row++) {
    const inRow = poses.slice(row * cols, (row + 1) * cols);
    const a = inRow[0].x;
    const b = inRow[inRow.length - 1].x;
    const y = GLOW_PAD + (row + 0.5) * ROW_H * scale;
    const at = reached(row * cols);
    const by = reached(row * cols + inRow.length);
    // Many faint bars, each taller than the last, growing with the light.
    const grow: Fn = (t) => clamp((light(t) - row * cols) / inRow.length);
    halos.push(
      layer(
        `row${row}-light`,
        Array.from({ length: 12 }, (_, i) => {
          const h = (50 + 5.5 * (i + 1)) * scale + i * 1.6;
          return group([rect(Math.abs(b - a) + h, h, h / 2, [((b > a ? 1 : -1) * Math.abs(b - a)) / 2, 0]), fill('rgba(99,211,18,0.028)')]);
        }),
        {
          from: at * 0.06,
          at: still([a, y, 0]),
          scale: track((t) => [Math.max(1, 100 * grow(t)), 100, 100], at, by, 0.5),
          opacity: track((t) => 70 * ramp(t, at, 250) + 30 * Math.min(1, 1.8 * surge(t)), at, end, 1),
        },
      ),
    );
  }
  const unlit = layer(
    'unlit',
    [...poses.filter((p) => !p.under), ...poses.filter((p) => p.under)].map((p) => shape(p, [stroke(UNLIT, 10.2 * scale)])),
    {
      opacity: track((t) => 100 * ramp(t, 0, 300), 0, end, 1),
    },
  );
  return doc('milestone-glow', W, H, end * 0.06, [...burst, ...cores.reverse(), ...halos, unlit]);
}

/** The app's own chain (components/Chain.tsx): links 28 x 18, one every 36, rows 30 apart. */
const G = { w: 28, h: 18, b: 4, step: 36, row: 30, pad: 24 };
const GROUP_ROWS = 3;

/** The newest links that fit on a card `width` wide, and the size of the scene with room for its light. */
export function groupGlowSize(links: number, width: number) {
  const cols = Math.max(2, Math.floor((width - G.w) / G.step) + 1);
  const shown = Math.min(links, cols * GROUP_ROWS);
  const rows = Math.ceil(shown / cols);
  return { cols, shown, rows, pad: G.pad, width: width + 2 * G.pad, height: rows * G.row - (G.row - G.h) + 2 * G.pad };
}

/**
 * The group's chain on its dark card. It starts as it looked before the last
 * friend checked in; today's link sparks and the light runs back along the rest.
 */
export function groupGlow(links: number, width: number) {
  const size = groupGlowSize(links, width);
  const { cols, shown } = size;
  const hit = 700;
  const ms = 500 + 45 * shown;
  const end = hit + ms + 1400;
  const at = (i: number) => ({ x: G.pad + G.w / 2 + (i % cols) * G.step, y: G.pad + G.h / 2 + Math.floor(i / cols) * G.row });
  const last = shown - 1;
  const apart: Fn = (t) => (t < hit ? 1 - 1.15 * ramp(t, 380, hit - 380, easeIn) : -0.15 * (1 - ramp(t, hit, 260, easeOut)));
  const links_: Link[] = [];
  const bars: Layer[] = [];
  const warmAt = (i: number) => hit + 60 + ((last - i) / Math.max(1, last)) * ms;
  for (let i = 0; i <= last; i++) {
    const { x, y } = at(i);
    const today = i === last;
    const warm = warmAt(i);
    // Alone on its row, it drops in from above; otherwise it slides on from the right.
    const slides = i % cols > 0;
    links_.push({
      name: `link${i}`,
      color: LIME,
      w: G.w,
      h: G.h,
      b: G.b,
      x: (t) => x + (today && slides ? 9 * apart(t) : 0),
      y: (t) => y - (today && !slides ? 6 * apart(t) : 0),
      r: () => 0,
      shown: always,
      // Earlier links are already lime; the light passing makes them glow.
      litAt: today ? hit : warm,
      run: today ? (t) => ramp(t, hit, 380, easeOut) : always,
      from: 'left',
      hot: (t) => (today ? flash(t, hit, 900) : 0.75 * flash(t, warm, 700)),
    });
    if (i < last) {
      // The short bar that joins this link to the next, as in Chain.
      const next = i + 1 === last;
      if ((i + 1) % cols === 0) continue;
      bars.push(
        layer(`bar${i}`, [group([rect(16, 5, 2.5), fill(LIME)])], {
          at: still([x + G.step / 2, y, 0]),
          from: next ? hit * 0.06 : 0,
          opacity: next ? track((t) => 100 * ramp(t, hit, 120), hit, end, 1) : still(100),
        }),
      );
    }
  }
  // The chain as it was, under the light: plain lime links.
  const plain = layer(
    'chain',
    links_.slice(0, last).map((l) => group([pill(G.w - G.b, G.h - G.b, 'left'), stroke(LIME, G.b)], 'link', { at: [l.x(0), l.y(0)] })),
  );
  const drawn = drawLinks(links_, end, always, undefined, 0.42);
  // Everything lit goes over the plain chain, which hides the unlit copies of links that were never dark.
  const isUnlit = (l: Layer) => l.nm.endsWith('-unlit');
  const todayUnlit = drawn.filter((l) => l.nm === `link${last}-unlit`);
  const { x, y } = at(last);
  const joint = last % cols > 0 ? { x: x - G.w / 2, y } : { x, y: y - G.h / 2 };
  return doc('group-glow', size.width, size.height, end * 0.06, [
    ...sparks('spark', hit, joint.x, joint.y, { count: 16, far: 38, size: 0.9, ms: 800, core: 3.5, seed: 5 }),
    ...bars,
    ...drawn.filter((l) => !isUnlit(l)),
    ...(last > 0 ? [plain] : []),
    ...todayUnlit,
  ]);
}

/**
 * A finished chain on a dark card (Dee, Dec 26 2026):
 * - finish: light runs from the first link to the last, which sparks.
 * - next: the same light, then a new link slides on and waits.
 * - calm: a slow light along the chain, with no sparks.
 */
export type ChainRunKind = 'finish' | 'next' | 'calm';

/** The newest links that fit in three rows, plus the place for the one that waits. */
export function chainRunSize(links: number, width: number, kind: ChainRunKind) {
  const cols = Math.max(2, Math.floor((width - G.w) / G.step) + 1);
  const waiting = kind === 'next' ? 1 : 0;
  const shown = Math.min(links, cols * GROUP_ROWS - waiting);
  const rows = Math.max(1, Math.ceil((shown + waiting) / cols));
  return { cols, shown, rows, pad: G.pad, width: width + 2 * G.pad, height: rows * G.row - (G.row - G.h) + 2 * G.pad };
}

export function chainRun(links: number, width: number, kind: ChainRunKind) {
  const size = chainRunSize(links, width, kind);
  const { cols, shown } = size;
  const calm = kind === 'calm';
  const start = 400;
  const ms = shown > 0 ? (calm ? 1100 + 45 * shown : 500 + 40 * shown) : 0;
  const arrive = start + ms;
  const end = arrive + 1500;
  const total = shown + (kind === 'next' ? 1 : 0);
  // Each row sits in the middle of the card.
  const at = (i: number) => {
    const row = Math.floor(i / cols);
    const inRow = Math.min(cols, total - row * cols);
    return { x: size.width / 2 + ((i % cols) - (inRow - 1) / 2) * G.step, y: G.pad + G.h / 2 + row * G.row };
  };
  const reached = (i: number) => start + (shown > 1 ? i / (shown - 1) : 1) * ms;
  const bar = (i: number, from: number, color: string) => {
    const { x, y } = at(i);
    return layer(`bar${i}`, [group([rect(16, 5, 2.5), fill(color)])], {
      at: still([x + G.step / 2, y, 0]),
      from: from * 0.06,
      opacity: from > 0 ? track((t) => 100 * ramp(t, from, 200), from, end, 1) : still(100),
    });
  };
  const joined = (i: number) => (i + 1) % cols !== 0;

  const drawn: Link[] = Array.from({ length: shown }, (_, i) => {
    const { x, y } = at(i);
    const when = reached(i);
    return {
      name: `link${i}`,
      color: LIME,
      w: G.w,
      h: G.h,
      b: G.b,
      x: () => x,
      y: () => y,
      r: () => 0,
      shown: always,
      litAt: when,
      run: (t) => ramp(t, when, calm ? 500 : 260, easeOut),
      from: 'left',
      hot: (t) => (calm ? 0.3 : 0.75) * flash(t, when, calm ? 1200 : 700),
    };
  });
  const lit: Layer[] = [];
  const dark: Layer[] = [];
  for (let i = 0; i < shown - 1; i++) {
    if (!joined(i)) continue;
    lit.push(bar(i, reached(i + 1), LIME));
    dark.push({ ...bar(i, 0, UNLIT), nm: `bar${i}-unlit` });
  }

  const waiting: Layer[] = [];
  if (kind === 'next') {
    const i = shown;
    const { x, y } = at(i);
    const slides = i % cols > 0;
    const p: Fn = (t) => ramp(t, arrive, 520, easeOut);
    waiting.push(
      layer('waiting', [group([pill(G.w - G.b, G.h - G.b, 'left'), stroke('#A1A1AA', G.b)])], {
        from: arrive * 0.06,
        at: track((t) => [x + (slides ? 16 * (1 - p(t)) : 0), y - (slides ? 0 : 10 * (1 - p(t))), 0], arrive, end, 0.05),
        opacity: track((t) => 100 * p(t), arrive, end, 1),
      }),
    );
    if (shown > 0 && joined(shown - 1)) waiting.push(bar(shown - 1, arrive + 320, LIME));
  }

  const last = at(Math.max(0, shown - 1));
  return doc('chain-run', size.width, size.height, end * 0.06, [
    ...(kind === 'finish' && shown > 0
      ? sparks('spark', arrive, last.x + G.w / 2, last.y, { count: 18, far: 42, size: 1, ms: 900, core: 3.5, seed: 23 })
      : []),
    ...waiting,
    ...lit,
    ...drawLinks(drawn, end, always, undefined, 0.42),
    ...dark,
  ]);
}
