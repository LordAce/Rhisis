'use strict';

/**
 * Binary read/write stream for packet payloads.
 *
 * Encoding: little-endian for all numeric types. Strings are written as an int32
 * length prefix followed by the bytes encoded in Windows-1252 (cp1252), matching the
 * Rhisis `FFPacket` string encoding.
 *
 * Two modes:
 *  - write mode  : `new PacketStream()`        (buffer === null)
 *  - read mode   : `new PacketStream(buffer)`  (wraps an existing Buffer)
 *
 * FROZEN CONTRACT (Wave 0). Bodies implemented in Wave 1 (`net`). Do not change signatures.
 */
class PacketStream {
  /** @param {Buffer|null} [buffer] existing buffer for read mode, or null for write mode */
  constructor(buffer = null) {
    this._buffer = buffer;
    this._position = 0;
    void this._buffer;
    void this._position;
  }

  // --- write ---
  /** @param {number} v */ writeInt8(v) { throw notImplemented('writeInt8', v); }
  /** @param {number} v */ writeUInt8(v) { throw notImplemented('writeUInt8', v); }
  /** @param {number} v */ writeInt16(v) { throw notImplemented('writeInt16', v); }
  /** @param {number} v */ writeUInt16(v) { throw notImplemented('writeUInt16', v); }
  /** @param {number} v */ writeInt32(v) { throw notImplemented('writeInt32', v); }
  /** @param {number} v */ writeUInt32(v) { throw notImplemented('writeUInt32', v); }
  /** @param {number} v */ writeFloat(v) { throw notImplemented('writeFloat', v); }
  /** @param {string} v */ writeString(v) { throw notImplemented('writeString', v); }

  // --- read ---
  readInt8() { throw notImplemented('readInt8'); }
  readUInt8() { throw notImplemented('readUInt8'); }
  readInt16() { throw notImplemented('readInt16'); }
  readUInt16() { throw notImplemented('readUInt16'); }
  readInt32() { throw notImplemented('readInt32'); }
  readUInt32() { throw notImplemented('readUInt32'); }
  readFloat() { throw notImplemented('readFloat'); }
  readString() { throw notImplemented('readString'); }

  /** @returns {Buffer} the current buffer contents */
  get buffer() { throw notImplemented('get buffer'); }

  /** @returns {number} current read/write cursor */
  get position() { throw notImplemented('get position'); }
  /** @param {number} _p */ set position(_p) { throw notImplemented('set position'); }

  /** @returns {number} total length of the stream */
  get length() { throw notImplemented('get length'); }
}

function notImplemented(name) {
  return new Error(`not implemented: PacketStream#${name} — implement in Wave 1 (net)`);
}

module.exports = { PacketStream };
