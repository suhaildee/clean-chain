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
  /**
   * Test builds (AltStore, dev) show a "Test Pro" switch in Settings so every
   * Pro feature can be tried without buying. Set EXPO_PUBLIC_TEST_BUILD=1 when
   * building; App Store builds leave it unset, so the switch never shows there.
   */
  testBuild: __DEV__ || process.env.EXPO_PUBLIC_TEST_BUILD === '1',
  /** Password of the shared test accounts (tester1-3@test.cleanchain.invalid). Test phase only: delete those accounts before launch. */
  testPassword: process.env.EXPO_PUBLIC_TEST_PASSWORD ?? '',
  /** Brief, section 6: free is one solo challenge plus one group (joined ones too) of up to 3 people. */
  free: {
    maxGroupMembers: 3,
    /** Streak freezes are Pro only (Dee, Dec 16 2026). */
    maxFreezes: 0,
  },
  pro: {
    maxGroupMembers: 20,
    /** One earned per 7 clean days, up to this many held at once. */
    maxFreezes: 3,
  },
} as const;
