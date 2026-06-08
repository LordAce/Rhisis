'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { loadDefines } = require('../define-loader');

/**
 * Create a temporary directory populated with the given files.
 * @param {Record<string, string>} files filename -> contents
 * @returns {string} path to the temp directory
 */
function makeFixtureDir(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'defines-'));
  for (const [name, contents] of Object.entries(files)) {
    fs.writeFileSync(path.join(dir, name), contents);
  }
  return dir;
}

test('loadDefines parses decimal and hex #define lines into a Map', () => {
  const dir = makeFixtureDir({
    'defines.h': [
      '// a comment line',
      '#define MAX_LEVEL 150',
      '#define ITEM_FLAG 0x1F',
      '',
      '   #define WORLD_ID   12   ',
      '#define HEX_ZERO 0x0',
      '/* block-ish comment */',
      'not a define line at all',
    ].join('\n'),
  });

  try {
    const defines = loadDefines(dir);

    assert.ok(defines instanceof Map, 'returns a Map');
    assert.strictEqual(defines.get('MAX_LEVEL'), 150);
    assert.strictEqual(defines.get('ITEM_FLAG'), 0x1f); // 31
    assert.strictEqual(defines.get('WORLD_ID'), 12);
    assert.strictEqual(defines.get('HEX_ZERO'), 0);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('loadDefines excludes comments, blanks and non-define lines', () => {
  const dir = makeFixtureDir({
    'defines.h': [
      '#define REAL_ONE 1',
      '// #define FAKE_COMMENTED 99',
      'random text',
      '#defineNOSPACE 5',
      '',
    ].join('\n'),
  });

  try {
    const defines = loadDefines(dir);

    assert.strictEqual(defines.get('REAL_ONE'), 1);
    assert.strictEqual(defines.has('FAKE_COMMENTED'), false);
    assert.strictEqual(defines.has('NOSPACE'), false);
    assert.strictEqual(defines.size, 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('loadDefines reads every file in the directory', () => {
  const dir = makeFixtureDir({
    'a.h': '#define FROM_A 10\n',
    'b.inc': '#define FROM_B 0x20\n',
  });

  try {
    const defines = loadDefines(dir);

    assert.strictEqual(defines.get('FROM_A'), 10);
    assert.strictEqual(defines.get('FROM_B'), 0x20); // 32
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
