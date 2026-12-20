/**
 * Sending a share card out (brief, section 5a). Wraps react-native-share,
 * which isn't in Expo Go: there every target falls back to the iOS share sheet.
 * Nothing is uploaded; the card is a local file made on the phone.
 */
import { Linking, Share as RNShare, TurboModuleRegistry } from 'react-native';
import type ShareLib from 'react-native-share';

import { config } from '@/config';

export type ShareTarget = 'instagram' | 'whatsapp' | 'messages' | 'save' | 'more';

type Lib = { default: typeof ShareLib; Social: typeof import('react-native-share').Social };

function lib(): Lib | null {
  if (!TurboModuleRegistry.get('RNShare')) return null;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('react-native-share') as Lib;
}

/** Whether a direct target can work here. "more" and "save" always can. */
export async function targetAvailable(t: ShareTarget): Promise<boolean> {
  if (t === 'more' || t === 'save' || t === 'messages') return true;
  if (!lib()) return false;
  const scheme = t === 'instagram' ? 'instagram-stories://' : 'whatsapp://';
  return Linking.canOpenURL(scheme).catch(() => false);
}

export class ShareUnavailable extends Error {}

/**
 * Share a captured card. `image` is a file:// URI (PNG, or GIF when animated), `caption` the post text,
 * `link` the cleanchain.app link it carries. Resolves false if the user cancelled.
 */
export async function shareCard(t: ShareTarget, image: string, caption: string, link: string): Promise<boolean> {
  const l = lib();
  try {
    if (t === 'instagram') {
      if (!l) throw new ShareUnavailable('Instagram Stories needs the full app build.');
      if (!config.facebookAppId) throw new ShareUnavailable('Instagram Stories is not set up yet.');
      await l.default.shareSingle({
        social: l.Social.InstagramStories,
        appId: config.facebookAppId,
        backgroundImage: image,
        attributionURL: link,
        linkUrl: link,
      });
      return true;
    }
    if (t === 'whatsapp' && l) {
      await l.default.shareSingle({ social: l.Social.Whatsapp, url: image, message: caption });
      return true;
    }
    if (t === 'messages' && l) {
      await l.default.shareSingle({ social: l.Social.Sms, url: image, message: caption });
      return true;
    }
    if (l) {
      await l.default.open({
        url: image,
        message: t === 'save' ? undefined : caption,
        type: image.endsWith('.gif') ? 'image/gif' : 'image/png',
        failOnCancel: false,
      });
      return true;
    }
    const r = await RNShare.share({ url: image, message: t === 'save' ? undefined : caption });
    return r.action !== RNShare.dismissedAction;
  } catch (e) {
    if (e instanceof ShareUnavailable) throw e;
    // react-native-share rejects on cancel with "User did not share".
    if (String((e as Error)?.message ?? e).includes('did not share')) return false;
    throw e;
  }
}
