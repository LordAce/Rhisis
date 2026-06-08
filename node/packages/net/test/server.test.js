'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const net = require('node:net');
const { NetServer } = require('../server');
const { NetServerClient } = require('../client');
const { PacketStream } = require('../packet-stream');

// Minimal inline fake processor (does NOT import @rhisis/protocol).
// Framing: byte0 = 0x5E marker, int32 length at offset 1, payload after offset 5.
const fakeProcessor = {
  headerSize: 5,
  includeHeader: false,
  getMessageLength(buf) {
    return buf.readInt32LE(1);
  },
  createPacket(buf) {
    return new PacketStream(buf);
  },
};

/** Build a framed message: [0x5E][int32 len][payload]. */
function frame(payload) {
  const header = Buffer.alloc(5);
  header.writeUInt8(0x5e, 0);
  header.writeInt32LE(payload.length, 1);
  return Buffer.concat([header, payload]);
}

test('frames two concatenated messages in one write and dispatches each payload', async () => {
  const received = [];

  class TestClient extends NetServerClient {
    handleMessage(packetStream) {
      received.push(packetStream.buffer);
    }
  }

  const server = new NetServer({
    host: '127.0.0.1',
    port: 0,
    packetProcessor: fakeProcessor,
    clientFactory: (socket) => new TestClient(socket),
  });

  await server.start();
  const { port } = server._server.address();

  const payloadA = Buffer.from('first-payload', 'latin1');
  const payloadB = Buffer.from('second', 'latin1');

  await new Promise((resolve, reject) => {
    const socket = net.connect({ host: '127.0.0.1', port }, () => {
      socket.write(Buffer.concat([frame(payloadA), frame(payloadB)]));
    });
    socket.on('error', reject);

    const deadline = setTimeout(() => reject(new Error('timed out waiting for messages')), 2000);
    const poll = setInterval(() => {
      if (received.length >= 2) {
        clearInterval(poll);
        clearTimeout(deadline);
        socket.end();
        resolve();
      }
    }, 10);
  });

  assert.strictEqual(received.length, 2);
  assert.deepStrictEqual(received[0], payloadA);
  assert.deepStrictEqual(received[1], payloadB);

  await server.stop();
});

test('emits connect and disconnect events with the client', async () => {
  let connectedClient = null;
  let disconnectedClient = null;

  const server = new NetServer({
    host: '127.0.0.1',
    port: 0,
    packetProcessor: fakeProcessor,
    clientFactory: (socket) => new NetServerClient(socket),
  });

  server.on('connect', (client) => {
    connectedClient = client;
  });

  const disconnectPromise = new Promise((resolve) => {
    server.on('disconnect', (client) => {
      disconnectedClient = client;
      resolve();
    });
  });

  await server.start();
  const { port } = server._server.address();

  await new Promise((resolve, reject) => {
    const socket = net.connect({ host: '127.0.0.1', port }, () => {
      socket.end();
      resolve();
    });
    socket.on('error', reject);
  });

  await disconnectPromise;

  assert.ok(connectedClient instanceof NetServerClient);
  assert.strictEqual(connectedClient, disconnectedClient);

  await server.stop();
});

test('handles a message split across two writes (partial framing)', async () => {
  const received = [];

  class TestClient extends NetServerClient {
    handleMessage(packetStream) {
      received.push(packetStream.buffer);
    }
  }

  const server = new NetServer({
    host: '127.0.0.1',
    port: 0,
    packetProcessor: fakeProcessor,
    clientFactory: (socket) => new TestClient(socket),
  });

  await server.start();
  const { port } = server._server.address();

  const payload = Buffer.from('split-message-payload', 'latin1');
  const framed = frame(payload);

  await new Promise((resolve, reject) => {
    const socket = net.connect({ host: '127.0.0.1', port }, () => {
      socket.write(framed.subarray(0, 3));
      setTimeout(() => socket.write(framed.subarray(3)), 20);
    });
    socket.on('error', reject);

    const deadline = setTimeout(() => reject(new Error('timed out')), 2000);
    const poll = setInterval(() => {
      if (received.length >= 1) {
        clearInterval(poll);
        clearTimeout(deadline);
        socket.end();
        resolve();
      }
    }, 10);
  });

  assert.strictEqual(received.length, 1);
  assert.deepStrictEqual(received[0], payload);

  await server.stop();
});
