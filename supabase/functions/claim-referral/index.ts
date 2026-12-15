// Grants a referral reward (brief, section 5b): 1 free month of Pro through a
// RevenueCat promotional entitlement. The database creates the reward when 3
// invited friends have stayed clean 7 days; the app calls this to collect it.
// Needs the RevenueCat secret API key in Supabase as REVENUECAT_SECRET_KEY.
import { createClient } from 'npm:@supabase/supabase-js@2';

const ENTITLEMENT = 'pro';
const RC = 'https://api.revenuecat.com/v1';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const rcKey = Deno.env.get('REVENUECAT_SECRET_KEY');
  if (!rcKey) return new Response('Not configured', { status: 503 });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const auth = req.headers.get('Authorization') ?? '';
  const { data: userData, error: userError } = await admin.auth.getUser(auth.replace('Bearer ', ''));
  if (userError || !userData.user) return new Response('Unauthorized', { status: 401 });
  const me = userData.user.id;

  const { data: reward } = await admin
    .from('referral_rewards')
    .select('id')
    .eq('inviter_id', me)
    .eq('status', 'pending')
    .order('created_at')
    .limit(1)
    .maybeSingle();
  if (!reward) return Response.json({ granted: false, reason: 'nothing to claim' });

  const headers = { Authorization: `Bearer ${rcKey}`, 'Content-Type': 'application/json' };
  const user = encodeURIComponent(me);

  // No reward while you already have Pro.
  const sub = await fetch(`${RC}/subscribers/${user}`, { headers });
  if (sub.ok) {
    const body = await sub.json();
    const ent = body?.subscriber?.entitlements?.[ENTITLEMENT];
    const active = ent && (ent.expires_date == null || new Date(ent.expires_date).getTime() > Date.now());
    if (active) {
      await admin.from('referral_rewards').update({ status: 'skipped' }).eq('id', reward.id);
      return Response.json({ granted: false, reason: 'already Pro' });
    }
  }

  // Mark it first so two calls can't both grant it.
  const { data: claimed } = await admin
    .from('referral_rewards')
    .update({ status: 'granted', granted_at: new Date().toISOString() })
    .eq('id', reward.id)
    .eq('status', 'pending')
    .select('id');
  if (!claimed || claimed.length === 0) return Response.json({ granted: false, reason: 'already claimed' });

  const grant = await fetch(`${RC}/subscribers/${user}/entitlements/${ENTITLEMENT}/promotional`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ duration: 'monthly' }),
  });
  if (!grant.ok) {
    await admin.from('referral_rewards').update({ status: 'pending', granted_at: null }).eq('id', reward.id);
    return new Response(`RevenueCat: ${grant.status}`, { status: 502 });
  }

  const until = new Date();
  until.setMonth(until.getMonth() + 1);
  await admin.rpc('set_entitlement', { p_user: me, p_lifetime: false, p_until: until.toISOString() });
  return Response.json({ granted: true, until: until.toISOString() });
});
