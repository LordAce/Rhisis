'use strict';

const { test } = require('node:test');
const assert = require('node:assert');

const { FFPacket, PacketType, SnapshotType } = require('@rhisis/protocol');
const {
  buildCertify,
  buildGetPlayerList,
  buildCreatePlayer,
  buildPreJoin,
  buildJoin,
  buildDestPos,
  buildChat,
  buildPing,
} = require('../builders');

/**
 * Decode the inbound framing produced by the builders:
 *   [0] = 0x5E, int32 body-length at offset 5, body at offset 13.
 * Returns a read-mode FFPacket over the body so fields can be read in order.
 */
function decodeInbound(buffer, { withDpid }) {
  assert.strictEqual(buffer[0], 0x5e, 'magic byte must be 0x5E');
  const bodyLength = buffer.readInt32LE(5);
  const body = buffer.subarray(13);
  assert.strictEqual(body.length, bodyLength, 'declared body length must match actual body');

  const stream = new FFPacket(body);
  if (withDpid) {
    assert.strictEqual(stream.readUInt32(), 0xffffffff, 'world/cluster body must start with DPID 0xFFFFFFFF');
  }
  return stream;
}

test('buildCertify: BuildVersion, Username, Password (login, no DPID)', () => {
  const stream = decodeInbound(buildCertify('alice', 'secret'), { withDpid: false });
  assert.strictEqual(stream.readUInt32(), PacketType.CERTIFY);
  assert.strictEqual(typeof stream.readString(), 'string'); // BuildVersion
  assert.strictEqual(stream.readString(), 'alice');
  assert.strictEqual(stream.readString(), 'secret');
});

test('buildGetPlayerList: header only (login, no DPID)', () => {
  const buffer = buildGetPlayerList();
  const stream = decodeInbound(buffer, { withDpid: false });
  assert.strictEqual(stream.readUInt32(), PacketType.GETPLAYERLIST);
  assert.strictEqual(stream.position, stream.length, 'no fields after header');
});

test('buildCreatePlayer: cluster body with DPID then ordered fields', () => {
  const dto = {
    username: 'alice',
    password: 'secret',
    slot: 1,
    characterName: 'Hero',
    faceId: 2,
    costumeId: 0,
    skinSet: 0,
    hairMeshId: 3,
    hairColor: 0xffaabb,
    gender: 0,
    job: 0,
    headMesh: 0,
    bankPassword: 1234,
    authenticationKey: 5678,
  };
  const stream = decodeInbound(buildCreatePlayer(dto), { withDpid: true });
  assert.strictEqual(stream.readUInt32(), PacketType.CREATE_PLAYER);
  assert.strictEqual(stream.readString(), 'alice');
  assert.strictEqual(stream.readString(), 'secret');
  assert.strictEqual(stream.readUInt8(), 1); // slot (byte)
  assert.strictEqual(stream.readString(), 'Hero');
  assert.strictEqual(stream.readUInt8(), 2); // faceId
  assert.strictEqual(stream.readUInt8(), 0); // costumeId
  assert.strictEqual(stream.readUInt8(), 0); // skinSet
  assert.strictEqual(stream.readUInt8(), 3); // hairMeshId
  assert.strictEqual(stream.readUInt32(), 0xffaabb); // hairColor (uint)
  assert.strictEqual(stream.readUInt8(), 0); // gender
  assert.strictEqual(stream.readUInt8(), 0); // job
  assert.strictEqual(stream.readUInt8(), 0); // headMesh
  assert.strictEqual(stream.readInt32(), 1234); // bankPassword (int)
  assert.strictEqual(stream.readInt32(), 5678); // authenticationKey (int)
});

test('buildPreJoin: cluster body with DPID, characterId only populated', () => {
  const stream = decodeInbound(buildPreJoin(4242), { withDpid: true });
  assert.strictEqual(stream.readUInt32(), PacketType.PRE_JOIN);
  assert.strictEqual(stream.readString(), ''); // Username
  assert.strictEqual(stream.readInt32(), 4242); // CharacterId
  assert.strictEqual(stream.readString(), ''); // CharacterName
  assert.strictEqual(stream.readInt32(), 0); // BankCode
});

test('buildJoin: world body with DPID, PlayerId populated', () => {
  const stream = decodeInbound(buildJoin(4242), { withDpid: true });
  assert.strictEqual(stream.readUInt32(), PacketType.JOIN);
  assert.strictEqual(stream.readInt32(), 0); // WorldId
  assert.strictEqual(stream.readInt32(), 4242); // PlayerId
});

test('buildDestPos: world DESTPOS snapshot with DPID, x/y/z floats', () => {
  const stream = decodeInbound(buildDestPos(1.5, 2.5, 3.5), { withDpid: true });
  assert.strictEqual(stream.readUInt32(), SnapshotType.DESTPOS);
  assert.strictEqual(stream.readFloat(), 1.5);
  assert.strictEqual(stream.readFloat(), 2.5);
  assert.strictEqual(stream.readFloat(), 3.5);
});

test('buildChat: world CHAT (0x00FF0000) with DPID, single string', () => {
  const stream = decodeInbound(buildChat('hello world'), { withDpid: true });
  assert.strictEqual(stream.readUInt32(), 0x00ff0000); // PacketType.CHAT (world)
  assert.strictEqual(stream.readString(), 'hello world');
});

test('buildPing: PING header + int32 time (login/cluster, no DPID)', () => {
  const stream = decodeInbound(buildPing(7), { withDpid: false });
  assert.strictEqual(stream.readUInt32(), PacketType.PING);
  assert.strictEqual(stream.readInt32(), 7);
});
