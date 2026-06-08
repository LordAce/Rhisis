'use strict';

/**
 * Create a named logger. Level is controlled by the `LOG_LEVEL` env var
 * (trace < debug < info < warn < error).
 *
 * FROZEN CONTRACT (Wave 0). Implemented in Wave 1 (`core`).
 *
 * @param {string} name logger name (prefixed on each line)
 * @returns {{ trace: Function, debug: Function, info: Function, warn: Function, error: Function }}
 */
function createLogger(name) {
  throw new Error(`not implemented: createLogger(${name}) — implement in Wave 1 (core)`);
}

module.exports = { createLogger };
