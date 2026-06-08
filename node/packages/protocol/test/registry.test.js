'use strict';

const { test } = require('node:test');
const assert = require('node:assert');

const { HandlerRegistry, UnknownPacketError } = require('../handler-registry');
const { PacketDeserializer } = require('../packet-deserializer');
const { PacketType } = require('../packet-types');
const { PacketStream } = require('@rhisis/net');

class FooPacket extends PacketDeserializer {
  deserialize(stream) {
    this.n = stream.readInt32();
  }
}

test('register + invoke deserializes and dispatches with the client and packet', () => {
  const registry = new HandlerRegistry();

  let capturedClient = null;
  let capturedPacket = null;
  registry.register(PacketType.PING, FooPacket, (client, pkt) => {
    capturedClient = client;
    capturedPacket = pkt;
  });

  const stream = new PacketStream();
  stream.writeInt32(98765);
  const reader = new PacketStream(stream.buffer);

  const client = { id: 'client-1' };
  registry.invoke(PacketType.PING, client, reader);

  assert.strictEqual(capturedClient, client, 'client forwarded');
  assert.ok(capturedPacket instanceof FooPacket, 'deserializer instantiated');
  assert.strictEqual(capturedPacket.n, 98765, 'fields deserialized from the stream');
});

test('a null deserializer dispatches with a null packet (header-only handler)', () => {
  const registry = new HandlerRegistry();

  let called = false;
  let receivedPacket = 'unset';
  registry.register(PacketType.KEEP_ALIVE, null, (client, pkt) => {
    called = true;
    receivedPacket = pkt;
  });

  registry.invoke(PacketType.KEEP_ALIVE, {}, new PacketStream());

  assert.strictEqual(called, true);
  assert.strictEqual(receivedPacket, null);
});

test('invoke throws UnknownPacketError for an unregistered packet type', () => {
  const registry = new HandlerRegistry();
  assert.throws(
    () => registry.invoke(PacketType.ERROR, {}, new PacketStream()),
    (err) => {
      assert.ok(err instanceof UnknownPacketError);
      assert.strictEqual(err.packetType, PacketType.ERROR);
      return true;
    },
  );
});

test('register/invoke normalize the key with >>> 0 (signed/unsigned parity)', () => {
  const registry = new HandlerRegistry();
  let called = false;
  // 0xffffffff registered, invoked as the signed equivalent -1.
  registry.register(0xffffffff, null, () => { called = true; });
  registry.invoke(-1, {}, new PacketStream());
  assert.strictEqual(called, true);
});
