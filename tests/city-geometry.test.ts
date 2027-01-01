import assert from 'node:assert/strict';
import {test} from 'node:test';
import {cityShell, lobbySkyline, type Part} from '../src/game/cityGeometry';
import {BUILDINGS, CITY_COVER, DEPOT_WALLS, GATE_COLLIDER} from '../src/game/world';

const contains = ([x, y, z, width, height, depth]: Part, px: number, py: number, pz: number) =>
  Math.abs(x - px) < width / 2 && Math.abs(y - py) < height / 2 && Math.abs(z - pz) < depth / 2;

test('static DBMS batches keep all depot walls while leaving both walkable openings clear', () => {
  const {solid, light} = cityShell(false);
  assert.equal(solid.length, 37);
  assert.equal(light.length, 5);
  for (const {x, z, h, w, d} of DEPOT_WALLS) {
    assert.ok(solid.some(p => p.slice(0, 6).every((v, i) => v === [x, h / 2, z, w, h, d][i])));
  }
  for (const box of [...solid, ...light]) {
    for (const y of [.2, 1, 1.8]) {
      assert.ok(!contains(box, -13, y, 17));
      assert.ok(!contains(box, -13, y, 13));
      assert.ok(!contains(box, GATE_COLLIDER.x, y, GATE_COLLIDER.z));
    }
  }
});

test('both cover bodies and height-coded strips still match the traversal colliders', () => {
  const {solid, light} = cityShell(true);
  for (const {x, z, h, w, d} of CITY_COVER) {
    const box = solid.find(b => b[0] === x && b[2] === z && b[1] === h / 2);
    assert.deepEqual(box?.slice(3, 6), [w - .04, h, d - .04]);
    assert.ok(light.some(b => b[0] === x && b[2] === z && b[1] === h - .09 && b[6] === (h < 1 ? '#71e6d5' : '#d7ff7f')));
  }
});

test('adventure omits precisely the tower and roof with no mutation of the ordinary city', () => {
  const tower = BUILDINGS.find(b => b.id === 'join-tower')!;
  const full = cityShell(false), story = cityShell(true);
  assert.equal(full.solid.length - story.solid.length, 2);
  assert.deepEqual(story.solid, full.solid.filter(p => p[0] !== tower.x || p[2] !== tower.z));
  assert.deepEqual(story.light, full.light);
  assert.deepEqual(cityShell(false), full);
});

test('the lobby skyline retains each tower, roof and light strip in two material groups', () => {
  const {solid, light} = lobbySkyline();
  assert.equal(solid.length, 24);
  assert.equal(light.length, 48);
  for (const [i, [x, y, z, , h]] of solid.entries()) {
    assert.equal(2 * y, h);
    assert.deepEqual(light[2 * i].slice(0, 3), [x, h, z]);
    assert.deepEqual(light[2 * i + 1].slice(0, 3), [x - 1.5, y, z + 2.05]);
  }
});
