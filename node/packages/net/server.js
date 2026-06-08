'use strict';

const { EventEmitter } = require('node:events');
const net = require('node:net');

/**
 * TCP server. Accepts connections, buffers incoming bytes per socket, frames them using the
 * injected packet processor (`headerSize` + `getMessageLength`), builds a packet stream and
 * dispatches it to the client's `handleMessage`.
 *
 * Emits: 'connect' (client), 'disconnect' (client).
 *
 * @typedef {Object} PacketProcessor
 * @property {number} headerSize
 * @property {boolean} includeHeader
 * @property {(buffer: Buffer) => number} getMessageLength
 * @property {(buffer: Buffer) => import('./packet-stream').PacketStream} createPacket
 *
 * FROZEN CONTRACT (Wave 0). Bodies implemented in Wave 1 (`net`). Do not change signatures.
 */
class NetServer extends EventEmitter {
  /**
   * @param {Object} opts
   * @param {string} opts.host
   * @param {number} opts.port
   * @param {PacketProcessor} opts.packetProcessor
   * @param {(socket: import('node:net').Socket) => import('./client').NetServerClient} opts.clientFactory
   * @param {{ info: Function, error: Function }} [opts.logger]
   */
  constructor({ host, port, packetProcessor, clientFactory, logger } = {}) {
    super();
    this._host = host;
    this._port = port;
    this._packetProcessor = packetProcessor;
    this._clientFactory = clientFactory;
    this._logger = logger;
    /** @type {import('node:net').Server|null} */
    this._server = null;
    /** @type {Set<import('node:net').Socket>} */
    this._sockets = new Set();
  }

  /**
   * Handle a newly accepted socket: wrap it in a client, wire up framing and lifecycle events.
   * @param {import('node:net').Socket} socket
   */
  _onConnection(socket) {
    let client;
    try {
      client = this._clientFactory(socket);
    } catch (err) {
      // A throwing factory must not leak the socket.
      if (this._logger && typeof this._logger.error === 'function') {
        this._logger.error('clientFactory threw; dropping socket:', err);
      }
      socket.destroy();
      return;
    }
    this._sockets.add(socket);

    // Per-socket accumulation buffer; framing operates on this rolling buffer.
    let buffered = Buffer.alloc(0);
    const processor = this._packetProcessor;

    this.emit('connect', client);

    socket.on('data', (chunk) => {
      buffered = buffered.length === 0 ? chunk : Buffer.concat([buffered, chunk]);

      // Framing loop: extract every complete message currently buffered.
      while (buffered.length >= processor.headerSize) {
        const msgLen = processor.getMessageLength(buffered);
        if (msgLen <= 0) {
          break;
        }
        const total = processor.headerSize + msgLen;
        if (buffered.length < total) {
          break;
        }
        const bodyBuffer = processor.includeHeader
          ? buffered.subarray(0, total)
          : buffered.subarray(processor.headerSize, total);
        try {
          client.handleMessage(processor.createPacket(bodyBuffer));
        } catch (err) {
          if (this._logger && typeof this._logger.error === 'function') {
            this._logger.error(`Error handling message from client ${client.id}:`, err);
          }
        }
        buffered = buffered.subarray(total);
      }
    });

    socket.on('error', (err) => {
      if (this._logger && typeof this._logger.error === 'function') {
        this._logger.error(`Socket error on client ${client.id}:`, err);
      }
    });

    socket.on('close', () => {
      this._sockets.delete(socket);
      this.emit('disconnect', client);
    });
  }

  /** Bind and start listening. @returns {Promise<void>} */
  start() {
    return new Promise((resolve, reject) => {
      const server = net.createServer((socket) => this._onConnection(socket));
      this._server = server;

      const onError = (err) => {
        server.removeListener('listening', onListening);
        // Drop the reference to the server that never started listening.
        this._server = null;
        reject(err);
      };
      const onListening = () => {
        server.removeListener('error', onError);
        if (this._logger && typeof this._logger.info === 'function') {
          this._logger.info(`Server listening on ${this._host}:${this._port}`);
        }
        resolve();
      };

      server.once('error', onError);
      server.once('listening', onListening);
      server.listen({ host: this._host, port: this._port });
    });
  }

  /** Stop listening and close all connections. @returns {Promise<void>} */
  stop() {
    return new Promise((resolve) => {
      for (const socket of this._sockets) {
        socket.destroy();
      }
      this._sockets.clear();

      if (!this._server) {
        resolve();
        return;
      }
      this._server.close(() => {
        this._server = null;
        resolve();
      });
    });
  }
}

module.exports = { NetServer };
