import { expect, test } from '@jest/globals';

import app from '../../../app.json';
import { APP_ICONS, needsProForIcon } from '../appIcon';

test('every alternate icon in the picker is built into the app, and the other way round', () => {
  const plugin = app.expo.plugins.find((p) => p[0] === './plugins/withAlternateIcons');
  const picker = APP_ICONS.map((i) => i.id).filter((id) => id !== null);
  expect(Object.keys(plugin![1])).toEqual(picker);
});

test('only Graphite is free', () => {
  expect(APP_ICONS.filter((i) => !needsProForIcon(i.id, false)).map((i) => i.name)).toEqual(['Graphite']);
  expect(APP_ICONS.some((i) => needsProForIcon(i.id, true))).toBe(false);
});
