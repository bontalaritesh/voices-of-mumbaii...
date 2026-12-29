import test from 'node:test';
import assert from 'node:assert/strict';
import { isWalkable } from '../frontend/src/game/collision.ts';

test('land and dock are walkable, open water is not', () => {
  assert.equal(isWalkable(0, 0, []), true);
  assert.equal(isWalkable(19, 3.7, []), true);
  assert.equal(isWalkable(23, 0, []), false);
});
test('buildings block the player footprint', () => {
  const walls = [{ x: 2, z: 3, w: 2, d: 2 }];
  assert.equal(isWalkable(2, 3, walls), false);
  assert.equal(isWalkable(3.1, 3, walls), false);
  assert.equal(isWalkable(4, 3, walls), true);
});
