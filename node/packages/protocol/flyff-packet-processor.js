'use strict';

const { FFPacket, FF_HEADER } = require('./ff-packet');

/**
 * Frames incoming FlyFF bytes for the net server.
 *
 * Header is 13 bytes; the payload length is an int32 at offset 5 (after 0x5E + 4 bytes).
 * `includeHeader = false` => the framing header is stripped before the packet reaches a handler.
 *
 * FROZEN CONTRACT (Wave 0). Bodies implemented in Wave 2 (`protocol`). Do not change signatures.
 */
class FlyffPacketProcessor {
  /** @returns {number} */
  get headerSize() { return 13; }

  /** @returns {boolean} */
  get includeHeader() { return false; }

  /**
   * @param {Buffer} buffer
   * @returns {number} payload length, or 0 if the magic byte is missing
   */
  getMessageLength(buffer) { throw notImplemented('getMessageLength', buffer); }

  /**
   * @param {Buffer} buffer
   * @returns {FFPacket} a read-mode packet
   */
  createPacket(buffer) { throw notImplemented('createPacket', buffer); }
}

function notImplemented(name) {
  return new Error(`not implemented: FlyffPacketProcessor#${name} — implement in Wave 2 (protocol)`);
}

// Referenced so the FFPacket/FF_HEADER imports are part of the frozen surface for implementers.
void FFPacket;
void FF_HEADER;

module.exports = { FlyffPacketProcessor };
