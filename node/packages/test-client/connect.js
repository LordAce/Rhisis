'use strict';

/**
 * Open a headless protocol client connection to a running server.
 *
 * The returned client speaks the FlyFF 0x5E framing:
 *   - `send(buffer)`   write raw packet bytes
 *   - `recv()`         resolve with the next fully-framed packet: `{ header, stream }`
 *   - `close()`        close the socket
 *
 * FROZEN CONTRACT (Wave 0). Implemented in Wave 2 (`test-client`).
 *
 * @param {string} host
 * @param {number} port
 * @returns {Promise<{ send: Function, recv: Function, close: Function }>}
 */
function connect(host, port) {
  throw new Error(`not implemented: connect(${host}, ${port}) — implement in Wave 2 (test-client)`);
}

module.exports = { connect };
