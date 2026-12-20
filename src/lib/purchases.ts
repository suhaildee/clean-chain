/**
 * Clean Chain Pro through RevenueCat (brief, section 6). Plans and prices come
 * from the current RevenueCat offering, never from code. The API key comes from
 * EXPO_PUBLIC_REVENUECAT_IOS_KEY; without it, purchases stay switched off.
 *
 * The RevenueCat user is the Supabase user id once signed in, so the server
 * (revenuecat-webhook) can tell who has Pro.
 */
import { Platform } from 'react-native';
import Purchases, { type CustomerInfo, type PurchasesPackage, PURCHASES_ERROR_CODE } from 'react-native-purchases';

import { config } from '@/config';
import { deviceTimeZone, localDate } from '@/lib/dates';
import { getState, setPro, subscribe, updateSettings } from '@/store/store';

const apiKey = Platform.OS === 'ios' ? process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY : undefined;
export const purchasesConfigured = !!apiKey;

export type PlanId = 'yearly' | 'monthly' | 'lifetime';

export interface Plan {
  id: PlanId;
  /** "$14.99", from the App Store in the user's currency. */
  price: string;
  /** "$1.25/month" for the yearly plan. */
  perMonth: string | null;
  /** True when the user can still get the free trial. */
  trial: boolean;
  pkg: PurchasesPackage;
}

let started = false;

function applyCustomerInfo(info: CustomerInfo) {
  const testPro = config.testBuild && !!getState().settings.testPro;
  const active = info.entitlements.active[config.revenueCat.entitlement];
  const any = active ?? info.entitlements.all[config.revenueCat.entitlement];
  updateSettings({
    proExpiresAt: active?.expirationDate ?? null,
    proWillRenew: active?.willRenew ?? false,
    // Apple's billing grace period keeps Pro working while it retries the payment.
    billingIssue: active?.billingIssueDetectedAt != null,
    manageUrl: info.managementURL ?? undefined,
  });
  // The day it ended: its expiry date when RevenueCat has one, else today.
  const endedOn = any?.expirationDate ? localDate(new Date(any.expirationDate), deviceTimeZone()) : undefined;
  setPro(testPro || active != null, endedOn);
}

/** Call once at launch. Follows sign-in and sign-out from the store. */
export function startPurchases() {
  if (!apiKey || started) return;
  started = true;
  Purchases.configure({ apiKey, appUserID: getState().userId ?? undefined });
  Purchases.addCustomerInfoUpdateListener(applyCustomerInfo);
  Purchases.getCustomerInfo()
    .then(applyCustomerInfo)
    .catch(() => {});

  let lastUser = getState().userId;
  subscribe(() => {
    const user = getState().userId;
    if (user === lastUser) return;
    lastUser = user;
    const p = user ? Purchases.logIn(user).then((r) => r.customerInfo) : Purchases.logOut();
    p.then(applyCustomerInfo).catch(() => {});
  });
}

/** Re-reads Pro from RevenueCat, e.g. after a referral month is granted. */
export async function refreshPro(): Promise<void> {
  if (!apiKey) return;
  await Purchases.invalidateCustomerInfoCache();
  applyCustomerInfo(await Purchases.getCustomerInfo());
}

const PACKAGE_TYPES: Record<string, PlanId> = { ANNUAL: 'yearly', MONTHLY: 'monthly', LIFETIME: 'lifetime' };

/** The plans in the current offering, yearly first. Empty when not configured. */
export async function loadPlans(): Promise<Plan[]> {
  if (!apiKey) return [];
  const offerings = await Purchases.getOfferings();
  // Invited friends get the `referred` offering: a 14-day trial instead of 7.
  // After Pro ends, a `winback` offering (if set up in RevenueCat) is the welcome-back offer.
  const s = getState().settings;
  const current = (s.referred && offerings.all.referred) || (!s.isPro && s.proEndedOn && offerings.all.winback) || offerings.current;
  if (!current) return [];
  const plans = current.availablePackages.flatMap((pkg): Plan[] => {
    const id = PACKAGE_TYPES[pkg.packageType];
    if (!id) return [];
    const p = pkg.product;
    return [{ id, price: p.priceString, perMonth: id === 'yearly' ? p.pricePerMonthString : null, trial: p.introPrice != null, pkg }];
  });
  const order: PlanId[] = ['yearly', 'monthly', 'lifetime'];
  return plans.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
}

/** Buy a plan. Resolves true when Pro is active, false if the user cancelled. */
export async function buy(plan: Plan): Promise<boolean> {
  try {
    const { customerInfo } = await Purchases.purchasePackage(plan.pkg);
    applyCustomerInfo(customerInfo);
    return customerInfo.entitlements.active[config.revenueCat.entitlement] != null;
  } catch (e) {
    if ((e as { code?: string }).code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return false;
    throw e;
  }
}

/** Restore purchases. Resolves true when Pro is active afterwards. */
export async function restore(): Promise<boolean> {
  const info = await Purchases.restorePurchases();
  applyCustomerInfo(info);
  return info.entitlements.active[config.revenueCat.entitlement] != null;
}
