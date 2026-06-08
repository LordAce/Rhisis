'use strict';

/**
 * Builders that produce the exact client->server packet bytes for each MVP request.
 * Each returns a Buffer ready to pass to `client.send(...)`.
 *
 * FROZEN CONTRACT (Wave 0). Implemented in Wave 2 (`test-client`).
 */

/** @param {string} username @param {string} password @returns {Buffer} */
function buildCertify(username, password) { throw ni('buildCertify', username, password); }

/** @returns {Buffer} */
function buildGetPlayerList() { throw ni('buildGetPlayerList'); }

/** @param {object} dto @returns {Buffer} */
function buildCreatePlayer(dto) { throw ni('buildCreatePlayer', dto); }

/** @param {number} characterId @returns {Buffer} */
function buildPreJoin(characterId) { throw ni('buildPreJoin', characterId); }

/** @param {number} characterId @returns {Buffer} */
function buildJoin(characterId) { throw ni('buildJoin', characterId); }

/** @param {number} x @param {number} y @param {number} z @returns {Buffer} */
function buildDestPos(x, y, z) { throw ni('buildDestPos', x, y, z); }

/** @param {string} message @returns {Buffer} */
function buildChat(message) { throw ni('buildChat', message); }

/** @param {number} time @returns {Buffer} */
function buildPing(time) { throw ni('buildPing', time); }

function ni(name) {
  return new Error(`not implemented: ${name} — implement in Wave 2 (test-client)`);
}

module.exports = {
  buildCertify,
  buildGetPlayerList,
  buildCreatePlayer,
  buildPreJoin,
  buildJoin,
  buildDestPos,
  buildChat,
  buildPing,
};
