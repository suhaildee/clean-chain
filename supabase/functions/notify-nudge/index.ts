// Sends one quiet push for a nudge (brief, section 5b). The app inserts the
// nudge first (RLS checks it: one a day, current members, not blocked).
import { createClient } from 'npm:@supabase/supabase-js@2';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  const auth = req.headers.get('Authorization') ?? '';
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: userData, error: userError } = await admin.auth.getUser(auth.replace('Bearer ', ''));
  if (userError || !userData.user) return new Response('Unauthorized', { status: 401 });
  const me = userData.user.id;

  const body = await req.json().catch(() => null);
  if (typeof body?.nudgeId !== 'string') return new Response('Bad request', { status: 400 });

  // Only the caller's own nudge from the last few minutes.
  const since = new Date(Date.now() - 5 * 60 * 1000).toISOString();
  const { data: nudge } = await admin
    .from('nudges')
    .select('challenge_id, to_user_id')
    .eq('id', body.nudgeId)
    .eq('from_user_id', me)
    .gte('created_at', since)
    .maybeSingle();
  if (!nudge) return Response.json({ sent: 0 });

  const { data: profile } = await admin.from('profiles').select('display_name').eq('id', me).single();
  const name = profile?.display_name?.trim().split(/\s+/)[0] || 'A friend';

  const { data: tokens } = await admin.from('push_tokens').select('token').eq('user_id', nudge.to_user_id);
  const messages = (tokens ?? []).map((t) => ({
    to: t.token,
    title: 'Clean Chain',
    body: `${name} is thinking of you. Check in when you're ready.`,
    data: { url: `/challenge/${nudge.challenge_id}` },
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
