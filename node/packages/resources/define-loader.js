'use strict';

/**
 * Load `#define NAME value` constants from a directory of define files into a Map.
 *
 * FROZEN CONTRACT (Wave 0). Implemented in Wave 1 (`resources`).
 *
 * @param {string} dir directory containing define files
 * @returns {Map<string, number>} define name -> numeric value
 */
function loadDefines(dir) {
  throw new Error(`not implemented: loadDefines(${dir}) — implement in Wave 1 (resources)`);
}

module.exports = { loadDefines };
