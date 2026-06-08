'use strict';

/**
 * Bootstrap and start the World server (join/spawn + mobility + chat + visibility).
 *
 * FROZEN CONTRACT (Wave 0). Implemented in Wave 4 (`world-server`). Entities, systems,
 * handlers, packet factories and deserializers are added under this package by that wave.
 *
 * @param {object} [config] world server config (host/port/database/resources)
 * @returns {Promise<import('@rhisis/net').NetServer>} the started server
 */
function start(config) {
  throw new Error('not implemented: world-server start — implement in Wave 4 (world-server)');
}

module.exports = { start };
