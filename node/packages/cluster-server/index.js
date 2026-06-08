'use strict';

/**
 * Bootstrap and start the Cluster server (character list/create + pre-join).
 *
 * FROZEN CONTRACT (Wave 0). Implemented in Wave 3 (`cluster-server`).
 *
 * @param {object} [config] cluster server config (host/port/database)
 * @returns {Promise<import('@rhisis/net').NetServer>} the started server
 */
function start(config) {
  throw new Error('not implemented: cluster-server start — implement in Wave 3 (cluster-server)');
}

module.exports = { start };
