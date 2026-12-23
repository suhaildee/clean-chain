/**
 * The Home Screen icon follows Pro (Dee, Dec 23 2026; brief, section 6):
 * Paper with Pro, back to Graphite when it ends. The phone remembers which
 * icon is on, so we compare with it and only change it when it's wrong; iOS
 * shows its own alert on every change. iPhone only for now: elsewhere the
 * native module is missing and nothing happens.
 */
import { requireOptionalNativeModule } from 'expo';
import { AppState } from 'react-native';

import { getState, subscribe } from '@/store/store';

/** The icon set's name in app.json. */
export const PRO_ICON = 'AppIcon-Paper';

const native = requireOptionalNativeModule<{
  getIcon(): Promise<string | null>;
  setIcon(name: string | null): Promise<void>;
}>('AppIcon');

export const proIconSupported = native !== null;

let running = false;

/** Puts the right icon on. If iOS refuses, the next call tries again. */
export async function syncAppIcon(): Promise<void> {
  // iOS only changes the icon, and shows its alert, while the app is in front.
  if (!native || running || AppState.currentState !== 'active') return;
  running = true;
  try {
    const wanted = getState().settings.isPro ? PRO_ICON : null;
    if ((await native.getIcon()) !== wanted) await native.setIcon(wanted);
  } catch {
    // Try again the next time the app opens or Pro changes.
  } finally {
    running = false;
  }
}

/** Keeps the icon in step with Pro: at launch, on coming back, and when Pro changes. */
export function followProIcon(): () => void {
  if (!native) return () => {};
  let t: ReturnType<typeof setTimeout> | undefined;
  // Waits a moment, so the alert doesn't land on a closing Pro screen or the opening animation.
  const soon = (ms: number) => {
    clearTimeout(t);
    t = setTimeout(syncAppIcon, ms);
  };
  soon(4000);
  let was = getState().settings.isPro;
  const unsub = subscribe(() => {
    const { isPro } = getState().settings;
    if (isPro !== was) soon(1500);
    was = isPro;
  });
  const sub = AppState.addEventListener('change', (state) => {
    if (state === 'active') soon(1500);
  });
  return () => {
    clearTimeout(t);
    unsub();
    sub.remove();
  };
}
