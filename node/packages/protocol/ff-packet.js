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
    this._mergedPacketCount = 0;

    if (Buffer.isBuffer(header)) {
      // Read mode: wrap the buffer as-is, write nothing.
      return;
    }

    // Write mode: emit the marker and a length placeholder (back-patched in `get buffer`).
    this.writeUInt8(FF_HEADER);
    this.writeInt32(0);

    if (header !== null) {
      this.writeHeader(header);
    }
  }

  /** Write the 32-bit packet header. @param {number} header */
  writeHeader(header) {
    this.writeUInt32(header >>> 0);
  }

  /** @returns {Buffer} buffer with the length field back-patched */
  get buffer() {
    // Read mode wraps an existing buffer and is not writable: return its bytes as-is.
    if (this._readonly) {
      return super.buffer;
    }
    // Back-patch the int32 length at offset 1 = (length - 5) without disturbing the cursor.
    const savedPosition = this.position;
    this.position = 1;
    this.writeInt32(this.length - 5);
    this.position = savedPosition;
    return super.buffer;
  }

  /**
   * Begin a new merged world snapshot block.
   * @param {number} moverId
   * @param {number} command snapshot sub-command (SnapshotType.*)
   * @param {number} [mainCommand]
   */
  startNewMergedPacket(moverId, command, mainCommand = 0xffffff00) {
    const packet = command >>> 0;

    if (this._mergedPacketCount === 0) {
      this.writeUInt32(mainCommand >>> 0);
      this.writeInt32(0);
      this._mergedPacketCount += 1;
      this.writeInt16(this._mergedPacketCount);
    } else {
      const saved = this.position;
      this.position = 13;
      this._mergedPacketCount += 1;
      this.writeInt16(this._mergedPacketCount);
      this.position = saved;
    }

    this.writeUInt32(moverId >>> 0);
    this.writeInt16(packet & 0xffff);
  }
}

module.exports = { FFPacket, FF_HEADER, NULL_ID };
