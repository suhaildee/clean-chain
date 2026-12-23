import { useEffect, useState } from 'react';

import { undoableCheckin, undoCheckIn, useAppState } from '@/store/store';

import { Button } from './ui';

/** "Undo" for 5 minutes after answering (brief, section 5b). */
export function UndoButton({ challengeId, onUndone, onDark }: { challengeId: string; onUndone: () => void; onDark?: boolean }) {
  const challenge = useAppState((s) => s.challenges.find((x) => x.id === challengeId));
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(t);
  }, []);
  const last = challenge ? undoableCheckin(challenge, now) : null;
  if (!challenge || !last) return null;
  return (
    <Button
      kind="ghost"
      title="Undo"
      onDark={onDark}
      accessibilityHint="Takes back the answer you just gave"
      onPress={() => {
        if (undoCheckIn(challenge.id, last.date)) onUndone();
      }}
    />
  );
}
