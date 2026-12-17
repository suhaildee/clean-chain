// In-app feedback (brief, section 5b). Saves the report, stores an optional
// screenshot in the private "feedback" bucket, and emails it once set up.
// Works signed in or not (the app's anon key is enough).
// Email: set FEEDBACK_EMAIL (where reports go), RESEND_API_KEY and
// FEEDBACK_FROM (a sender on a domain verified in Resend). Until then reports
// are only saved, and can be emailed later from the table.
import { createClient } from 'npm:@supabase/supabase-js@2';

const KINDS = ['bug', 'idea', 'other', 'unhappy'];
const LABEL: Record<string, string> = { bug: 'Bug', idea: 'Idea', other: 'Other', unhappy: 'Not enjoying it' };
const MAX_PER_HOUR = 5;

function clip(v: unknown, n: number): string | null {
  return typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : null;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!);
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  // Signed in? (Optional.)
  const token = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
  const { data: userData } = await admin.auth.getUser(token).catch(() => ({ data: { user: null } }));
  const userId = userData?.user?.id ?? null;

  const body = await req.json().catch(() => null);
  const kind = typeof body?.kind === 'string' && KINDS.includes(body.kind) ? body.kind : null;
  const message = clip(body?.message, 2000);
  const installId = clip(body?.installId, 64);
  if (!kind || !message || (!userId && !installId)) return new Response('Bad request', { status: 400 });

  // A few reports an hour per person or phone is plenty.
  const since = new Date(Date.now() - 3600_000).toISOString();
  const q = admin.from('feedback').select('id', { count: 'exact', head: true }).gte('created_at', since);
  const { count } = await (userId ? q.eq('user_id', userId) : q.eq('install_id', installId!));
  if ((count ?? 0) >= MAX_PER_HOUR) return new Response('Too many reports, try again later', { status: 429 });

  const id = crypto.randomUUID();
  let screenshotPath: string | null = null;
  const shot = typeof body?.screenshot === 'string' ? body.screenshot : null;
  if (shot) {
    const type = body?.screenshotType === 'image/png' ? 'image/png' : 'image/jpeg';
    const bytes = Uint8Array.from(atob(shot), (ch) => ch.charCodeAt(0));
    if (bytes.length <= 3 * 1024 * 1024) {
      const path = `${id}.${type === 'image/png' ? 'png' : 'jpg'}`;
      const { error } = await admin.storage.from('feedback').upload(path, bytes, { contentType: type });
      if (!error) screenshotPath = path;
    }
  }

  const row = {
    id,
    user_id: userId,
    install_id: installId,
    kind,
    message,
    app_version: clip(body?.appVersion, 40),
    platform: clip(body?.platform, 20),
    os_version: clip(body?.osVersion, 40),
    device: clip(body?.device, 80),
    screenshot_path: screenshotPath,
  };
  const { error } = await admin.from('feedback').insert(row);
  if (error) return new Response(error.message, { status: 500 });

  const to = Deno.env.get('FEEDBACK_EMAIL');
  const key = Deno.env.get('RESEND_API_KEY');
  const from = Deno.env.get('FEEDBACK_FROM');
  if (to && key && from) {
    let shotLink = '';
    if (screenshotPath) {
      const { data } = await admin.storage.from('feedback').createSignedUrl(screenshotPath, 60 * 60 * 24 * 7);
      if (data?.signedUrl) shotLink = `<p><a href="${data.signedUrl}">Screenshot</a> (link works for 7 days)</p>`;
    }
    const details = [row.app_version && `App ${row.app_version}`, row.platform && `${row.platform} ${row.os_version ?? ''}`, row.device]
      .filter(Boolean)
      .join(' · ');
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from,
        to,
        subject: `Clean Chain feedback: ${LABEL[kind]}`,
        html: `<p style="white-space:pre-wrap">${escapeHtml(message)}</p><p style="color:#6B7280">${escapeHtml(details)}<br>Report ${id}${userId ? ` · user ${userId}` : ''}</p>${shotLink}`,
      }),
    });
    if (res.ok) await admin.from('feedback').update({ emailed_at: new Date().toISOString() }).eq('id', id);
  }
  return Response.json({ ok: true, id });
});
