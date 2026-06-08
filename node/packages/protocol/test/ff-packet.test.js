'use strict';

const { test } = require('node:test');
const assert = require('node:assert');

const { FFPacket, FF_HEADER, NULL_ID } = require('../ff-packet');
const { PacketType } = require('../packet-types');
const { SnapshotType } = require('../snapshot-types');

test('FF_HEADER and NULL_ID constants', () => {
  assert.strictEqual(FF_HEADER, 0x5e);
  assert.strictEqual(NULL_ID, 0xffffffff);
});

test('build a headered packet back-patches length and lays out header + fields', () => {
  const packet = new FFPacket(PacketType.WELCOME);
  packet.writeUInt32(12345);

  const buffer = packet.buffer;

  assert.strictEqual(buffer[0], 0x5e, 'marker byte');
  assert.strictEqual(buffer.readInt32LE(1), buffer.length - 5, 'length field = total - 5');
  assert.strictEqual(buffer.readUInt32LE(5), PacketType.WELCOME, 'header at offset 5');
  assert.strictEqual(buffer.readUInt32LE(9), 12345, 'field at offset 9');
  // marker(1) + length(4) + header(4) + field(4)
  assert.strictEqual(buffer.length, 13);
});

test('reading .buffer twice does not corrupt the stream or move the cursor', () => {
  const packet = new FFPacket(PacketType.PING);
  packet.writeUInt32(0xdeadbeef);

  const first = packet.buffer;
  const posAfterFirst = packet.position;
  const second = packet.buffer;

  assert.deepStrictEqual(first, second);
  assert.strictEqual(packet.position, posAfterFirst, 'position is restored after back-patch');
});

test('read-mode round-trip: a reader recovers the header and fields from offset 5', () => {
  const built = new FFPacket(PacketType.CERTIFY);
  built.writeUInt32(0xabcdef01);
  built.writeString('user');
  const wire = built.buffer;

  // Read mode: wrap the produced wire buffer.
  const reader = new FFPacket(wire);
  // Skip the framing marker(1) + length(4); payload starts at offset 5.
  reader.position = 5;
  assert.strictEqual(reader.readUInt32(), PacketType.CERTIFY, 'header round-trips');
  assert.strictEqual(reader.readUInt32(), 0xabcdef01, 'uint field round-trips');
  assert.strictEqual(reader.readString(), 'user', 'string round-trips');
});

test('read-mode constructor does not write a marker/length placeholder', () => {
  const payload = Buffer.from([0x01, 0x02, 0x03, 0x04]);
  const reader = new FFPacket(payload);
  assert.strictEqual(reader.length, 4, 'read mode wraps the buffer as-is');
  assert.strictEqual(reader.position, 0, 'cursor at start');
});

test('read-mode .buffer returns the wrapped bytes without attempting a write', () => {
  const payload = Buffer.from([0x5e, 0x04, 0x00, 0x00, 0x00, 0x01, 0x02, 0x03, 0x04]);
  const reader = new FFPacket(payload);
  assert.deepStrictEqual(reader.buffer, payload, 'returns the bytes unchanged');
});

test('single merged snapshot block lays out the merged header + sub-command', () => {
  const packet = new FFPacket();
  packet.startNewMergedPacket(0x2a, SnapshotType.CHAT);
  packet.writeString('hi');

  const buffer = packet.buffer;

  assert.strictEqual(buffer[0], 0x5e, 'marker');
  assert.strictEqual(buffer.readInt32LE(1), buffer.length - 5, 'length back-patched');
  assert.strictEqual(buffer.readUInt32LE(5), 0xffffff00, 'main command (default)');
  assert.strictEqual(buffer.readInt32LE(9), 0, 'reserved int32');
  assert.strictEqual(buffer.readInt16LE(13), 1, 'merged count = 1');
  assert.strictEqual(buffer.readUInt32LE(15), 0x2a, 'moverId');
  assert.strictEqual(buffer.readInt16LE(19), SnapshotType.CHAT, 'sub-command');
  // string 'hi': int32 length prefix (2) then bytes
  assert.strictEqual(buffer.readInt32LE(21), 2, 'string length prefix');
  assert.strictEqual(buffer.toString('latin1', 25, 27), 'hi', 'string bytes');
});

test('two merged blocks bump the count at offset 13 to 2', () => {
  const packet = new FFPacket();
  packet.startNewMergedPacket(0x2a, SnapshotType.CHAT);
  packet.writeString('hi');
  packet.startNewMergedPacket(0x2b, SnapshotType.DESTPOS);

  const buffer = packet.buffer;

  assert.strictEqual(buffer.readInt16LE(13), 2, 'merged count = 2');
  // First block intact at its original offsets.
  assert.strictEqual(buffer.readUInt32LE(15), 0x2a, 'first moverId intact');
  assert.strictEqual(buffer.readInt16LE(19), SnapshotType.CHAT, 'first sub-command intact');
});

test('custom mainCommand is honoured on the first block', () => {
  const packet = new FFPacket();
  packet.startNewMergedPacket(0x07, SnapshotType.SETPOS, 0x12345678);

  const buffer = packet.buffer;
  assert.strictEqual(buffer.readUInt32LE(5), 0x12345678, 'explicit main command');
});

test('writeHeader writes the header as a uint32 at the current position', () => {
  const packet = new FFPacket();
  packet.writeHeader(PacketType.JOIN);
  const buffer = packet.buffer;
  assert.strictEqual(buffer.readUInt32LE(5), PacketType.JOIN);
});
