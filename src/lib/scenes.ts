/**
 * The app's Lottie animations (Dee, Dec 20 2026), drawn in the theme colours.
 * Played by components/Motion.tsx. Each one ends on a calm still frame, which
 * is also what people with Reduce Motion see.
 */
import type { Colors } from '@/theme';

import { anim, doc, ease, fill, group, layer, rect, stroke, type Key, type Layer } from './lottie';

/** One chain link, centred on 0,0, the same shape as components/Chain.tsx. */
function linkShape(w: number, h: number, color: string, width: number, dash?: [number, number]) {
  return group([rect(w, h, h / 2), stroke(color, width, { dash })], 'link');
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
