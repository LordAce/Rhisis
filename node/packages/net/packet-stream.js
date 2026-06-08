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
const INITIAL_CAPACITY = 64;

class PacketStream {
  /** @param {Buffer|null} [buffer] existing buffer for read mode, or null for write mode */
  constructor(buffer = null) {
    if (buffer === null) {
      // Write mode: keep a growable buffer plus the count of valid bytes (_length).
      this._buffer = Buffer.alloc(INITIAL_CAPACITY);
      this._length = 0;
      this._readonly = false;
    } else {
      // Read mode: wrap an existing buffer; its full length is the valid length.
      this._buffer = buffer;
      this._length = buffer.length;
      this._readonly = true;
    }
    this._position = 0;
  }

  /**
   * Ensure the internal write buffer can hold `_position + extra` bytes,
   * growing (and copying) by doubling when necessary.
   * @param {number} extra number of bytes about to be written
   */
  _ensureCapacity(extra) {
    if (this._readonly) {
      throw new Error('cannot write to a read-mode PacketStream');
    }
    const required = this._position + extra;
    if (required <= this._buffer.length) {
      return;
    }
    let capacity = this._buffer.length;
    while (capacity < required) {
      capacity *= 2;
    }
    const grown = Buffer.alloc(capacity);
    this._buffer.copy(grown, 0, 0, this._length);
    this._buffer = grown;
  }

  /**
   * Advance the cursor after a write and extend the logical length if needed.
   * @param {number} bytes number of bytes just written
   */
  _advanceWrite(bytes) {
    this._position += bytes;
    if (this._position > this._length) {
      this._length = this._position;
    }
  }

  // --- write (all numeric values little-endian) ---
  /** @param {number} v */ writeInt8(v) {
    this._ensureCapacity(1);
    this._buffer.writeInt8(v, this._position);
    this._advanceWrite(1);
  }

  /** @param {number} v */ writeUInt8(v) {
    this._ensureCapacity(1);
    this._buffer.writeUInt8(v, this._position);
    this._advanceWrite(1);
  }

  /** @param {number} v */ writeInt16(v) {
    this._ensureCapacity(2);
    this._buffer.writeInt16LE(v, this._position);
    this._advanceWrite(2);
  }

  /** @param {number} v */ writeUInt16(v) {
    this._ensureCapacity(2);
    this._buffer.writeUInt16LE(v, this._position);
    this._advanceWrite(2);
  }

  /** @param {number} v */ writeInt32(v) {
    this._ensureCapacity(4);
    this._buffer.writeInt32LE(v, this._position);
    this._advanceWrite(4);
  }

  /** @param {number} v */ writeUInt32(v) {
    this._ensureCapacity(4);
    this._buffer.writeUInt32LE(v, this._position);
    this._advanceWrite(4);
  }

  /** @param {number} v 32-bit float */ writeFloat(v) {
    this._ensureCapacity(4);
    this._buffer.writeFloatLE(v, this._position);
    this._advanceWrite(4);
  }

  /**
   * Write an int32 byte-length prefix followed by the string bytes.
   * MVP note: bytes are encoded with 'latin1' as a pragmatic cp1252 approximation.
   * cp1252-exact encoding (which differs from latin1 in the 0x80-0x9F range) is
   * deferred — see FFPacket's Encoding.GetEncoding(1252) in the C# reference.
   * @param {string} v
   */
  writeString(v) {
    const bytes = Buffer.from(v, 'latin1');
    this.writeInt32(bytes.length);
    this._ensureCapacity(bytes.length);
    bytes.copy(this._buffer, this._position);
    this._advanceWrite(bytes.length);
  }

  // --- read (all numeric values little-endian) ---
  readInt8() {
    const v = this._buffer.readInt8(this._position);
    this._position += 1;
    return v;
  }

  readUInt8() {
    const v = this._buffer.readUInt8(this._position);
    this._position += 1;
    return v;
  }

  readInt16() {
    const v = this._buffer.readInt16LE(this._position);
    this._position += 2;
    return v;
  }

  readUInt16() {
    const v = this._buffer.readUInt16LE(this._position);
    this._position += 2;
    return v;
  }

  readInt32() {
    const v = this._buffer.readInt32LE(this._position);
    this._position += 4;
    return v;
  }

  readUInt32() {
    const v = this._buffer.readUInt32LE(this._position);
    this._position += 4;
    return v;
  }

  readFloat() {
    const v = this._buffer.readFloatLE(this._position);
    this._position += 4;
    return v;
  }

  /**
   * Read an int32 length prefix then that many 'latin1' bytes (cp1252 approximation, see writeString).
   * @returns {string}
   */
  readString() {
    const length = this.readInt32();
    const start = this._position;
    const v = this._buffer.toString('latin1', start, start + length);
    this._position += length;
    return v;
  }

  /**
   * @returns {Buffer} a COPY of exactly the written/valid bytes. Returning a copy (not a view
   * into the growable internal buffer) avoids outbound corruption if the stream is reused
   * after the bytes are handed to socket.write().
   */
  get buffer() {
    return Buffer.from(this._buffer.subarray(0, this._length));
  }

  /** @returns {number} current read/write cursor */
  get position() { return this._position; }
  /** @param {number} p */ set position(p) { this._position = p; }

  /** @returns {number} total length of valid data in the stream */
  get length() { return this._length; }
}

module.exports = { PacketStream };
