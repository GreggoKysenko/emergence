import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { createSettings } from '../src/settings/index.ts';

test('settings start with the editor defaults and independent modulation mappings', () => {
  const first = createSettings();
  const second = createSettings();
  assert.equal(first.simulation['vortex-count'], 2);
  assert.equal(first.simulation['interaction-radius'], 76);
  assert.equal(first.simulation['onset-threshold'], 0.9);
  assert.equal(first.modulation.enabled, true);
  assert.equal(first.modulation.rows.length, 6);
  first.simulation['vortex-count'] = 8;
  first.modulation.rows[0].intensity = 0;
  first.modulation.rows.pop();
  first.appearance.colors.sparse[0] += 1;
  assert.notDeepEqual(first.appearance.colors.sparse, second.appearance.colors.sparse);
  assert.equal(second.simulation['vortex-count'], 2);
  assert.equal(second.modulation.rows[0].intensity, 0.52);
  assert.equal(second.modulation.rows.length, 6);
});
