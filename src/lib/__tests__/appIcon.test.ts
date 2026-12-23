import { beforeEach, expect, jest, test } from '@jest/globals';
import { AppState } from 'react-native';

import app from '../../../app.json';
import { setPro } from '@/store/store';
import { PRO_ICON, syncAppIcon } from '../appIcon';

const mockPhone = { icon: null as string | null, alerts: 0, fail: false };

jest.mock('expo', () => ({
  requireOptionalNativeModule: () => ({
    getIcon: async () => mockPhone.icon,
    setIcon: async (name: string | null) => {
      if (mockPhone.fail) throw new Error('Resource temporarily unavailable');
      mockPhone.icon = name;
      mockPhone.alerts++;
    },
  }),
}));
jest.mock('expo-sqlite/kv-store', () => ({ Storage: { getItemSync: () => null, setItemSync: () => {} } }));

beforeEach(() => {
  AppState.currentState = 'active';
  setPro(false);
  Object.assign(mockPhone, { icon: null, alerts: 0, fail: false });
});

test('the Pro icon is built into the app', () => {
  const plugin = app.expo.plugins.find((p) => p[0] === './plugins/withAlternateIcons');
  expect(Object.keys(plugin![1])).toEqual([PRO_ICON]);
});

test('changes once when Pro starts and once when it ends', async () => {
  await syncAppIcon();
  expect(mockPhone).toMatchObject({ icon: null, alerts: 0 });
  setPro(true);
  await syncAppIcon();
  await syncAppIcon();
  expect(mockPhone).toMatchObject({ icon: PRO_ICON, alerts: 1 });
  setPro(false);
  await syncAppIcon();
  await syncAppIcon();
  expect(mockPhone).toMatchObject({ icon: null, alerts: 2 });
});

test('waits for the app to be in front, and tries again after a failure', async () => {
  setPro(true);
  AppState.currentState = 'background';
  await syncAppIcon();
  expect(mockPhone.icon).toBeNull();
  AppState.currentState = 'active';
  mockPhone.fail = true;
  await syncAppIcon();
  expect(mockPhone.icon).toBeNull();
  mockPhone.fail = false;
  await syncAppIcon();
  expect(mockPhone.icon).toBe(PRO_ICON);
});
