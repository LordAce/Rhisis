'use strict';

/** Number of bytes shown on each side of the first differing offset in the diff window. */
const WINDOW = 8;

/**
 * Render a hex window of `buffer` centered on `offset` (clamped to buffer bounds).
 * @param {Buffer} buffer
 * @param {number} offset
 * @returns {string}
 */
function hexWindow(buffer, offset) {
  const start = Math.max(0, offset - WINDOW);
  const end = Math.min(buffer.length, offset + WINDOW + 1);
  const parts = [];
  for (let i = start; i < end; i += 1) {
    const hex = buffer[i].toString(16).padStart(2, '0');
    parts.push(i === offset ? `[${hex}]` : hex);
  }
  return `@${start}: ${parts.join(' ')}`;
}

/**
 * Assert that a received packet matches a golden byte buffer, throwing a readable hex diff on
 * mismatch. Accepts either a Buffer or a `{ stream }` object (uses `stream.buffer`).
 *
 * @param {{ stream: { buffer: Buffer } }|Buffer} received
 * @param {Buffer} goldenBuffer
 * @returns {true} on an exact match
 */
function expectBytes(received, goldenBuffer) {
  const actual = Buffer.isBuffer(received) ? received : received && received.stream && received.stream.buffer;

  if (!Buffer.isBuffer(actual)) {
    throw new Error('expectBytes: received must be a Buffer or an object with a { stream: { buffer } }');
  }
  if (!Buffer.isBuffer(goldenBuffer)) {
    throw new Error('expectBytes: goldenBuffer must be a Buffer');
  }

  const min = Math.min(actual.length, goldenBuffer.length);
  for (let i = 0; i < min; i += 1) {
    if (actual[i] !== goldenBuffer[i]) {
      throw new Error(
        `expectBytes: byte mismatch at offset ${i}\n` +
          `  expected ${hexWindow(goldenBuffer, i)}\n` +
          `  actual   ${hexWindow(actual, i)}`,
      );
    }
  }

  if (actual.length !== goldenBuffer.length) {
    throw new Error(
      `expectBytes: length mismatch — expected ${goldenBuffer.length} bytes, got ${actual.length}\n` +
        `  expected ${hexWindow(goldenBuffer, min)}\n` +
        `  actual   ${hexWindow(actual, min)}`,
    );
  }

  return true;
}

module.exports = { expectBytes };
