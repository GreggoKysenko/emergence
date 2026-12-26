import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { createSettings } from '../src/settings/simulation.ts';

test('settings start with the editor defaults and independent modulation mappings', () => {
  const first = createSettings();
  const second = createSettings();
  assert.equal(first.controls['vortex-count'], 2);
  assert.equal(first.controls['interaction-radius'], 76);
  assert.equal(first.controls['onset-threshold'], 0.9);
  assert.equal(first.modulation.enabled, true);
  assert.equal(first.modulation.rows.length, 6);
  first.controls['vortex-count'] = 8;
  first.modulation.rows[0].intensity = 0;
  first.modulation.rows.pop();
  assert.equal(second.controls['vortex-count'], 2);
  assert.equal(second.modulation.rows[0].intensity, 0.52);
  assert.equal(second.modulation.rows.length, 6);
});
