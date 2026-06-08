'use strict';

const { test } = require('node:test');
const assert = require('node:assert');

const { FlyffPacketProcessor } = require('../flyff-packet-processor');
const { FFPacket } = require('../ff-packet');

test('headerSize and includeHeader match the FlyFF framing contract', () => {
  const processor = new FlyffPacketProcessor();
  assert.strictEqual(processor.headerSize, 13);
  assert.strictEqual(processor.includeHeader, false);
});

test('getMessageLength reads the inbound int32 message size at offset 5', () => {
  // Inbound FlyFF framing: marker(1) + 4 unused bytes + int32 message size at offset 5.
  // (This is distinct from the OUTBOUND back-patch, which writes length at offset 1.)
  const buffer = Buffer.alloc(13);
  buffer.writeUInt8(0x5e, 0);
  buffer.writeInt32LE(0xdeadbeef | 0, 1); // bytes 1..4 are not the size for inbound framing
  buffer.writeInt32LE(8, 5); // message size lives at offset 5

  const processor = new FlyffPacketProcessor();
  assert.strictEqual(processor.getMessageLength(buffer), 8);
});

test('getMessageLength returns 0 when the magic byte is missing', () => {
  const processor = new FlyffPacketProcessor();
  const buffer = Buffer.from([0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]);
  assert.strictEqual(processor.getMessageLength(buffer), 0);
});

test('createPacket returns a read-mode FFPacket wrapping the buffer', () => {
  const processor = new FlyffPacketProcessor();
  const buffer = Buffer.from([0x5e, 0x04, 0x00, 0x00, 0x00, 0x01, 0x02, 0x03, 0x04]);
  const packet = processor.createPacket(buffer);
  assert.ok(packet instanceof FFPacket);
  packet.position = 5;
  assert.strictEqual(packet.readUInt32(), 0x04030201);
});
