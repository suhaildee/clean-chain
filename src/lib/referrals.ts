import { refreshPro } from '@/lib/purchases';
import { supabase, supabaseConfigured } from '@/lib/supabase';
import { getState, updateSettings } from '@/store/store';

/** Friends who stay clean 7 days, needed for each free month (brief, section 5b). */
export const FRIENDS_PER_MONTH = 3;
export const MONTHS_PER_YEAR = 3;

/**
 * Refreshes referral progress, and collects a free month if one is waiting.
 * Safe to call often; does nothing when signed out.
 */
export async function syncReferrals(): Promise<void> {
  if (!supabaseConfigured || !getState().userId) return;
  const { data, error } = await supabase.rpc('my_referrals');
  if (error || !data?.[0]) return;
  const r = data[0];
  updateSettings({
    referred: r.was_referred,
    referrals: { joined: r.friends_joined, towardNext: r.toward_next, monthsThisYear: r.months_this_year },
  });
  if (r.pending_rewards > 0) {
    const { data: res } = await supabase.functions.invoke('claim-referral', { body: {} });
    if (res?.granted) {
      updateSettings({ referrals: { ...getState().settings.referrals!, monthsThisYear: r.months_this_year + 1 } });
      await refreshPro();
    }
  }
}
