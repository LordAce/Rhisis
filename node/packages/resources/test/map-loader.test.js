'use strict';

const { test } = require('node:test');
const assert = require('node:assert');

const { loadMap } = require('../map-loader');

test("loadMap('startmap') returns the start map with revival point and id", () => {
  const map = loadMap('startmap');

  assert.strictEqual(map.id, 'startmap');
  assert.deepStrictEqual(map.revivalPoint, { x: 100, y: 0, z: 100 });
  assert.ok(Array.isArray(map.regions), 'regions is an array');
  assert.ok(map.bounds && typeof map.bounds === 'object', 'bounds is an object');
});

test("loadMap sets id from the argument", () => {
  const map = loadMap('startmap');
  assert.strictEqual(map.id, 'startmap');
});

test('loadMap throws a clear error when the map file does not exist', () => {
  assert.throws(
    () => loadMap('does-not-exist'),
    /does-not-exist/,
    'error message references the missing map id',
  );
});
