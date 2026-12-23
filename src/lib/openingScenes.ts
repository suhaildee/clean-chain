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
  mix,
  ramp,
  sparks,
  WHITE,
  WHITE_POSE,
  type Fn,
  type Link,
} from './glow';
import { doc, layer, still, track } from './lottie';

export { GLOW_BG as OPENING_BG, SPLASH_SCALE } from './glow';

/** When things happen, in ms. The words and the fade in components/Opening.tsx follow these too. */
export const QUICK = { hit: 460, end: 1050 };
export const INTRO = { hit: 1000, pullBack: 2250, arrive: 3300, end: 5100 };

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
