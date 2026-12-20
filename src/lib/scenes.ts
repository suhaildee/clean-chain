/**
 * The app's Lottie animations (Dee, Dec 20 2026), drawn in the theme colours.
 * Played by components/Motion.tsx. Each one ends on a calm still frame, which
 * is also what people with Reduce Motion see.
 */
import type { Colors } from '@/theme';

import { anim, circle, doc, ease, fill, group, layer, rect, seeded, still, stroke, type Key, type Layer } from './lottie';

/** One chain link, centred on 0,0, the same shape as components/Chain.tsx. */
function linkShape(w: number, h: number, color: string, width: number, dash?: [number, number]) {
  return group([rect(w, h, h / 2), stroke(color, width, { dash })], 'link');
}

/**
 * Check-in: today's link swings in and snaps onto yesterday's, with a soft
 * pulse and a few sparks where they meet. 280 x 280, about 1.7 s.
 */
export function linkSnap(c: Colors) {
  const F = 104;
  const hit = 44;
  const meet = [152, 134];
  const layers: Layer[] = [];

  // Sparks fly out from where the links meet.
  const rnd = seeded(7);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + rnd() * 0.4;
    const d = 54 + rnd() * 34;
    const to = [meet[0] + Math.cos(a) * d, meet[1] + Math.sin(a) * d, 0];
    layers.push(
      layer(`spark${i}`, [group([circle(i % 3 === 0 ? 9 : 6), fill(i % 2 ? c.primary : c.chain)])], {
        from: hit,
        at: anim([
          [hit, [meet[0], meet[1], 0], ease.out],
          [hit + 26, to],
        ]),
        scale: anim([
          [hit, [40, 40, 100], ease.out],
          [hit + 8, [110, 110, 100], ease.inOut],
          [hit + 30, [30, 30, 100]],
        ]),
        opacity: anim([
          [hit, 100, ease.linear],
          [hit + 14, 100, ease.in],
          [hit + 30, 0],
        ]),
      }),
    );
  }

  // Today's link: swings in from the top right, overshoots, settles.
  layers.push(
    layer('today', [linkShape(120, 76, c.chain, 18)], {
      from: 12,
      at: anim([
        [12, [262, 18, 0], ease.in],
        [hit, [182, 124, 0], ease.spring],
        [hit + 30, [182, 124, 0]],
      ]),
      rotate: anim([
        [12, 70, ease.in],
        [hit, -2, ease.spring],
        [hit + 34, -12],
      ]),
      scale: anim([
        [12, [55, 55, 100], ease.in],
        [hit, [100, 100, 100], ease.out],
        [hit + 6, [110, 90, 100], ease.spring],
        [hit + 24, [100, 100, 100]],
      ]),
      opacity: anim([
        [12, 0, ease.out],
        [20, 100],
      ]),
    }),
  );

  // Yesterday's link, which today's one joins.
  layers.push(
    layer('yesterday', [linkShape(104, 64, c.chainPending, 14)], {
      at: still([96, 150, 0]),
      rotate: anim([
        [0, -12, ease.linear],
        [hit, -12, ease.out],
        [hit + 8, -19, ease.spring],
        [hit + 34, -12],
      ]),
      scale: anim([
        [0, [70, 70, 100], ease.spring],
        [16, [100, 100, 100]],
      ]),
      opacity: anim([
        [0, 0, ease.out],
        [10, 100],
      ]),
    }),
  );

  // The pulse and glow behind them.
  layers.push(
    layer(
      'pulse',
      [
        group([
          circle(
            anim([
              [hit, [40, 40], ease.out],
              [hit + 40, [250, 250]],
            ]),
          ),
          stroke(
            c.chain,
            anim([
              [hit, 10, ease.out],
              [hit + 40, 1],
            ]),
          ),
        ]),
      ],
      {
        from: hit,
        at: still([meet[0], meet[1], 0]),
        opacity: anim([
          [hit, 80, ease.out],
          [hit + 40, 0],
        ]),
      },
    ),
  );
  layers.push(
    layer('glow', [group([circle(200), fill(c.glow)])], {
      at: still([140, 140, 0]),
      scale: anim([
        [0, [30, 30, 100], ease.out],
        [hit, [70, 70, 100], ease.spring],
        [hit + 30, [100, 100, 100]],
      ]),
      opacity: anim([
        [0, 0, ease.out],
        [hit, 60, ease.out],
        [hit + 10, 100, ease.inOut],
        [F, 70],
      ]),
    }),
  );

  return doc('link-snap', 280, 280, F, layers);
}

/**
 * Big milestones: little links, dots and dashes burst out from behind the
 * number, fall away and fade, leaving a soft glow. Square, about 2.3 s.
 */
