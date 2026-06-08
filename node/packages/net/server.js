'use strict';

const { EventEmitter } = require('node:events');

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
  }

  /** Bind and start listening. @returns {Promise<void>} */
  start() { throw notImplemented('start'); }

  /** Stop listening and close all connections. @returns {Promise<void>} */
  stop() { throw notImplemented('stop'); }
}

function notImplemented(name) {
  return new Error(`not implemented: NetServer#${name} — implement in Wave 1 (net)`);
}

module.exports = { NetServer };
