// Tells the rest of a group that someone joined (brief, section 2).
// Called by the app right after join_challenge succeeds, with the user's JWT.
import { createClient } from 'npm:@supabase/supabase-js@2';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  const auth = req.headers.get('Authorization') ?? '';
  const url = Deno.env.get('SUPABASE_URL')!;
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  // Who is calling?
  const { data: userData, error: userError } = await admin.auth.getUser(auth.replace('Bearer ', ''));
  if (userError || !userData.user) return new Response('Unauthorized', { status: 401 });
  const me = userData.user.id;

  const { challengeId } = await req.json().catch(() => ({ challengeId: null }));
  if (typeof challengeId !== 'string') return new Response('Bad request', { status: 400 });

  // The caller must be a member, and only a recent join triggers this.
  const { data: membership } = await admin
    .from('challenge_members')
    .select('joined_at')
    .eq('challenge_id', challengeId)
    .eq('user_id', me)
    .is('left_on', null)
    .maybeSingle();
  if (!membership) return new Response('Forbidden', { status: 403 });
  if (Date.now() - new Date(membership.joined_at).getTime() > 10 * 60 * 1000) {
    return Response.json({ sent: 0, reason: 'not a recent join' });
  }

  const { data: profile } = await admin.from('profiles').select('display_name').eq('id', me).single();
  const name = profile?.display_name?.trim() || 'A friend';

  const { data: others } = await admin.from('challenge_members').select('user_id').eq('challenge_id', challengeId).is('left_on', null).neq('user_id', me);
  const ids = (others ?? []).map((o) => o.user_id);
  if (ids.length === 0) return Response.json({ sent: 0 });

  const { data: tokens } = await admin.from('push_tokens').select('token').in('user_id', ids);
  const messages = (tokens ?? []).map((t) => ({
    to: t.token,
    title: 'Clean Chain',
    body: `${name} joined your challenge. Your group chain starts now.`,
    data: { url: `/challenge/${challengeId}` },
    sound: null,
  }));
  if (messages.length === 0) return Response.json({ sent: 0 });

  const res = await fetch(EXPO_PUSH_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(messages),
  });
  return Response.json({ sent: messages.length, status: res.status });
});
