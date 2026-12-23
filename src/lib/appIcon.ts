/**
 * App icons (brief, section 6): Graphite for everyone, the rest with Pro.
 * The phone remembers the choice, so it isn't kept in the store. An icon
 * picked with Pro stays after Pro ends, because changing it makes iOS show
 * an alert. iPhone only for now: elsewhere the native module is missing.
 */
import { requireOptionalNativeModule } from 'expo';
import type { ImageSourcePropType } from 'react-native';

export interface AppIcon {
  /** The icon set's name in app.json; null is the app's normal icon. */
  id: string | null;
  name: string;
  image: ImageSourcePropType;
}

export const APP_ICONS: AppIcon[] = [
  { id: null, name: 'Graphite', image: require('../../assets/images/icon.png') },
  { id: 'AppIcon-Lime', name: 'Lime', image: require('../../assets/images/app-icons/lime.png') },
  { id: 'AppIcon-Paper', name: 'Paper', image: require('../../assets/images/app-icons/paper.png') },
  { id: 'AppIcon-Teal', name: 'Teal', image: require('../../assets/images/app-icons/teal.png') },
];

const native = requireOptionalNativeModule<{
  getIcon(): Promise<string | null>;
  setIcon(name: string | null): Promise<void>;
}>('AppIcon');

export const appIconsSupported = native !== null;

export async function currentAppIcon(): Promise<string | null> {
  return (await native?.getIcon()) ?? null;
}

export async function setAppIcon(id: string | null): Promise<void> {
  await native?.setIcon(id);
}

/** Graphite is free, so anyone can always go back to it. */
export function needsProForIcon(id: string | null, isPro: boolean): boolean {
  return id !== null && !isPro;
}
