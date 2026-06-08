'use strict';

/**
 * Load a JSON configuration file and apply per-server defaults (host/port).
 *
 * FROZEN CONTRACT (Wave 0). Implemented in Wave 1 (`core`).
 *
 * @param {string} path path to a JSON config file
 * @returns {object} parsed config (login/cluster/world/database sections)
 */
function loadConfig(path) {
  throw new Error(`not implemented: loadConfig(${path}) — implement in Wave 1 (core)`);
}

module.exports = { loadConfig };
