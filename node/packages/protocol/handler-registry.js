'use strict';

/** Thrown by `HandlerRegistry#invoke` when no handler is registered for a packet type. */
class UnknownPacketError extends Error {
  /** @param {number} packetType */
  constructor(packetType) {
    super(`no handler registered for packet type 0x${(packetType >>> 0).toString(16)}`);
    this.name = 'UnknownPacketError';
    this.packetType = packetType;
  }
}

/**
 * Maps a packet type to its deserializer + handler function. Replaces the C#
 * `[Handler]` / `[HandlerAction]` attribute reflection with explicit registration.
 *
 * FROZEN CONTRACT (Wave 0). Bodies implemented in Wave 2 (`protocol`). Do not change signatures.
 */
class HandlerRegistry {
  constructor() {
    /** @type {Map<number, { Deserializer: Function, handler: Function }>} */
    this._handlers = new Map();
  }

  /**
   * @param {number} packetType a PacketType.* value
   * @param {Function} deserializerClass a PacketDeserializer subclass (or null for header-only)
   * @param {(client: any, packet: any) => void} handlerFn
   */
  register(packetType, deserializerClass, handlerFn) {
    this._handlers.set(packetType >>> 0, {
      Deserializer: deserializerClass,
      handler: handlerFn,
    });
  }

  /**
   * Deserialize then dispatch. Throws UnknownPacketError if the type is not registered.
   * @param {number} packetType
   * @param {any} client
   * @param {import('@rhisis/net').PacketStream} packetStream
   */
  invoke(packetType, client, packetStream) {
    const entry = this._handlers.get(packetType >>> 0);
    if (entry === undefined) {
      throw new UnknownPacketError(packetType);
    }

    let pkt = null;
    if (typeof entry.Deserializer === 'function') {
      pkt = new entry.Deserializer();
      pkt.deserialize(packetStream);
    }

    entry.handler(client, pkt);
  }
}

module.exports = { HandlerRegistry, UnknownPacketError };
