'use strict';

/**
 * Bootstrap and start the Login server (auth + server list).
 *
 * FROZEN CONTRACT (Wave 0). Implemented in Wave 3 (`login-server`). Handlers, packet
 * factories and deserializers are added under this package by that wave.
 *
 * @param {object} [config] login server config (host/port/database)
 * @returns {Promise<import('@rhisis/net').NetServer>} the started server
 */
function start(config) {
  throw new Error('not implemented: login-server start — implement in Wave 3 (login-server)');
}

module.exports = { start };