export function milestoneBurst(c: Colors, pieces = 42) {
  const S = 440;
  const F = 140;
  const mid = S / 2;
  const g = 0.13;
  const colors = [c.chain, c.primary, c.accent, c.chain, c.text];
  const rnd = seeded(2026);
  const layers: Layer[] = [];

  for (let i = 0; i < pieces; i++) {
    // Mostly upward and out, a few sideways.
    const a = -Math.PI / 2 + (rnd() - 0.5) * Math.PI * 1.35;
    const v = 3.4 + rnd() * 3.6;
    const vx = Math.cos(a) * v;
    const vy = Math.sin(a) * v;
    const start = Math.floor(rnd() * 8);
    const life = 84 + Math.floor(rnd() * 40);
    const end = Math.min(F, start + life);
    const keys: Key[] = [];
    const steps = 7;
    for (let k = 0; k <= steps; k++) {
      const t = ((end - start) * k) / steps;
      keys.push([start + t, [mid + vx * t, mid + vy * t + 0.5 * g * t * t, 0], ease.linear]);
    }
    const color = colors[i % colors.length];
    const kind = i % 3;
    const shape =
      kind === 0
        ? group([rect(18, 11, 5.5), stroke(color, 3.2)], 'link')
        : kind === 1
          ? group([circle(7 + rnd() * 4), fill(color)], 'dot')
          : group([rect(13, 4.5, 2.25), fill(color)], 'dash');
    const spin = (rnd() < 0.5 ? -1 : 1) * (180 + rnd() * 360);
    layers.push(
      layer(`piece${i}`, [shape], {
        from: start,
        to: end,
        at: anim(keys),
        rotate: anim([
          [start, rnd() * 360, ease.linear],
          [end, spin],
        ]),
        scale: anim([
          [start, [30, 30, 100], ease.spring],
          [start + 12, [100, 100, 100]],
        ]),
        opacity: anim([
          [start, 0, ease.linear],
          [start + 4, 100, ease.linear],
          [start + (end - start) * 0.6, 100, ease.inOut],
          [end, 0],
        ]),
      }),
    );
  }

  layers.push(
    layer('glow', [group([circle(S * 0.55), fill(c.glow)])], {
      at: still([mid, mid, 0]),
      scale: anim([
        [0, [40, 40, 100], ease.spring],
        [30, [100, 100, 100]],
      ]),
      opacity: anim([
        [0, 0, ease.out],
        [14, 100, ease.inOut],
        [F, 60],
      ]),
    }),
  );

  return doc('milestone-burst', S, S, F, layers);
}

/**
 * Welcome screen: six links join one by one, then today's empty link appears
 * and gives two gentle beats. 330 x 60, about 2.5 s.
 */
export function chainBuilds(c: Colors, done = 6) {
  const W = 330;
  const H = 60;
  const s = 1.15;
  const step = 36 * s;
  const x0 = 18 * s;
  const y = H / 2;
  const gap = 8;
  const layers: Layer[] = [];
  const total = done + 1;
  const last = 10 + done * gap;
  const F = last + 90;

  for (let i = 0; i < total; i++) {
    const today = i === done;
    const t0 = 10 + i * gap;
    const color = today ? c.chainPending : c.chain;
    const shapes = [linkShape(28 * s, 18 * s, color, 4 * s, today ? [5 * s, 4 * s] : undefined)];
    // The short bar that joins this link to the next.
    if (i < total - 1) shapes.unshift(group([rect(16 * s, 5 * s, 2.5 * s, [16 * s, 0]), fill(c.chain)], 'bar'));
    const beats: Key[] = today
      ? [
          [t0, [20, 20, 100], ease.spring],
          [t0 + 16, [100, 100, 100], ease.linear],
          [t0 + 30, [100, 100, 100], ease.inOut],
          [t0 + 40, [116, 116, 100], ease.inOut],
          [t0 + 52, [100, 100, 100], ease.linear],
          [t0 + 58, [100, 100, 100], ease.inOut],
          [t0 + 68, [116, 116, 100], ease.inOut],
          [t0 + 80, [100, 100, 100]],
        ]
      : [
          [t0, [20, 20, 100], ease.spring],
          [t0 + 16, [100, 100, 100]],
        ];
    layers.unshift(
      layer(today ? 'today' : `link${i}`, shapes, {
        from: t0,
        at: anim([
          [t0, [x0 + i * step + 14, y - 10, 0], ease.spring],
          [t0 + 16, [x0 + i * step, y, 0]],
        ]),
        scale: anim(beats),
        opacity: anim([
          [t0, 0, ease.out],
          [t0 + 6, 100],
        ]),
      }),
    );
  }

  return doc('chain-builds', W, H, F, layers);
}
