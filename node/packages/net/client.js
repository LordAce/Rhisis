'use strict';

let _nextId = 1;

/**
 * Wraps a connected TCP socket. Subclassed by each server (login/cluster/world) which
 * overrides `handleMessage` to dispatch incoming packets.
 *
 * FROZEN CONTRACT (Wave 0). Bodies implemented in Wave 1 (`net`). Do not change signatures.
 */
class NetServerClient {
  /** @param {import('node:net').Socket} socket */
  constructor(socket) {
    this._socket = socket;
    this._id = _nextId++;
  }

  /** @returns {number} unique connection id */
  get id() { return this._id; }

  /** @returns {import('node:net').Socket} */
  get socket() { return this._socket; }

  /**
   * Serialize and send a packet to the client.
   * @param {{ buffer: Buffer }} packet object exposing a `.buffer` Buffer (e.g. FFPacket)
   */
  send(packet) { throw notImplemented('send', packet); }

  /** Close the underlying socket. */
  disconnect() { throw notImplemented('disconnect'); }

  /**
   * Handle one fully-framed incoming packet. Overridden by server-specific subclasses.
   * @param {import('./packet-stream').PacketStream} packetStream
   */
  handleMessage(packetStream) { throw notImplemented('handleMessage', packetStream); }
}

function notImplemented(name) {
  return new Error(`not implemented: NetServerClient#${name} — implement in Wave 1 (net)`);
}

module.exports = { NetServerClient };
