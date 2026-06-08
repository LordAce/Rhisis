'use strict';

/**
 * Assert that a received packet matches a golden byte buffer, throwing a readable diff on
 * mismatch. Intended for use with `node:assert` in package tests.
 *
 * FROZEN CONTRACT (Wave 0). Implemented in Wave 2 (`test-client`).
 *
 * @param {{ stream: import('@rhisis/protocol').FFPacket }|Buffer} received
 * @param {Buffer} goldenBuffer
 */
function expectBytes(received, goldenBuffer) {
  throw new Error('not implemented: expectBytes — implement in Wave 2 (test-client)');
}

module.exports = { expectBytes };
