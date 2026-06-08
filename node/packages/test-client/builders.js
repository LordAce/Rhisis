'use strict';

const { PacketStream } = require('@rhisis/net');
const { PacketType, SnapshotType } = require('@rhisis/protocol');

/**
 * Builders that produce the exact CLIENT->SERVER packet bytes for each MVP request.
 * Each returns a Buffer ready to pass to `client.send(...)`.
 *
 * CLIENT->SERVER framing (what the server's FlyffPacketProcessor expects):
 *   [0]      = 0x5E
 *   [1..4]   = unused (server reads only byte0 and the length at offset 5) — filled with 0
 *   [5..8]   = int32 LE BODY length
 *   [9..12]  = unused — filled with 0
 *   [13..]   = BODY
 *
 * BODY layout per server:
 *   - Login  (CERTIFY, GETPLAYERLIST, PING): uint32 header, then fields. NO leading DPID.
 *   - Cluster (CREATE_PLAYER, PRE_JOIN):     uint32 DPID (0xFFFFFFFF), uint32 header, then fields.
 *   - World  (JOIN, DESTPOS, CHAT):          uint32 DPID (0xFFFFFFFF), uint32 header, then fields.
 *
 * The DPID requirement is derived from each C# HandleMessage:
 *   src/Rhisis.Login/Client/LoginClient.cs      (no DPID read)
 *   src/Rhisis.Cluster/Client/ClusterClient.cs  (reads DPID, then header)
 *   src/Rhisis.World/Client/WorldServerClient.cs (reads DPID, then header)
 *
 * FROZEN CONTRACT (Wave 0). Bodies implemented in Wave 2 (test-client).
 */

/** Sentinel DPID written before the header for cluster/world bodies. */
const DPID = 0xffffffff;

/**
 * Build a fully-framed CLIENT->SERVER packet.
 * @param {number} header packet header (PacketType.* / SnapshotType.* / raw uint32)
 * @param {(stream: PacketStream) => void} writeFields callback writing the body fields after the header
 * @param {{ withDpid?: boolean }} [opts] whether to prefix the body with the 0xFFFFFFFF DPID
 * @returns {Buffer}
 */
function buildInbound(header, writeFields, { withDpid = false } = {}) {
  const body = new PacketStream();
  if (withDpid) {
    body.writeUInt32(DPID);
  }
  body.writeUInt32(header >>> 0);
  writeFields(body);
  const bodyBuffer = body.buffer;

  // 13-byte inbound header: byte0 = 0x5E, int32 body length at offset 5, rest zeroed.
  const header13 = Buffer.alloc(13);
  header13.writeUInt8(0x5e, 0);
  header13.writeInt32LE(bodyBuffer.length, 5);

  return Buffer.concat([header13, bodyBuffer]);
}

/**
 * Field layout derived from src/Rhisis.Network/Packets/Login/CertifyPacket.cs
 * (BuildVersion, Username, Password); finalized against golden fixtures in Wave 3/4.
 * @param {string} username @param {string} password @returns {Buffer}
 */
function buildCertify(username, password) {
  return buildInbound(PacketType.CERTIFY, (s) => {
    s.writeString(''); // BuildVersion — not validated by the MVP slice
    s.writeString(username);
    s.writeString(password);
  });
}

/**
 * Field layout: header only (PacketType.GETPLAYERLIST); finalized against golden fixtures in Wave 3/4.
 * @returns {Buffer}
 */
function buildGetPlayerList() {
  return buildInbound(PacketType.GETPLAYERLIST, () => {});
}

/**
 * Field layout derived from src/Rhisis.Network/Packets/Cluster/CreatePlayerPacket.cs;
 * finalized against golden fixtures in Wave 3/4.
 * @param {object} dto @returns {Buffer}
 */
