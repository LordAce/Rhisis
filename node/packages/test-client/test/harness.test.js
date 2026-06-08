'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const net = require('node:net');

const { NetServer, NetServerClient } = require('@rhisis/net');
const { FFPacket, FlyffPacketProcessor, PacketType } = require('@rhisis/protocol');

const { connect } = require('../connect');
const { expectBytes } = require('../expect-bytes');
const { buildPing } = require('../builders');

/**
 * Start a bare node:net server that immediately invokes `onSocket(socket)` for the
 * single connection. Returns `{ port, close }`.
 */
async function startRawServer(onSocket) {
  const server = net.createServer(onSocket);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    port,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

test('recv frames a SERVER->CLIENT FFPacket and exposes header + first field', async () => {
  // Build an outbound FFPacket exactly as a Rhisis server would: header WELCOME, one uint32 field.
  const outbound = new FFPacket(PacketType.WELCOME);
  outbound.writeUInt32(42);
  const wire = outbound.buffer;

  const server = await startRawServer((socket) => {
    socket.write(wire);
  });

  const client = await connect('127.0.0.1', server.port);
  try {
    const packet = await client.recv();
    assert.strictEqual(packet.header, PacketType.WELCOME);
    // Stream is positioned just after the uint32 header, so the next read is the first field.
    assert.strictEqual(packet.stream.readUInt32(), 42);
  } finally {
    client.close();
    await server.close();
  }
});

test('recv queues multiple packets that arrive in one chunk', async () => {
  const a = new FFPacket(PacketType.PING);
  a.writeUInt32(1);
  const b = new FFPacket(PacketType.PING);
  b.writeUInt32(2);

  const server = await startRawServer((socket) => {
    socket.write(Buffer.concat([a.buffer, b.buffer]));
  });

  const client = await connect('127.0.0.1', server.port);
  try {
    const first = await client.recv();
    const second = await client.recv();
    assert.strictEqual(first.stream.readUInt32(), 1);
    assert.strictEqual(second.stream.readUInt32(), 2);
  } finally {
    client.close();
    await server.close();
  }
});

test('recv rejects with a timeout when the server sends nothing', async () => {
  const server = await startRawServer(() => {
    /* accept the socket but never write */
  });

  const client = await connect('127.0.0.1', server.port);
  try {
    await assert.rejects(() => client.recv(50), /timed out|timeout/i);
  } finally {
    client.close();
    await server.close();
  }
});

test('recv rejects (no uncaught throw) on a frame whose payload is too small for a header', async () => {
  // 0x5E marker + int32 length=2 + 2 payload bytes: payload < 4, so the uint32 header
  // cannot be read. Must reject recv() rather than throw uncaught in the 'data' handler.
  const malformed = Buffer.alloc(7);
  malformed[0] = 0x5e;
  malformed.writeInt32LE(2, 1);
  malformed[5] = 0xaa;
  malformed[6] = 0xbb;

  const server = await startRawServer((socket) => {
    socket.write(malformed);
  });

  const client = await connect('127.0.0.1', server.port);
  try {
    await assert.rejects(() => client.recv(500), /too small|framing/i);
  } finally {
    client.close();
    await server.close();
  }
});

test('send + buildInbound: server frames and receives the expected body bytes', async () => {
  const receivedBodies = [];

  class RecordingClient extends NetServerClient {
    handleMessage(packetStream) {
      // packetStream is a read-mode FFPacket whose buffer is exactly the framed BODY.
      receivedBodies.push(packetStream.buffer);
    }
  }

  const server = new NetServer({
    host: '127.0.0.1',
    port: 0,
    packetProcessor: new FlyffPacketProcessor(),
    clientFactory: (socket) => new RecordingClient(socket),
  });

  await server.start();
  const { port } = server._server.address();

  const client = await connect('127.0.0.1', port);
  const pingBuffer = buildPing(7);
  client.send(pingBuffer);

  // Wait for the body to be framed + handled by the server.
  await new Promise((resolve, reject) => {
    const deadline = setTimeout(() => reject(new Error('timed out waiting for body')), 2000);
    const poll = setInterval(() => {
      if (receivedBodies.length >= 1) {
        clearInterval(poll);
        clearTimeout(deadline);
        resolve();
      }
    }, 10);
  });

  // The framed body is everything after the 13-byte inbound header.
  const expectedBody = pingBuffer.subarray(13);
  assert.deepStrictEqual(receivedBodies[0], expectedBody);

  client.close();
  await server.stop();
});

test('expectBytes returns true for equal buffers', () => {
  const a = Buffer.from([0x5e, 0x01, 0x02, 0x03]);
  const b = Buffer.from([0x5e, 0x01, 0x02, 0x03]);
  assert.strictEqual(expectBytes(a, b), true);
});

test('expectBytes accepts a { stream } object', () => {
  const golden = buildPing(99);
  const wrapper = { stream: { buffer: buildPing(99) } };
  assert.strictEqual(expectBytes(wrapper, golden), true);
});

test('expectBytes throws with offset info on mismatch', () => {
  const a = Buffer.from([0x5e, 0x01, 0x02, 0x03]);
  const b = Buffer.from([0x5e, 0x01, 0xff, 0x03]);
  assert.throws(() => expectBytes(a, b), /offset 2/);
});

test('expectBytes throws on length mismatch', () => {
  const a = Buffer.from([0x5e, 0x01]);
  const b = Buffer.from([0x5e, 0x01, 0x02]);
  assert.throws(() => expectBytes(a, b), /length/i);
});
