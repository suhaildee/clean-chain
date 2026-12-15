import { File, Paths } from 'expo-file-system';
import { Share } from 'react-native';

import { supabase, supabaseConfigured } from '@/lib/supabase';
import { getState } from '@/store/store';

/**
 * Everything Clean Chain keeps about you, as one JSON file (brief, section 5b):
 * what's on this phone, plus your rows on the server if you're signed in.
 */
export async function buildExport(): Promise<Record<string, unknown>> {
  const s = getState();
  const out: Record<string, unknown> = {
    exportedAt: new Date().toISOString(),
    app: 'Clean Chain',
    onThisPhone: {
      displayName: s.displayName,
      settings: s.settings,
      challenges: s.challenges.map(({ remote, ...c }) => ({ ...c, group: remote ? { inviteCode: remote.inviteCode } : null })),
    },
  };
  const me = s.userId;
  if (!me || !supabaseConfigured) return out;

  const [profile, memberships, checkins, freezes, milestones, cheersSent, cheersGot, nudgesSent, nudgesGot, blocks] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', me).maybeSingle(),
    supabase.from('challenge_members').select('*').eq('user_id', me),
    supabase.from('checkins').select('*').eq('user_id', me),
    supabase.from('freezes').select('*').eq('user_id', me),
    supabase.from('milestones').select('*').eq('user_id', me),
    supabase.from('cheers').select('*').eq('from_user_id', me),
    supabase.from('cheers').select('*').eq('to_user_id', me),
    supabase.from('nudges').select('*').eq('from_user_id', me),
    supabase.from('nudges').select('*').eq('to_user_id', me),
    supabase.from('blocks').select('*').eq('blocker_id', me),
  ]);
  out.account = {
    userId: me,
    profile: profile.data,
    groupMemberships: memberships.data ?? [],
    checkins: checkins.data ?? [],
    freezes: freezes.data ?? [],
    milestones: milestones.data ?? [],
    cheersSent: cheersSent.data ?? [],
    cheersReceived: cheersGot.data ?? [],
    nudgesSent: nudgesSent.data ?? [],
    nudgesReceived: nudgesGot.data ?? [],
    blocked: blocks.data ?? [],
  };
  return out;
}

/** Writes the export to a file and opens the share sheet (Files, AirDrop, Mail…). */
export async function exportMyData(): Promise<void> {
  const data = await buildExport();
  const file = new File(Paths.cache, `clean-chain-data-${new Date().toISOString().slice(0, 10)}.json`);
  if (file.exists) file.delete();
  file.create();
  file.writeSync(JSON.stringify(data, null, 2));
  await Share.share({ url: file.uri, title: 'Your Clean Chain data' });
}
