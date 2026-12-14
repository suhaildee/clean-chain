import { Redirect } from 'expo-router';

import { useAppState } from '@/store/store';

export default function Index() {
  const onboarded = useAppState((s) => s.onboarded);
  return <Redirect href={onboarded ? '/(tabs)' : '/onboarding'} />;
}
