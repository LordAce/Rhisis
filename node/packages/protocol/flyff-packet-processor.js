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
  getMessageLength(buffer) {
    if (buffer[0] === FF_HEADER) {
      return buffer.readInt32LE(5);
    }
    return 0;
  }

  /**
   * @param {Buffer} buffer
   * @returns {FFPacket} a read-mode packet
   */
  createPacket(buffer) {
    return new FFPacket(buffer);
  }
}

module.exports = { FlyffPacketProcessor };
