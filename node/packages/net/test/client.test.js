'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const { NetServerClient } = require('../client');

function fakeSocket() {
  return {
    written: [],
    destroyed: false,
    write(buf) {
      this.written.push(buf);
    },
    destroy() {
      this.destroyed = true;
    },
  };
}

test('exposes a unique id and the wrapped socket', () => {
  const socket = fakeSocket();
  const a = new NetServerClient(socket);
  const b = new NetServerClient(fakeSocket());

  assert.strictEqual(a.socket, socket);
  assert.strictEqual(typeof a.id, 'number');
  assert.notStrictEqual(a.id, b.id);
});

test('send writes the packet buffer to the socket', () => {
  const socket = fakeSocket();
  const client = new NetServerClient(socket);
  const buffer = Buffer.from([1, 2, 3]);

  client.send({ buffer });

  assert.strictEqual(socket.written.length, 1);
  assert.deepStrictEqual(socket.written[0], buffer);
});

test('disconnect destroys the socket', () => {
  const socket = fakeSocket();
  const client = new NetServerClient(socket);

  client.disconnect();

  assert.strictEqual(socket.destroyed, true);
});

test('handleMessage throws by default (must be overridden)', () => {
  const client = new NetServerClient(fakeSocket());
  assert.throws(() => client.handleMessage({}), /not implemented/);
});
