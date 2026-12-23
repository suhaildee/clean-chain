/** The challenge being set up, shared across the onboarding screens. */
import { createContext, ReactNode, useContext, useState } from 'react';

import { HabitId, habitById } from '@/lib/habits';
import type { ChallengeDraft } from '@/store/store';

interface DraftContext {
  draft: ChallengeDraft;
  update: (patch: Partial<ChallengeDraft>) => void;
  setHabit: (habit: HabitId) => void;
}

const defaults: ChallengeDraft = {
  habit: 'sugar',
  customLabel: null,
  why: null,
  lengthDays: 30,
  dailyCost: null,
  moneyOn: false,
  reminder: { hour: 21, minute: 0 },
  reminders: [{ hour: 21, minute: 0 }],
};

const Ctx = createContext<DraftContext | null>(null);

export function DraftProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<ChallengeDraft>(defaults);
  const update = (patch: Partial<ChallengeDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const setHabit = (habit: HabitId) =>
    setDraft((d) => ({ ...d, habit, moneyOn: habitById(habit).costs, customLabel: habit === 'custom' ? d.customLabel : null }));
  return <Ctx.Provider value={{ draft, update, setHabit }}>{children}</Ctx.Provider>;
}

export function useDraft(): DraftContext {
  const v = useContext(Ctx);
  if (!v) throw new Error('useDraft must be used inside DraftProvider');
  return v;
}
