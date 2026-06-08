'use strict';

const fs = require('node:fs');

/**
 * Test whether a value is a plain (non-array, non-null) object.
 *
 * @param {*} value candidate value
 * @returns {boolean} true when `value` is a mergeable plain object
 */
function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Deep-merge `source` over `target`, recursing into nested plain objects.
 * Returns a new object; neither input is mutated.
 *
 * @param {object} target base object (defaults)
 * @param {object} source overriding object
 * @returns {object} merged result
 */
function deepMerge(target, source) {
  const result = { ...target };
  for (const key of Object.keys(source)) {
    const sourceValue = source[key];
    const targetValue = result[key];
    if (isPlainObject(sourceValue) && isPlainObject(targetValue)) {
      result[key] = deepMerge(targetValue, sourceValue);
    } else {
      result[key] = sourceValue;
    }
  }
  return result;
}

/**
 * Load a JSON configuration file and apply per-server defaults (host/port).
 *
 * FROZEN CONTRACT (Wave 0). Implemented in Wave 1 (`core`).
 *
 * @param {string} path path to a JSON config file
 * @returns {object} parsed config (login/cluster/world/database sections)
 */
function loadConfig(path) {
  const defaults = {
    login: { host: '0.0.0.0', port: 23000 },
    cluster: { host: '0.0.0.0', port: 28000 },
    world: { host: '0.0.0.0', port: 5400 },
    database: { url: process.env.DATABASE_URL || '' },
  };

  const raw = fs.readFileSync(path, 'utf8');
  const fileConfig = JSON.parse(raw);

  return deepMerge(defaults, fileConfig);
}

module.exports = { loadConfig };
