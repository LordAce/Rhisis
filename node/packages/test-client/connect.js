'use strict';

const net = require('node:net');
const { FFPacket } = require('@rhisis/protocol');

/** Default timeout (ms) for a single `recv()` call before it rejects. */
const DEFAULT_RECV_TIMEOUT_MS = 2000;

/**
 * Open a headless protocol client connection to a running server.
 *
 * The returned client speaks the FlyFF 0x5E framing:
 *   - `send(buffer)`           write raw packet bytes
 *   - `recv(timeoutMs?)`       resolve with the next fully-framed SERVER->CLIENT packet
 *   - `close()`                close the socket
 *
 * SERVER->CLIENT framing (the FFPacket outbound layout this harness RECEIVES):
 *   [0]      = 0x5E
 *   [1..4]   = int32 LE payload length (= totalLength - 5)
 *   [5..]    = payload; the payload itself starts with a uint32 LE packet header.
 *
 * `recv()` resolves `{ header, stream }` where:
 *   - `header` is the uint32 packet header (payload bytes 0..3).
 *   - `stream` is a read-mode FFPacket wrapping the payload, with its read cursor
 *     positioned at offset 4 — i.e. just past the uint32 header — so the caller's
 *     next read returns the first field after the header.
 *
 * @param {string} host
 * @param {number} port
 * @returns {Promise<{ send: Function, recv: Function, close: Function }>}
 */
function connect(host, port) {
  return new Promise((resolve, reject) => {
    const socket = net.connect({ host, port });

    // Rolling receive buffer: bytes accumulate here until a full frame is available.
    let buffered = Buffer.alloc(0);
    // Packets framed but not yet consumed by a recv() call.
    const queue = [];
    // Pending recv() resolvers (FIFO), each: { resolve, reject, timer }.
    const waiters = [];
    let closed = false;
    let socketError = null;
    // Whether the outer connect() promise has resolved (socket is connected).
    let resolved = false;

    /** Frame every complete SERVER->CLIENT packet currently buffered. */
    const drainBuffer = () => {
      // Need at least 5 bytes to read the length prefix.
      while (buffered.length >= 5) {
        if (buffered[0] !== 0x5e) {
          // Desynchronised stream: surface as an error rather than spin forever.
          failAll(new Error(`framing error: expected 0x5E marker, got 0x${buffered[0].toString(16)}`));
          return;
        }
        const len = buffered.readInt32LE(1);
        if (len < 4) {
          // A valid frame's payload always carries at least the uint32 header; a smaller
          // (or negative) length is a framing error. Surface it instead of letting the
          // later readUInt32() throw uncaught inside this 'data' handler.
          failAll(new Error(`framing error: payload length ${len} is too small (need >= 4)`));
          return;
        }
        const total = 5 + len;
        if (buffered.length < total) {
          break;
        }
        const payload = Buffer.from(buffered.subarray(5, total));
        buffered = buffered.subarray(total);

        const stream = new FFPacket(payload);
        const header = stream.readUInt32(); // reads payload[0..3]; cursor now at offset 4
        deliver({ header, stream });
      }
    };

    /** Hand a framed packet to the oldest waiting recv(), or queue it. */
    const deliver = (packet) => {
      const waiter = waiters.shift();
      if (waiter) {
        clearTimeout(waiter.timer);
        waiter.resolve(packet);
      } else {
        queue.push(packet);
      }
    };

    /** Reject every pending recv() (and prevent future ones) with `err`. */
    const failAll = (err) => {
      socketError = err;
      while (waiters.length > 0) {
        const waiter = waiters.shift();
        clearTimeout(waiter.timer);
        waiter.reject(err);
      }
    };

    socket.on('data', (chunk) => {
      buffered = buffered.length === 0 ? chunk : Buffer.concat([buffered, chunk]);
      drainBuffer();
    });

    socket.on('error', (err) => {
      if (!resolved) {
        reject(err);
        return;
      }
      failAll(err);
    });

    socket.on('close', () => {
      closed = true;
      if (queue.length === 0) {
        failAll(socketError || new Error('connection closed'));
      }
    });

    const client = {
      /** @param {Buffer} buffer raw bytes to write to the socket */
      send(buffer) {
        socket.write(buffer);
      },

      /**
       * Resolve with the next fully-framed SERVER->CLIENT packet.
       * @param {number} [timeoutMs] reject after this many ms with no packet
       * @returns {Promise<{ header: number, stream: FFPacket }>}
       */
      recv(timeoutMs = DEFAULT_RECV_TIMEOUT_MS) {
        if (queue.length > 0) {
          return Promise.resolve(queue.shift());
        }
        if (socketError) {
          return Promise.reject(socketError);
        }
        if (closed) {
          return Promise.reject(new Error('connection closed'));
        }
        return new Promise((res, rej) => {
          const timer = setTimeout(() => {
            const idx = waiters.findIndex((w) => w.timer === timer);
            if (idx !== -1) {
              waiters.splice(idx, 1);
            }
            rej(new Error(`recv timed out after ${timeoutMs}ms`));
          }, timeoutMs);
          waiters.push({ resolve: res, reject: rej, timer });
        });
      },

      close() {
        socket.destroy();
      },
    };

    socket.on('connect', () => {
      resolved = true;
      resolve(client);
    });
  });
}

module.exports = { connect };
