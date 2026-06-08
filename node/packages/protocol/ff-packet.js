'use strict';

const { PacketStream } = require('@rhisis/net');

/** Magic byte that starts every FlyFF packet. */
const FF_HEADER = 0x5e;
/** Sentinel id (uint.MaxValue) used for "no id" / DPID. */
const NULL_ID = 0xffffffff;

/**
 * A FlyFF packet. Wire layout (outbound):
 *   [0]      = 0x5E
 *   [1..4]   = payload length (int32 LE), back-patched on `.buffer` access (= length - 5)
 *   [5..]    = payload (header uint32 + fields)
 *
 * Write mode: `new FFPacket()` or `new FFPacket(header)`.
 * Read mode:  `new FFPacket(buffer)` (a Buffer argument).
 *
 * FROZEN CONTRACT (Wave 0). Bodies implemented in Wave 2 (`protocol`). Do not change signatures.
 */
class FFPacket extends PacketStream {
  /**
   * @param {number|Buffer|null} [header] packet header (write mode), a Buffer (read mode), or null
   */
  constructor(header = null) {
    super(Buffer.isBuffer(header) ? header : null);
    this._header = header;
    void this._header;
    throw new Error('not implemented: FFPacket constructor — implement in Wave 2 (protocol)');
  }

  /** Write the 32-bit packet header. @param {number} header */
  writeHeader(header) { throw notImplemented('writeHeader', header); }

  /** @returns {Buffer} buffer with the length field back-patched */
  get buffer() { throw notImplemented('get buffer'); }

  /**
   * Begin a new merged world snapshot block.
   * @param {number} moverId
   * @param {number} command snapshot sub-command (SnapshotType.*)
   * @param {number} [mainCommand]
   */
  startNewMergedPacket(moverId, command, mainCommand = 0xffffff00) {
    throw notImplemented('startNewMergedPacket', moverId, command, mainCommand);
  }
}

function notImplemented(name) {
  return new Error(`not implemented: FFPacket#${name} — implement in Wave 2 (protocol)`);
}

module.exports = { FFPacket, FF_HEADER, NULL_ID };
