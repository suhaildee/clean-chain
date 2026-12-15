/**
 * App-wide settings that change outside the code: the domain, links and
 * product IDs. Prices live in RevenueCat / App Store Connect, never here.
 */
export const config = {
  /** Not bought yet (brief, section 12). Change here only. */
  domain: 'cleanchain.app',
  get webUrl() {
    return `https://${this.domain}`;
  },
  inviteUrl(code: string) {
    return `https://${this.domain}/join/${code}`;
  },
  get privacyUrl() {
    return `https://${this.domain}/privacy`;
  },
  get termsUrl() {
    return `https://${this.domain}/terms`;
  },
  /** Alcohol safety notice resource (brief, section 8). */
  alcoholHealthUrl: 'https://www.rethinkingdrinking.niaaa.nih.gov/',
  /**
   * Meta App ID, needed for sharing to Instagram Stories. Empty until Sifr
   * registers an app at developers.facebook.com; the Stories button then says so.
   */
  facebookAppId: '',
  revenueCat: {
    entitlement: 'pro',
  },
  /** Brief, section 6: free is one active challenge (solo or group, joined ones too) of up to 3 people. */
  free: {
    maxActiveChallenges: 1,
    maxGroupMembers: 3,
  },
  pro: {
    maxGroupMembers: 20,
  },
} as const;
