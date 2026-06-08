'use strict';

/**
 * FlyFF packet headers used by the MVP slice.
 *
 * Values are the exact hexadecimal constants from the Rhisis C# enum
 * (src/Rhisis.Network/Packets/PacketType.cs). This is frozen reference data, not logic.
 * Add more entries as later phases need them.
 */
const PacketType = Object.freeze({
  WELCOME: 0x00000000,
  QUERYTICKCOUNT: 0x0000000b,
  PING: 0x00000014,
  KEEP_ALIVE: 0x00000018,
  CREATE_PLAYER: 0x000000f4,
  DEL_PLAYER: 0x000000f5,
  GETPLAYERLIST: 0x000000f6,
  CERTIFY: 0x000000fc,
  SRVR_LIST: 0x000000fd,
  ERROR: 0x000000fe,
  JOIN: 0x0000ff00,
  PRE_JOIN: 0x0000ff05,
});

module.exports = { PacketType };
