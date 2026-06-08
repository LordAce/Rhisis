'use strict';

const { test } = require('node:test');
const assert = require('node:assert');

test("logger respects LOG_LEVEL='warn': suppresses info, emits warn/error", () => {
  const prevLevel = process.env.LOG_LEVEL;
  process.env.LOG_LEVEL = 'warn';

  const logs = [];
  const errs = [];
  const origLog = console.log;
  const origErr = console.error;
  console.log = (...args) => logs.push(args);
  console.error = (...args) => errs.push(args);

  try {
    // Require after setting env so threshold is read fresh.
    delete require.cache[require.resolve('../logger')];
    const { createLogger } = require('../logger');
    const log = createLogger('svc');

    log.info('hello');
    log.warn('careful');
    log.error('boom');

    // info is below threshold -> suppressed (console.log not called).
    assert.strictEqual(logs.length, 0);
    // warn + error go to console.error and are above/at threshold.
    assert.strictEqual(errs.length, 2);

    const warnLine = errs[0].join(' ');
    const errLine = errs[1].join(' ');
    assert.ok(warnLine.includes('[WARN]'));
    assert.ok(warnLine.includes('svc'));
    assert.ok(warnLine.includes('careful'));
    assert.ok(errLine.includes('[ERROR]'));
    assert.ok(errLine.includes('boom'));
  } finally {
    console.log = origLog;
    console.error = origErr;
    if (prevLevel === undefined) {
      delete process.env.LOG_LEVEL;
    } else {
      process.env.LOG_LEVEL = prevLevel;
    }
    delete require.cache[require.resolve('../logger')];
  }
});
