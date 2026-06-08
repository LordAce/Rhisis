'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const { PacketStream } = require('../packet-stream');

test('round-trips signed and unsigned 8-bit integers', () => {
  const w = new PacketStream();
  w.writeInt8(-5);
  w.writeUInt8(200);

  const r = new PacketStream(w.buffer);
  assert.strictEqual(r.readInt8(), -5);
  assert.strictEqual(r.readUInt8(), 200);
});

test('round-trips signed and unsigned 16-bit integers', () => {
  const w = new PacketStream();
  w.writeInt16(-1234);
  w.writeUInt16(60000);

  const r = new PacketStream(w.buffer);
  assert.strictEqual(r.readInt16(), -1234);
  assert.strictEqual(r.readUInt16(), 60000);
});

test('round-trips signed and unsigned 32-bit integers', () => {
  const w = new PacketStream();
  w.writeInt32(-123456789);
  w.writeUInt32(4000000000);

  const r = new PacketStream(w.buffer);
  assert.strictEqual(r.readInt32(), -123456789);
  assert.strictEqual(r.readUInt32(), 4000000000);
});

test('round-trips a 32-bit float within tolerance', () => {
  const w = new PacketStream();
  w.writeFloat(3.14159);

  const r = new PacketStream(w.buffer);
  const value = r.readFloat();
  assert.ok(Math.abs(value - 3.14159) < 1e-5, `expected ~3.14159, got ${value}`);
});

test('round-trips a string with length prefix', () => {
  const w = new PacketStream();
  w.writeString('Hello, FlyFF!');

  const r = new PacketStream(w.buffer);
  assert.strictEqual(r.readString(), 'Hello, FlyFF!');
});

test('round-trips an empty string', () => {
  const w = new PacketStream();
  w.writeString('');

  const r = new PacketStream(w.buffer);
  assert.strictEqual(r.readString(), '');
});

test('round-trips a sequence of mixed types in order', () => {
  const w = new PacketStream();
  w.writeUInt8(0x5e);
  w.writeInt32(42);
  w.writeString('name');
  w.writeFloat(1.5);
  w.writeInt16(-7);

  const r = new PacketStream(w.buffer);
  assert.strictEqual(r.readUInt8(), 0x5e);
  assert.strictEqual(r.readInt32(), 42);
  assert.strictEqual(r.readString(), 'name');
  assert.ok(Math.abs(r.readFloat() - 1.5) < 1e-6);
  assert.strictEqual(r.readInt16(), -7);
});

test('buffer length reflects exactly the written bytes', () => {
  const w = new PacketStream();
  w.writeInt32(1); // 4 bytes
  w.writeUInt8(2); // 1 byte
  assert.strictEqual(w.buffer.length, 5);
  assert.strictEqual(w.length, 5);
});

test('string length prefix is a little-endian int32', () => {
  const w = new PacketStream();
  w.writeString('abc');
  const buf = w.buffer;
  assert.strictEqual(buf.readInt32LE(0), 3);
  assert.strictEqual(buf.toString('latin1', 4), 'abc');
});

test('numbers are encoded little-endian', () => {
  const w = new PacketStream();
  w.writeUInt32(0x01020304);
  const buf = w.buffer;
  assert.deepStrictEqual([...buf], [0x04, 0x03, 0x02, 0x01]);
});

test('position getter advances as data is written', () => {
  const w = new PacketStream();
  assert.strictEqual(w.position, 0);
  w.writeInt32(1);
  assert.strictEqual(w.position, 4);
  w.writeUInt8(1);
  assert.strictEqual(w.position, 5);
});

test('position setter allows re-reading from an arbitrary offset', () => {
  const w = new PacketStream();
  w.writeInt32(111);
  w.writeInt32(222);

  const r = new PacketStream(w.buffer);
  assert.strictEqual(r.readInt32(), 111);
  assert.strictEqual(r.position, 4);
  r.position = 0;
  assert.strictEqual(r.readInt32(), 111);
  r.position = 4;
  assert.strictEqual(r.readInt32(), 222);
});

test('write mode grows the buffer beyond the initial allocation', () => {
  const w = new PacketStream();
  for (let i = 0; i < 1000; i++) {
    w.writeInt32(i);
  }
  assert.strictEqual(w.length, 4000);

  const r = new PacketStream(w.buffer);
  for (let i = 0; i < 1000; i++) {
    assert.strictEqual(r.readInt32(), i);
  }
});
