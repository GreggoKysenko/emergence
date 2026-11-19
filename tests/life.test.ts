import assert from 'node:assert/strict';
import test from 'node:test';
import { createLifeRules } from '../src/core/life.ts';
import type { Particle } from '../src/core/particle.ts';

const particle = (id: number, x = 100): Particle => ({
  id, x, y: 100, vx: 0, vy: 0, radius: 3, history: [], bornAt: 0,
  expiresAt: 40, reproduceAfter: 0,
  traits: { attraction: 1, repulsion: 1, vortexSensitivity: 1 },
  behavior: { rebel: false, mutant: false, unstable: false, rogueUntil: 0, nextRogueAt: 10 },
});

test('a new touching pair can birth once, with cooldown and no repeat during contact', () => {
  const life = createLifeRules();
  const parents = [particle(1), particle(2, 104)];
  assert.deepEqual(life.update(parents, 10, 300, () => 0), [{ x: 102, y: 100 }]);
  assert.equal(parents[0].reproduceAfter, 13);
  assert.equal(life.update(parents, 14, 300, () => 0).length, 0);
  parents[1].x = 120;
  life.update(parents, 15, 300, () => 0);
  parents[1].x = 104;
  assert.equal(life.update(parents, 16, 300, () => 0).length, 1);
});

test('a failed contact rolls only once until separation', () => {
  const life = createLifeRules();
  const parents = [particle(1), particle(2)];
  let rolls = 0;
  const random = () => { rolls++; return 0.9; };
  life.update(parents, 10, 300, random);
  life.update(parents, 11, 300, random);
  assert.equal(rolls, 1);
});

test('newborns, fading parents and a full population cannot produce births', () => {
  const run = (parents: Particle[], cap = 300) => createLifeRules().update(parents, 10, cap, () => 0);
  assert.equal(run([{ ...particle(1), reproduceAfter: 12 }, particle(2)]).length, 0);
  assert.equal(run([{ ...particle(1), expiresAt: 11 }, particle(2)]).length, 0);
  assert.equal(run([particle(1), particle(2)], 2).length, 0);
});

test('contact and isolation leave expiration times unchanged', () => {
  const particles = [particle(1), particle(2), particle(3, 1000)];
  createLifeRules().update(particles, 10, 300, () => 0);
  assert.deepEqual(particles.map(p => p.expiresAt), [40, 40, 40]);
});
