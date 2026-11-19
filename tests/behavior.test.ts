import assert from 'node:assert/strict';
import test from 'node:test';
import { createBehavior, updateBehavior, behaviorResponse } from '../src/core/behavior.ts';

test('zero and full birth chances are exact and independent', () => {
  const none = createBehavior({ rebel: 0, mutant: 0, unstable: 0 }, 0, () => 0);
  assert.equal(none.rebel || none.mutant || none.unstable, false);
  const all = createBehavior({ rebel: 100, mutant: 100, unstable: 100 }, 0, () => 0.999);
  assert.equal(all.rebel && all.mutant && all.unstable, true);
  assert.deepEqual(behaviorResponse(none, 1), { attraction: 1, repulsion: 1, vortex: 1, drag: 1 });
});

test('rebels preserve momentum and mutants reverse medium-distance attraction', () => {
  const rebel = createBehavior({ rebel: 100, mutant: 0, unstable: 0 }, 0, () => 0.5);
  const mutant = createBehavior({ rebel: 0, mutant: 100, unstable: 0 }, 0, () => 0.5);
  assert.ok(behaviorResponse(rebel, 1).vortex < 1);
  assert.ok(behaviorResponse(rebel, 1).drag < 1);
  assert.ok(behaviorResponse(mutant, 1).attraction < 0);
  assert.ok(behaviorResponse(mutant, 1).repulsion > 1);
});

test('unstable particles enter a temporary state and return to normal before another episode', () => {
  const behavior = createBehavior({ rebel: 0, mutant: 0, unstable: 100 }, 0, () => 0.5);
  updateBehavior(behavior, 6, () => 0.5);
  assert.equal(behaviorResponse(behavior, 6).attraction, 1);
  updateBehavior(behavior, 7, () => 0.5);
  assert.equal(behavior.rogueUntil, 10);
  assert.equal(behavior.nextRogueAt, 17);
  assert.ok(behaviorResponse(behavior, 8).attraction < 0);
  updateBehavior(behavior, 11, () => 0.5);
  assert.deepEqual(behaviorResponse(behavior, 11), { attraction: 1, repulsion: 1, vortex: 1, drag: 1 });
});
