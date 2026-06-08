'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { loadConfig } = require('../config');

test('loadConfig merges file over defaults, keeping untouched keys', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rhisis-cfg-'));
  const file = path.join(dir, 'config.json');
  fs.writeFileSync(file, JSON.stringify({ login: { port: 9999 } }), 'utf8');

  try {
    const cfg = loadConfig(file);

    // Override applied.
    assert.strictEqual(cfg.login.port, 9999);
    // Untouched key within the overridden section keeps its default.
    assert.strictEqual(cfg.login.host, '0.0.0.0');
    // Untouched sections keep their defaults.
    assert.strictEqual(cfg.cluster.host, '0.0.0.0');
    assert.strictEqual(cfg.cluster.port, 28000);
    assert.strictEqual(cfg.world.host, '0.0.0.0');
    assert.strictEqual(cfg.world.port, 5400);
    assert.ok(Object.prototype.hasOwnProperty.call(cfg.database, 'url'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
