'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const awilix = require('awilix');

const { createContainer } = require('../container');

test('createContainer returns an awilix container that registers and resolves', () => {
  const container = createContainer();
  container.register({ foo: awilix.asValue(42) });
  assert.strictEqual(container.resolve('foo'), 42);
});
