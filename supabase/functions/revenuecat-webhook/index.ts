// RevenueCat webhook: keeps Pro on the server in step with purchases, so the
// server can apply Pro limits (brief, section 6). Set the same secret in
// RevenueCat (webhook Authorization header) and in Supabase as
// REVENUECAT_WEBHOOK_AUTH. The app's RevenueCat user id is the Supabase user id.
import { createClient } from 'npm:@supabase/supabase-js@2';

const ENTITLEMENT = 'pro';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const secret = Deno.env.get('REVENUECAT_WEBHOOK_AUTH');
  if (!secret) return new Response('Not configured', { status: 503 });
  const auth = req.headers.get('Authorization') ?? '';
  if (auth !== secret && auth !== `Bearer ${secret}`) return new Response('Unauthorized', { status: 401 });

  const body = await req.json().catch(() => null);
  const e = body?.event;
  if (!e || typeof e.type !== 'string') return new Response('Bad request', { status: 400 });
  if (e.type === 'TEST') return Response.json({ ok: true, test: true });

  const entitlements: string[] = Array.isArray(e.entitlement_ids) ? e.entitlement_ids : e.entitlement_id ? [e.entitlement_id] : [];
  if (!entitlements.includes(ENTITLEMENT)) return Response.json({ ok: true, ignored: 'other entitlement' });

  const ids = [...new Set([e.app_user_id, e.original_app_user_id, ...(Array.isArray(e.aliases) ? e.aliases : [])])].filter(
    (x): x is string => typeof x === 'string' && UUID.test(x),
  );
  if (ids.length === 0) return Response.json({ ok: true, ignored: 'anonymous user' });

  const expiresMs: number | null = typeof e.expiration_at_ms === 'number' ? e.expiration_at_ms : null;
  const lifetime = e.type === 'NON_RENEWING_PURCHASE' || (e.type === 'INITIAL_PURCHASE' && expiresMs == null);
  // Cancelling keeps Pro until the period ends; EXPIRATION ends it now.
  const until = e.type === 'EXPIRATION' ? new Date().toISOString() : expiresMs ? new Date(expiresMs).toISOString() : null;

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  for (const id of ids) {
    const { error } = await admin.rpc('set_entitlement', { p_user: id, p_lifetime: lifetime, p_until: until });
    if (error) return new Response(error.message, { status: 500 });
  }
  return Response.json({ ok: true, users: ids.length });
});
