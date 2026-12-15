// Sends one quiet push per cheer (brief, section 5a). The app inserts the
// cheers first (RLS checks them), then calls this with their ids.
import { createClient } from 'npm:@supabase/supabase-js@2';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const WORDS: Record<string, string> = {
  proud: 'Proud of you',
  keep_going: 'Keep going',
  inspiring: 'Inspiring',
};

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  const auth = req.headers.get('Authorization') ?? '';
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: userData, error: userError } = await admin.auth.getUser(auth.replace('Bearer ', ''));
  if (userError || !userData.user) return new Response('Unauthorized', { status: 401 });
  const me = userData.user.id;

  const body = await req.json().catch(() => null);
  const ids: unknown = body?.cheerIds;
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > 20 || !ids.every((x) => typeof x === 'string')) {
    return new Response('Bad request', { status: 400 });
  }

  // Only the caller's own cheers from the last few minutes.
  const since = new Date(Date.now() - 5 * 60 * 1000).toISOString();
  const { data: cheers } = await admin
    .from('cheers')
    .select('id, challenge_id, to_user_id, kind')
    .in('id', ids)
    .eq('from_user_id', me)
    .gte('created_at', since);
  if (!cheers || cheers.length === 0) return Response.json({ sent: 0 });

  const { data: profile } = await admin.from('profiles').select('display_name').eq('id', me).single();
  const name = profile?.display_name?.trim().split(/\s+/)[0] || 'A friend';

  const toIds = [...new Set(cheers.map((c) => c.to_user_id))];
  const { data: tokens } = await admin.from('push_tokens').select('user_id, token').in('user_id', toIds);
  const messages = cheers.flatMap((c) =>
    (tokens ?? [])
      .filter((t) => t.user_id === c.to_user_id)
      .map((t) => ({
        to: t.token,
        title: 'Clean Chain',
        body: `${name}: ${WORDS[c.kind] ?? 'Cheering you on'}.`,
        data: { url: `/challenge/${c.challenge_id}` },
        sound: null,
      })),
  );
  if (messages.length === 0) return Response.json({ sent: 0 });

  const res = await fetch(EXPO_PUSH_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(messages),
  });
  return Response.json({ sent: messages.length, status: res.status });
});