function buildCreatePlayer(dto) {
  const d = dto || {};
  return buildInbound(
    PacketType.CREATE_PLAYER,
    (s) => {
      s.writeString(d.username || '');
      s.writeString(d.password || '');
      s.writeUInt8(d.slot || 0); // Slot (byte)
      s.writeString(d.characterName || '');
      s.writeUInt8(d.faceId || 0); // FaceId (byte)
      s.writeUInt8(d.costumeId || 0); // CostumeId (byte)
      s.writeUInt8(d.skinSet || 0); // SkinSet (byte)
      s.writeUInt8(d.hairMeshId || 0); // HairMeshId (byte)
      s.writeUInt32(d.hairColor || 0); // HairColor (uint)
      s.writeUInt8(d.gender || 0); // Gender (byte)
      s.writeUInt8(d.job || 0); // Job (byte)
      s.writeUInt8(d.headMesh || 0); // HeadMesh (byte)
      s.writeInt32(d.bankPassword || 0); // BankPassword (int)
      s.writeInt32(d.authenticationKey || 0); // AuthenticationKey (int)
    },
    { withDpid: true },
  );
}

/**
 * Field layout derived from src/Rhisis.Network/Packets/Cluster/PreJoinPacket.cs
 * (Username, CharacterId, CharacterName, BankCode); finalized against golden fixtures in Wave 3/4.
 * @param {number} characterId @returns {Buffer}
 */
function buildPreJoin(characterId) {
  return buildInbound(
    PacketType.PRE_JOIN,
    (s) => {
      s.writeString(''); // Username
      s.writeInt32(characterId);
      s.writeString(''); // CharacterName
      s.writeInt32(0); // BankCode
    },
    { withDpid: true },
  );
}

/**
 * Field layout derived from src/Rhisis.Network/Packets/World/JoinPacket.cs; only PlayerId is
 * populated for the MVP slice. Finalized against golden fixtures in Wave 3/4.
 * @param {number} characterId @returns {Buffer}
 */
function buildJoin(characterId) {
  return buildInbound(
    PacketType.JOIN,
    (s) => {
      s.writeInt32(0); // WorldId
      s.writeInt32(characterId); // PlayerId
      s.writeInt32(0); // AuthenticationKey
      s.writeInt32(0); // PartyId
      s.writeInt32(0); // GuildId
      s.writeInt32(0); // GuildWarId
      s.writeInt32(0); // IdOfMulti
      s.writeUInt8(0); // Slot (byte)
      s.writeString(''); // PlayerName
      s.writeString(''); // Username
      s.writeString(''); // Password
      s.writeInt32(0); // MessengerState
      s.writeInt32(0); // MessengerCount
    },
    { withDpid: true },
  );
}

/**
 * Field layout derived from src/Rhisis.World/Handlers/MovementHandler.cs +
 * src/Rhisis.Network/Packets/World/SetDestPositionPacket.cs (X, Y, Z floats, then Forward byte).
 * Dispatched in the world via the snapshot sub-command header SnapshotType.DESTPOS.
 * Finalized against golden fixtures in Wave 3/4.
 * @param {number} x @param {number} y @param {number} z @returns {Buffer}
 */
function buildDestPos(x, y, z) {
  return buildInbound(
    SnapshotType.DESTPOS,
    (s) => {
      s.writeFloat(x);
      s.writeFloat(y);
      s.writeFloat(z);
      s.writeUInt8(0); // Forward (bool as byte)
    },
    { withDpid: true },
  );
}

/** World CHAT packet header (PacketType.CHAT). Not in the node PacketType subset; literal value. */
const WORLD_CHAT = 0x00ff0000;

/**
 * Field layout derived from src/Rhisis.Network/Packets/World/ChatPacket.cs (single Message string).
 * Dispatched in the world via PacketType.CHAT (0x00FF0000). Finalized against golden fixtures in Wave 3/4.
 * @param {string} message @returns {Buffer}
 */
function buildChat(message) {
  return buildInbound(
    WORLD_CHAT,
    (s) => {
      s.writeString(message);
    },
    { withDpid: true },
  );
}

/**
 * Field layout derived from src/Rhisis.Network/Packets/PingPacket.cs (single int32 Time).
 * PING is handled by the login/cluster servers (no DPID). Finalized against golden fixtures in Wave 3/4.
 * @param {number} time @returns {Buffer}
 */
function buildPing(time) {
  return buildInbound(PacketType.PING, (s) => {
    s.writeInt32(time);
  });
}

module.exports = {
  buildCertify,
  buildGetPlayerList,
  buildCreatePlayer,
  buildPreJoin,
  buildJoin,
  buildDestPos,
  buildChat,
  buildPing,
};
